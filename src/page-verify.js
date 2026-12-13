import { setTimeout as wait } from 'node:timers/promises';
import { renderSlideSvg } from './deck.js';
import { renderSlideDocument } from './html-slide.js';
import { launchBrowser, mountSandbox } from './pptx/capture.js';
import { isRecord, newId, PptError, requireThat } from './store.js';

const checks = ['overflow', 'overlap', 'console_error'];

function options(args) {
  const { interaction = {}, checks: selected = checks } = args;
  requireThat(isRecord(interaction) && Array.isArray(selected) && selected.length && selected.length <= checks.length
    && selected.every(item => checks.includes(item)), 'BAD_VERIFY', '请指定有效的检查项和交互参数。');
  const { click, captureMs = [], waitBeforeMs = 0 } = interaction;
  requireThat(click === undefined || typeof click === 'string' && click.trim() && click.length <= 180,
    'BAD_VERIFY', '请提供一个明确的 CSS 选择器。');
  requireThat(Number.isInteger(waitBeforeMs) && waitBeforeMs >= 0 && waitBeforeMs <= 3000 && (!waitBeforeMs || click),
    'BAD_VERIFY', '点击前可等待 0 至 3000 毫秒。');
  requireThat(Array.isArray(captureMs) && captureMs.length <= 5 && captureMs.every((ms, i) =>
    Number.isInteger(ms) && ms >= 0 && ms <= 5000 && (!i || ms > captureMs[i - 1])),
  'BAD_VERIFY', '截图时间需要升序，最多 5 张，每个时间为 0 至 5000 毫秒。');
  return { selected, click, captureMs, waitBeforeMs };
}

// Executed in an isolated JS world. Inspect text lines, not overlapping card
// boxes, so a caption drawn on top of its background is not itself a warning.
function inspectText(selected) {
  const issues = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let lines = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (!el || !node.data.trim() || el.closest('script,style,template,textarea,select,canvas')
      || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (!rect.width || !rect.height) continue;
      if (++lines > 1000 || issues.length >= 12) return { issues, truncated: true };
      const { left, top, right, bottom, width, height } = rect;
      let type;
      if (selected.includes('overflow')) {
        if (left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1) type = 'overflow';
        for (let parent = el; !type && parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
          const box = parent.getBoundingClientRect();
          if ((style.overflowX !== 'visible' && (left < box.left - 1 || right > box.right + 1))
            || (style.overflowY !== 'visible' && (top < box.top - 1 || bottom > box.bottom + 1))) type = 'overflow';
        }
      }
      if (!type && selected.includes('overlap')) {
        for (const fraction of [0.15, 0.5, 0.85]) {
          const hit = document.elementFromPoint(left + width * fraction, top + height / 2);
          if (hit && !el.contains(hit) && !hit.contains(el)
            && hit.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
            type = 'overlap';
            break;
          }
        }
      }
      if (type) {
        issues.push({ type, text: node.data.trim().slice(0, 48), box: [left, top, width, height].map(Math.round) });
        break;
      }
    }
  }
  return { issues };
}

function clickTarget(selector) {
  let nodes;
  try { nodes = document.querySelectorAll(selector); } catch { return null; }
  const el = nodes[0];
  if (nodes.length !== 1 || el.matches(':disabled') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
  const rect = el.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  return rect.width && rect.height && el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
}

async function inspect(browser, html, { selected, click, captureMs, waitBeforeMs }, signal) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'zh-CN',
    offline: true, serviceWorkers: 'block', acceptDownloads: false,
  });
  await context.route('**/*', route => route.abort());
  const page = await context.newPage();
  const issues = [], frames = [];
  let truncated = false;
  function report(issue) {
    if (issues.some(e => e.type === issue.type && e.text === issue.text && String(e.box) === String(issue.box))) return;
    if (issues.length >= 10) truncated = true;
    else issues.push(issue);
  }
  if (selected.includes('console_error')) {
    page.on('pageerror', e => report({ type: 'script', text: e.message.slice(0, 120) }));
    page.on('console', e => {
      if (e.type() === 'error') report({ type: 'console_error', text: e.text().slice(0, 120) });
    });
  }
  const { call, cdp } = await mountSandbox(page, html);
  await call(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => resolve()));
  });
  const check = async at => {
    if (!selected.includes('overflow') && !selected.includes('overlap')) return;
    const result = await call(inspectText, selected);
    if (result.truncated) truncated = true;
    for (const issue of result.issues) report({ ...issue, at });
  };
  if (click) {
    if (waitBeforeMs) await wait(waitBeforeMs, undefined, { signal });
    await check('before');
    const target = await call(clickTarget, click);
    requireThat(target, 'VERIFY_CLICK', '没有找到唯一、可见且中心可点击的元素，请检查选择器或遮挡。');
    await page.mouse.click(target.x, target.y);
  }
  const start = performance.now();
  for (const ms of captureMs.length ? captureMs : [350]) {
    await wait(Math.max(0, ms - (performance.now() - start)), undefined, { signal });
    const elapsedMs = Math.round(performance.now() - start);
    if (captureMs.length) {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      frames.push({ ms, elapsedMs, buffer: Buffer.from(data, 'base64') });
    }
    await check(elapsedMs);
  }
  return { issues, truncated, frames };
}

export async function verifyPage(project, slide, args, asset, signal = new AbortController().signal) {
  const settings = options(args);
  const html = slide.presentation ? renderSlideDocument(slide.presentation, asset)
    : '<!doctype html><style>body{margin:0}</style>' + renderSlideSvg(project.deck, slide, asset);
  let browser;
  try {
    signal.throwIfAborted();
    const { chromium } = await import('playwright-core');
    browser = await launchBrowser(chromium);
    signal.throwIfAborted();
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
    const aborted = new Promise((_, reject) => deadline.addEventListener('abort', () =>
      reject(new PptError('VERIFY_TIMEOUT', '页面验证超时，请检查脚本或素材。')), { once: true }));
    const { frames, issues, truncated } = await Promise.race([inspect(browser, html, settings, deadline), aborted]);
    signal.throwIfAborted();
    const folder = newId('verify');
    const screenshots = frames.map(({ ms, elapsedMs, buffer }) => ({
      ms, elapsedMs, path: project.store.write(project.files('tests', folder, ms + '.png'), buffer),
    }));
    return { slideId: slide.id, pageRevision: slide.revision, checks: settings.selected,
      ...(settings.click && { clicked: settings.click }), issues, truncated, screenshots };
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof PptError) throw error;
    throw new PptError('PAGE_VERIFY', '无法验证当前页。' + String(error.message).slice(0, 200));
  } finally {
    await browser?.close().catch(() => {});
  }
}
