import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import JSZip from 'jszip';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { apply } from '../index.js';
import { launchBrowser } from '../src/pptx/capture.js';
import { createDeck, validateSlide, renderDeckHtml } from '../src/deck.js';
import { createProjects } from '../src/project.js';
import { createPptxJobs } from '../src/pptx/jobs.js';
import { validatePlan } from '../src/pptx/plan.js';

const plan = {
  states: [{ id: 'ask' }, { id: 'answer', steps: [{ click: '#show' }], ready: { selector: '#result', text: '十三' } }],
  links: [{ from: 'ask', target: '#show', to: 'answer' }, { from: 'answer', target: '#reset', to: 'ask' }],
  builds: [{ state: 'answer', items: '.step', trigger: 'click' }, { state: 'answer', items: '#result', trigger: 'auto', intervalMs: 400 }],
};

function lesson(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'dsh-pptx-'));
  t.after(() => {
    assert.equal(path.dirname(cwd), path.resolve(tmpdir()));
    rmSync(cwd, { recursive: true, force: true });
  });
  const session = { id: 'example', header: { cwd } };
  const projects = createProjects({ outputDir: path.join(cwd, 'out'), maxDeckSlides: 30, maxSvgBytes: 49152 },
    () => ({ materials: [], userTexts: [] }));
  const project = projects.load(session);
  const deck = createDeck('二进制 <课堂> & 测试');
  deck.slides = [
    { layout: 'title', title: '进制转换', subtitle: '先读题，再作答' },
    { layout: 'html', title: '互动', notes: '教师备注 <校对> & 练习', pptx: plan, presentation: {
      html: '<div style="position:absolute;top:0;right:0">遮挡答案</div><div style="position:absolute;top:0;right:0;width:180px;height:50px;background:white"></div>'
        + '<h1>计算 <b>1101</b></h1><button id="show">揭示答案</button><section hidden>'
        + '<p class="step">第一步</p><p class="step">第二步</p><p id="result">等待</p><button id="reset">重置</button></section>',
      css: 'body{font-family:Microsoft YaHei}h1{color:#123456}b{color:#901234}button{font:inherit}',
      javascript: 'document.querySelector("#show").onclick=()=>{document.querySelector("section").hidden=false;'
        + 'document.querySelector("#show").hidden=true;setTimeout(()=>document.querySelector("#result").textContent="十三",180)};'
        + 'document.querySelector("#reset").onclick=()=>{document.querySelector("section").hidden=true;document.querySelector("#show").hidden=false}',
    } },
    { layout: 'html', title: '旧页面', presentation: {
      html: '<div id="body"></div><img width="100" height="100" src="{{asset:pic}}">',
      css: '#body{font-size:32px;width:132px}',
      javascript: 'document.querySelector("#body").textContent=window.top!==window && !navigator.onLine?"中文自动换行测试":"不应出现"',
    } },
  ].map(slide => validateSlide(slide, { approvedAssets: new Set(['pic']), sketchIds: new Set() }));
  Object.assign(project.state, { deckId: deck.deckId, finalRevision: deck.revision, publishedRevision: deck.revision,
    assets: [{ id: 'pic', status: 'approved' }], approvals: Object.fromEntries(deck.slides.map(s => [s.id, s.revision])) });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#ff0000"/></svg>';
  const asset = project.store.write(project.files('assets', 'pic.svg'), svg);
  const json = project.store.writeJson(project.files('decks', deck.deckId + '.json'), deck);
  project.store.write(project.files('decks', deck.deckId + '-final.html'), renderDeckHtml(deck, () => svg, 'final'));
  projects.save(project);
  const req = { deckId: deck.deckId, revision: deck.revision };
  return { projects, project, session, deck, asset, json, req };
}

async function finish(jobs, session, req) {
  for (let attempt = 0; attempt < 450; attempt++) {
    const job = jobs.view(session, { ...req, kind: 'pptx-status' });
    if (job.status !== 'running') return job;
    await wait(100);
  }
  assert.fail('export timed out');
}

test('interactive descriptions round-trip and cannot inject host commands or orphan slides', () => {
  const validated = validatePlan(plan);
  assert.deepEqual(validatePlan(validated), validated);
  for (const bad of [
    { ...plan, links: [] },
    { ...plan, links: [...plan.links, plan.links[0]] },
    { ...plan, links: [{ from: 'ask', target: '#button', to: 'unknown' }] },
    { states: [{ id: 'ask', steps: [{ click: '#show' }] }] },
    { states: [{ id: 'x' }, { id: 'x' }] },
    { states: [{ id: 'a' }, { id: 'b', steps: [{ script: 'danger()' }] }] },
    { builds: [{ items: '.step', effect: 'run' }] },
    { builds: [{ items: '.step', intervalMs: -1 }] },
    { states: Array.from({ length: 21 }, (_, i) => ({ id: String(i) })) },
  ]) assert.throws(() => validatePlan(bad), { code: 'BAD_PPTX_PLAN' });
});

test('only the exact approved snapshot can be exported, including asset contents', async t => {
  const { projects, project, session, req, asset } = lesson(t);
  let done;
  const jobs = createPptxJobs(projects, () => new Promise(resolve => { done = resolve; }));
  t.after(jobs.dispose);
  for (const changes of [{ finalRevision: null }, { publishedRevision: null }, { approvals: {} }, { ruleChange: {} }, { round: {} }]) {
    const saved = { ...project.state };
    Object.assign(project.state, changes);
    projects.save(project);
    assert.throws(() => jobs.start(session, req), { code: 'PPT_STAGE' });
    Object.assign(project.state, saved);
  }
  projects.save(project);
  assert.throws(() => jobs.start(session, { ...req, revision: 9 }), { code: 'DECK_CHANGED' });
  jobs.start(session, req);
  assert.throws(() => jobs.start(session, req), { code: 'PPTX_BUSY' });
  await wait(0);
  writeFileSync(asset, readFileSync(asset, 'utf8').replace('ff0000', '00ff00'));
  done({ buffer: Buffer.from('obsolete') });
  const job = await finish(jobs, session, req);
  assert.equal(job.status, 'failed');
  assert.match(job.message, /变更/);
  assert.equal(existsSync(project.store.path(...project.files('output'))), false);
  assert.ok(!readdirSync(project.store.path(...project.files('decks'))).some(name => name.endsWith('.pptx')));
});

test('retry creates a different file, rejects cross-session and modified chunks, preserves teacher edits', async t => {
  const { projects, session, req } = lesson(t);
  const buffer = Buffer.alloc(1024 * 1024, 7);
  const jobs = createPptxJobs(projects, async () => ({ buffer, summary: {} }));
  t.after(jobs.dispose);
  const { id } = jobs.start(session, req);
  const job = await finish(jobs, session, req);
  assert.equal(job.count, 2);
  assert.match(job.name, /^二进制 课堂 & 测试-r\d+-[a-f0-9]{12}\.pptx$/);
  assert.equal(path.basename(path.dirname(job.file)), 'output');
  const chunk = { ...req, kind: 'pptx-chunk', index: 1, id };
  assert.throws(() => jobs.view({ id: 'other' }, chunk), { code: 'PPTX_MISSING' });
  assert.throws(() => jobs.view(session, { ...chunk, index: -1 }), { code: 'PPTX_MISSING' });
  assert.equal(Buffer.from(jobs.view(session, chunk).data, 'base64').length, 256 * 1024);
  const edited = Buffer.alloc(buffer.length, 8);
  writeFileSync(job.file, edited);
  assert.throws(() => jobs.view(session, chunk), { code: 'PPTX_CHANGED' });
  jobs.start(session, req);
  assert.notEqual((await finish(jobs, session, req)).file, job.file);
  assert.deepEqual(readFileSync(job.file), edited);
  assert.throws(() => jobs.view(session, chunk), { code: 'PPTX_MISSING' });
});

test('local worker renders HTML and template, captures only visible text, produces real timing and slide links', async t => {
  const { projects, session, req, json } = lesson(t);
  const before = readFileSync(json);
  const final = projects.readView(session, { kind: 'final' });
  assert.deepEqual(projects.readView(session, { kind: 'snapshot' }).final.pptx, { extra: 1, staticPages: [3] });
  const jobs = createPptxJobs(projects);
  t.after(jobs.dispose);
  const { id } = jobs.start(session, req);
  const job = await finish(jobs, session, req);
  assert.equal(job.status, 'done', job.message);
  assert.equal(job.summary.total, 4);
  assert.equal(job.summary.animations, 3);
  assert.equal(job.summary.buttons, 4);
  assert.match(job.summary.warnings.join(' '), /第 3 页/);
  const bytes = Buffer.concat(Array.from({ length: job.count }, (_, index) =>
    Buffer.from(jobs.view(session, { ...req, kind: 'pptx-chunk', id, index }).data, 'base64')));
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const slide = no => zip.file('ppt/slides/slide' + no + '.xml').async('string');
  assert.match(await slide(1), /进制转换/);
  const question = await slide(2);
  assert.match(question, /揭示答案/);
  assert.match(question, /901234/);
  assert.doesNotMatch(question, /十三|等待|第一步|第二步|遮挡答案/);
  assert.match(await zip.file('ppt/slides/_rels/slide2.xml.rels').async('string'), /Target="slide3.xml"/);
  const answer = await slide(3);
  assert.match(answer, /show="0"/);
  assert.match(answer, /十三/);
  assert.equal(answer.match(/nodeType="clickEffect"/g).length, 2);
  assert.equal(answer.match(/nodeType="withEffect"/g).length, 1);
  assert.match(await zip.file('ppt/notesSlides/notesSlide2.xml').async('string'), /教师备注/);
  const legacy = await slide(4);
  assert.equal([...legacy.matchAll(/<a:t>(.*?)<\/a:t>/g)].map(m => m[1]).join(''), '中文自动换行测试');
  assert.doesNotMatch(legacy, /不应出现/);
  assert.equal(Object.keys(zip.files).filter(name => name.endsWith('.png')).length, 4);
  assert.deepEqual(readFileSync(json), before);
  assert.deepEqual(projects.readView(session, { kind: 'final' }), final);
});

test('a broken interaction fails with the page identity and leaves HTML available', async t => {
  const { projects, session, req, json, deck } = lesson(t);
  deck.slides[1].pptx.links[0].target = '#missing';
  writeFileSync(json, JSON.stringify(deck));
  const jobs = createPptxJobs(projects);
  t.after(jobs.dispose);
  jobs.start(session, req);
  const job = await finish(jobs, session, req);
  assert.equal(job.status, 'failed');
  assert.match(job.message, /第 2 页.*按钮/);
  assert.ok(projects.readView(session, { kind: 'final' }).html.includes('template data-page'));
  jobs.start(session, { ...req, staticOnly: true });
  const still = await finish(jobs, session, req);
  assert.equal(still.status, 'done', still.message);
  assert.equal(still.staticOnly, true);
  assert.match(still.name, /-静态-[a-f0-9]{12}\.pptx$/);
  assert.equal(still.summary.total, 3);
  assert.equal(still.summary.buttons, 0);
  assert.equal(still.summary.animations, 0);
  assert.ok(JSON.parse(readFileSync(json)).slides[1].pptx);
});

test('the real React review dock starts a host command, polls and downloads through the view route', async t => {
  const { projects, session, project, deck } = lesson(t);
  Object.assign(project.state, { materialsReady: true, brief: { status: 'approved' }, approvals: {}, finalRevision: null });
  projects.save(project);
  projects.teacherAction(session, { action: 'approve-pages', pages: deck.slides.map(({ id, revision }) => ({ id, revision })) });
  const events = [], cleanup = [], commands = new Map(), errors = [];
  const agent = { session, id: 'teacher' };
  let endpoint;
  // Only the desktop shell services are stubbed. Both plugin entry points,
  // request validation, worker, sandbox, download and file contents are real.
  const ctx = {
    effect(fn) { const stop = fn(); if (typeof stop === 'function') cleanup.push(stop); },
    on(event, callback) { if (event === 'agent/created') events.push(callback); },
    get() {}, sessionProjections: { register: () => ({ stateOf: () => ({ userTexts: [], materials: [] }) }) },
    agentPresets: { presetForSession: () => 'dsh-ppt' }, agents: { get: id => id === session.id ? agent : undefined },
    connection: { fetch: { register(route) { endpoint = route; } } },
    commands: { register(command) { commands.set(command.name, command); } },
    tools: { register() {}, guard() {}, definitions: () => [] }, systemPrompt: { section() {} },
    logger: { warn: message => errors.push(message) },
    inject(_deps, fn) { fn(ctx); return { dispose() {} }; },
  };
  agent.ctx = ctx;
  await apply(ctx, { outputDir: path.join(session.header.cwd, 'out') });
  const signal = new AbortController().signal;
  for (const handler of events) await handler({ agent, signal });
  const browser = await launchBrowser(chromium);
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="mount"></div>' }));
    await page.goto('http://localhost/');
    await page.exposeFunction('rpc', async (_, method, payload) => {
      const request = new Request('http://localhost' + endpoint.path, { method: 'POST',
        body: JSON.stringify({ type: 'client-request', method, payload, rpcId: 'test' }) });
      return (await (await endpoint.fetch(request)).json()).result;
    });
    await page.exposeFunction('execute', async (id, line) => {
      assert.equal(id, session.id);
      assert.ok(line.startsWith('/ppt-action '));
      const result = await commands.get('ppt-action').handler({ agent, rawInput: line.slice('/ppt-action '.length), signal });
      return { ok: true, value: { result } };
    });
    await page.evaluate(() => { window.__ModuleLoader__ = { load(module) { window.dockPlugin = module; } }; });
    for (const file of ['node_modules/react/umd/react.production.min.js', 'node_modules/react-dom/umd/react-dom.production.min.js', 'client.js']) {
      await page.addScriptTag({ path: fileURLToPath(new URL('../' + file, import.meta.url)) });
    }
    await page.evaluate(id => {
      let Dock, copy;
      window.dockPlugin.factory(() => window.React).apply({
        effect: fn => fn(), locale: { register(_, data) { copy = data.zh; } },
        connection: { rpc: { call: (path, method, payload) => window.rpc(path, method, payload) } },
        remote: { commands: { execute: window.execute } },
        slots: { inject: (_, fn) => fn(), register(slot, fn) { if (slot.name === 'conversation.input.dock') Dock = fn; } },
      });
      window.ReactDOM.createRoot(document.querySelector('#mount')).render(window.React.createElement(Dock, {
        sessionId: id, t: key => copy[key], useInput: () => false,
        useProjection: key => key === 'agentPreset' ? 'dsh-ppt' : { subagent: false, revision: 1 },
      }));
    }, session.id);
    const button = name => page.getByRole('button', { name, exact: true });
    await page.locator('button[title="审核"]').click();
    await button('导出 PPTX').click();
    await button('下载 PPTX').waitFor();
    assert.ok(await page.getByText('下载定稿 HTML').isVisible());
    assert.match(await page.locator('.dppt-pptx').innerText(), /4 张.*3 个动画.*4 个跳转/);
    const transfer = page.waitForEvent('download');
    await button('下载 PPTX').click();
    const download = await transfer;
    const saved = readFileSync(project.store.path(...project.files('output', download.suggestedFilename())));
    assert.deepEqual(readFileSync(await download.path()), saved);
    const htmlTransfer = page.waitForEvent('download');
    await page.getByText('下载定稿 HTML').click();
    const html = await htmlTransfer;
    assert.equal(html.suggestedFilename(), '二进制 课堂 & 测试.html');
    assert.deepEqual(readFileSync(await html.path()), readFileSync(project.store.path(...project.files('output', html.suggestedFilename()))));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    for (const stop of cleanup) await stop();
  }
});
