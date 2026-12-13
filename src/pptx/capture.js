import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { renderSlideSvg } from '../deck.js';
import { renderSlideDocument } from '../html-slide.js';
import { measure } from './measure.js';

export async function launchBrowser(chromium) {
  const bundled = fileURLToPath(new URL('../../runtime/chrome-headless-shell-win64/chrome-headless-shell.exe', import.meta.url));
  const options = { headless: true, chromiumSandbox: true, timeout: 12000, args: ['--disable-background-networking'] };
  try {
    return await chromium.launch({ ...options, ...(existsSync(bundled) && { executablePath: bundled }) });
  } catch (cause) {
    if (process.platform === 'win32') {
      try { return await chromium.launch({ ...options, channel: 'msedge' }); } catch {}
    }
    throw new Error('无法启动本地浏览器。请在插件目录执行 npm run pptx:browser，或检查 Edge 安装。', { cause });
  }
}

// Chromium keeps the slide script and the measuring code in separate JS worlds.
// Never interpolate slide data or authored selectors into an expression.
async function isolate(cdp) {
  const { frameTree } = await cdp.send('Page.getFrameTree');
  const frameId = frameTree.childFrames?.[0]?.frame.id;
  if (!frameId) throw Error('页面未完成挂载。');
  const { executionContextId } = await cdp.send('Page.createIsolatedWorld', { frameId, worldName: 'dsh-pptx' });
  return async (fn, value = null) => {
    const { result, exceptionDetails } = await cdp.send('Runtime.callFunctionOn', {
      executionContextId, functionDeclaration: fn.toString(), arguments: [{ value }], returnByValue: true, awaitPromise: true,
    });
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description?.split('\n')[0].slice(0, 160) || '采集页面失败。');
    return result.value;
  };
}

async function settle() {
  await document.fonts.ready;
  await Promise.all([...document.images].map(image => image.decode()));
  for (const animation of document.getAnimations()) {
    if (animation.playState !== 'running') continue;
    if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
    else animation.pause();
  }
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

async function until(action, message) {
  const deadline = Date.now() + 4000;
  do {
    if (await action()) return;
    await wait(60);
  } while (Date.now() < deadline);
  throw Error(message);
}

async function prepare(call, state, scripted) {
  if ((scripted && !state.ready) || state.steps.length) await wait(480);
  await call(settle);
  for (const { click } of state.steps) {
    await until(() => call(selector => {
      const nodes = document.querySelectorAll(selector);
      const node = nodes[0];
      if (nodes.length !== 1 || !(node instanceof HTMLElement) || node.matches(':disabled')
        || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      node.click();
      return true;
    }, click), '点击步骤找不到唯一可见按钮 ' + click);
    await wait(80);
    await call(settle);
  }
  if (state.ready) {
    await until(() => call(({ selector, text }) => {
      const node = document.querySelector(selector);
      return !!node && node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        && (text === undefined || node.textContent.trim() === text);
    }, state.ready), '未等到指定画面 ' + state.ready.selector);
    await call(settle);
  }
}

function templatePage(deck, slide, asset) {
  const lines = [];
  const svg = renderSlideSvg(deck, slide, asset, true, box => {
    for (const [i, text] of box.lines.entries()) {
      if (!text) continue;
      const { x, y, w, size, bold, align, color } = box;
      lines.push({ x, y: y + i * size * 1.27, w, h: size * 1.27, align, effect: -1,
        title: slide.title === text, runs: [{ text, face: 'Microsoft YaHei', size, bold, color: color.slice(1) }] });
    }
  });
  return { html: '<!doctype html><style>body{margin:0}</style>' + svg, lines, effects: [], buttons: [], warnings: [] };
}

// Verification uses the same sandbox but leaves animations running in real time.
export async function mountSandbox(page, html) {
  const cdp = await page.context().newCDPSession(page);
  await page.setContent('<!doctype html><style>*{margin:0;border:0}iframe{display:block}</style><iframe width="1280" height="720" sandbox="allow-scripts"></iframe>');
  await page.locator('iframe').evaluate((frame, source) => new Promise(resolve => {
    frame.onload = () => resolve();
    frame.srcdoc = source;
  }), html);
  return { cdp, call: await isolate(cdp) };
}

async function capture(context, deck, slide, state, asset) {
  const page = await context.newPage();
  const warnings = new Set();
  page.on('pageerror', () => warnings.add('页面脚本运行出错，请对照 HTML 检查画面。'));
  const template = slide.presentation ? null : templatePage(deck, slide, asset);
  const html = template?.html ?? renderSlideDocument(slide.presentation, asset);
  const { cdp, call } = await mountSandbox(page, html);
  await prepare(call, state, !!slide.presentation?.javascript.trim());
  const data = template ?? await call(measure, {
    links: slide.pptx?.links.filter(link => link.from === state.id) ?? [],
    builds: slide.pptx?.builds.filter(build => build.state === state.id) ?? [],
  });
  if (slide.presentation?.javascript.trim() && !slide.pptx?.links.length && !slide.pptx?.builds.length) {
    warnings.add('没有互动说明，脚本只保留采集时的画面。');
  }
  for (const warning of data.warnings) warnings.add(warning);
  const { data: image } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  return { lines: data.lines, buttons: data.buttons, effects: data.effects, warnings: [...warnings], image };
}

export async function capturePage(browser, deck, slide, state, asset) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'zh-CN',
    offline: true, serviceWorkers: 'block', reducedMotion: 'reduce', acceptDownloads: false,
  });
  let timer;
  try {
    await context.route('**/*', route => route.abort());
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('采集超时，请检查页面脚本、素材和就绪条件。')), 16000);
    });
    return await Promise.race([capture(context, deck, slide, state, asset), timeout]);
  } finally {
    clearTimeout(timer);
    await context.close().catch(() => {});
  }
}
