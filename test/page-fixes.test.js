import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { apply } from '../index.js';
import { createProjects } from '../src/project.js';
import { pptProjection } from '../src/projection.js';

// Drive the plugin's actual command, guard, tool and lifecycle handlers on an isolated project.
async function harness(t, { assetReview = false, maxDeckSlides = 30 } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'ppt-review-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const config = { outputDir: join(cwd, 'out'), maxDeckSlides, maxStrokes: 400, maxSketchBytes: 65536, maxSvgBytes: 49152 };
  const projection = { ...pptProjection.init({}, 0), active: true, teamChoice: false };
  const session = { id: 'lesson', header: { cwd }, requestHeader: () => ({ config: { provider: 'local', model: 'test' } }) };
  const project = createProjects(config, () => projection);
  const load = () => project.load(session);
  const p = load();
  Object.assign(p.state, { teamInitialized: true, materialsReady: true, brief: { status: 'approved' },
    assets: [{ id: 'asset', status: 'approved', feedback: '' }] });
  let deckId, htmlPath;
  if (assetReview) {
    p.state.assets = [];
    project.save(p);
  } else {
    ({ deckId } = project.newDeck(p, { title: '二分查找' }));
    for (let i = 1; i <= 6; i++) {
      project.editDeck(load(), { deckId, action: 'add_slide', slide: { id: 's' + i, layout: 'title', title: '步骤 ' + i } });
    }
    ({ htmlPath } = project.renderDraft(load(), { deckId }));
  }
  const messages = [], guards = [], errors = [];
  const tools = new Map(), handlers = new Map(), commands = new Map();
  const signal = new AbortController().signal;
  const emit = (key, ...args) => Promise.all(handlers.get(key).map(fn => fn(...args)));
  const root = { id: session.id, session, status: 'idle', followup: message => messages.push(message),
    steer: message => messages.push(message) };
  const agents = new Map([[root.id, root]]);
  let prompt;
  const ctx = {
    agents, effect: fn => fn(), get: () => undefined,
    on: (key, fn) => handlers.set(key, [...(handlers.get(key) ?? []), fn]),
    agentPresets: { presetForSession: () => 'dsh-ppt' },
    sessionProjections: { register: () => ({ stateOf: () => projection }) },
    systemPrompt: { section: spec => { prompt = spec.text; } },
    connection: { fetch: { register() {} } },
    commands: { register: cmd => commands.set(cmd.name, cmd) },
    subagents: { rootOf: () => root, namesOf: agent => ({ self: agent.name }), interrupt: id => errors.push(id) },
    agentTeams: { isEnabled: () => false },
    tools: { register: tool => tools.set(tool.name, tool), guard: fn => guards.push(fn), definitions: () => [] },
    logger: { warn: msg => errors.push(msg) },
    llm: { resolveModelInfo: async () => ({ inputModalities: ['image'] }) },
    attachments: { readImage: async ref => ({ ref }) },
  };
  root.ctx = { inject(_names, fn) { fn(ctx); return { dispose() {} }; } };
  await apply(ctx, config);
  await emit('agent/created', { agent: root, signal });
  t.after(() => assert.deepEqual(errors, []));
  const command = value => commands.get('ppt-action').handler({ agent: root, signal, rawInput: JSON.stringify(value) });
  const act = async value => {
    const result = await command(value);
    assert.equal(result.kind, 'success', result.text);
    return JSON.parse(result.text);
  };
  const fix = (pageId, note, sketchIds = [], pageRevision = 1) =>
    act({ action: 'submit-review', scope: 'page', pageId, pageRevision, note, sketchIds });
  const snapshot = () => project.readView(session, { kind: 'snapshot' });
  const job = pageId => load().state.pageFixes.find(item => item.pageId === pageId);
  const denied = (name, args = {}, agent = root) => guards.map(fn => fn({ name, agent, arguments: args })).find(Boolean);
  const guard = (name, agent = root) => denied('subagent', { name }, agent);
  const call = (agent, name, args = {}) => tools.get(name).execute(args, { agent, signal });
  let childCount = 0;
  const start = async pageId => {
    const { name } = job(pageId);
    assert.match(name, /^ppt-fix-page-[a-z0-9]+$/);
    assert.equal(guard(name), undefined);
    const child = { name, id: 'child-' + ++childCount, session: { header: { origin: 'subagent' }, requestHeader: () => null },
      options: { provider: 'local', model: 'test' } };
    agents.set(child.id, child);
    await emit('subagent/start', { id: child.id, parentSessionId: session.id });
    assert.equal(job(pageId).childId, child.id);
    assert.ok(guard(name));
    return child;
  };
  const edit = (agent, slideId, title, expectedPageRevision = 1, overrides = {}) =>
    call(agent, 'ppt_deck_edit', { deckId, action: 'update_slide', slideId, slide: { layout: 'title', title },
      expectedPageRevision, ...overrides });
  const finish = (child, stopReason = 'completed') => emit('subagent/end', { id: child.id, parentSessionId: root.id, stopReason });
  function mark(pageId, id, pageRevision = 1) {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+kdL/JAAAAABJRU5ErkJggg==', 'base64');
    project.commitSketch(session, { sketchId: id, mode: 'overlay', client: 'canvas-v1', pageId, pageRevision,
      sketch: { version: 1, strokes: [], note: '突出中间值', regions: [] } }, png, { attachmentId: id });
  }
  return { load, session, project, root, htmlPath, emit, messages, call, command, act, fix, snapshot, job, guard, start,
    edit, finish, mark, prompt: agent => prompt({ agent }), agents, denied, ctx };
}

const pair = [{ layout: 'title', title: '为什么要有序' }, { layout: 'title', title: '如何缩小区间' }];

test('a split counts once at the brief limit, survives reload and keeps each physical slide reviewable', async t => {
  const h = await harness(t, { maxDeckSlides: 6 });
  const deckId = h.load().deck.deckId;
  const edit = args => h.call(h.root, 'ppt_deck_edit', { deckId, ...args });
  // Replace one initial page in an unpublished draft with two parts.
  const draft = h.load();
  draft.state.publishedRevision = null;
  h.project.save(draft);
  await edit({ action: 'delete_slide', slideId: 's6' });
  const added = await edit({ action: 'add_slide', parts: pair });
  assert.equal(added.slideCount, 6);
  assert.equal(added.physicalSlideCount, 7);
  assert.equal((await edit({ action: 'add_slide', slide: pair[0] })).error.code, 'DECK_LIMIT');
  const rendered = await h.call(h.root, 'ppt_deck_render', { deckId });
  assert.equal(rendered.slideCount, 6);
  assert.equal(rendered.physicalSlideCount, 7);
  const output = join(h.load().directory, 'output');
  assert.equal(existsSync(output), false);
  const approve = slides => h.act({ action: 'approve-pages', pages: slides.map(({ id, revision }) => ({ id, revision })) });
  await approve(h.snapshot().deck.slides.slice(0, 6));
  assert.equal(h.snapshot().final, null);
  await approve(h.snapshot().deck.slides.slice(6));
  const file = join(output, '二分查找.html');
  assert.equal(h.snapshot().final.path, file);
  assert.equal(h.project.readView(h.session, { kind: 'final' }).html, readFileSync(file, 'utf8'));
  assert.equal(readFileSync(file, 'utf8').match(/<section class="slide"/g).length, 7);
  await h.act({ action: 'submit-review', note: '补充边界条件' });
  const split = await edit({ action: 'split_slide', slideId: added.slideId, expectedPageRevision: 1, parts: pair });
  assert.ok(h.load().state.round.pages.includes(split.parts[1].slideId));
  const next = await h.edit(h.root, added.slideId, '补充边界条件', 2);
  assert.equal(next.slideCount, 6);
  assert.equal(next.physicalSlideCount, 8);
  await h.call(h.root, 'ppt_deck_render', { deckId });
  await approve(h.snapshot().deck.slides);
  assert.match(readFileSync(file, 'utf8'), /补充边界条件/);
  assert.deepEqual(readdirSync(output), ['二分查找.html']);
  assert.ok(existsSync(h.htmlPath));
});

test('long split slide directories can be read in order up to the physical limit', async t => {
  const h = await harness(t);
  const deckId = h.load().deck.deckId;
  await h.act({ action: 'submit-review', note: '拆出详细步骤' });
  const split = n => h.call(h.root, 'ppt_deck_edit', { deckId, action: 'split_slide', slideId: 's1',
    expectedPageRevision: 1, parts: Array.from({ length: n }, (_, i) => ({ layout: 'title', title: '第 ' + (i + 1) + ' 步' })) });
  assert.equal((await split(96)).error.code, 'DECK_LIMIT');
  assert.equal((await split(95)).parts.length, 95);
  let slideOffset = 0;
  const ids = [];
  do {
    const list = await h.call(h.root, 'ppt_deck_get', { deckId, slideOffset });
    assert.equal(list.physicalSlideCount, 100);
    assert.equal(list.slideCount, 6);
    assert.ok(list.slides.length && Buffer.byteLength(JSON.stringify(list)) <= 8192);
    ids.push(...list.slides.map(s => s.id));
    slideOffset = list.nextSlideOffset;
    if (slideOffset !== undefined) assert.equal(slideOffset, ids.length);
  } while (slideOffset !== undefined);
  assert.deepEqual(ids, h.load().deck.slides.map(s => s.id));
});

test('concurrent split repairs stage all parts privately and publish by original ID, never by old position', async t => {
  const h = await harness(t);
  const deckId = h.load().deck.deckId;
  await h.act({ action: 'approve-pages', pages: [{ id: 's6', revision: 1 }] });
  for (const id of ['s1', 's2', 's3']) await h.fix(id, '精简并拆页');
  const a = await h.start('s1'), b = await h.start('s2'), c = await h.start('s3');
  const split = (agent, slideId, parts = pair) => h.call(agent, 'ppt_deck_edit',
    { deckId, action: 'split_slide', slideId, expectedPageRevision: 1, parts });
  assert.equal((await split(a, 's2')).error.code, 'PPT_STAGE');
  assert.equal((await split(a, 's1', [pair[0], { layout: 'invalid' }])).error.code, 'BAD_SLIDE');
  assert.equal((await h.call(a, 'ppt_page_context')).staged, false);
  const first = await split(a, 's1'), second = await split(b, 's2');
  assert.equal((await split(a, 's1')).error.code, 'PAGE_CHANGED');
  assert.equal((await split(c, 's3')).staged, true);
  assert.equal(h.snapshot().deck.slides.length, 6);
  const continuation = second.parts[1].slideId;
  const context = agent => h.call(agent, 'ppt_page_context', { slideId: continuation });
  assert.equal((await context(a)).error.code, 'PPT_STAGE');
  assert.equal((await context(b)).staged, true);
  assert.equal((await context(h.root)).error.code, 'PAGE_NOT_FOUND');
  assert.equal((await h.edit(b, continuation, '区间右端点')).staged, true);
  const check = await h.call(b, 'ppt_page_verify', { slideId: continuation, expectedPageRevision: 2 });
  assert.equal(check.slideId, continuation);
  await h.finish(a);
  await h.finish(c, 'aborted');
  await h.finish(b);
  const { deck } = h.snapshot();
  assert.deepEqual(deck.slides.map(s => s.id), ['s1', first.parts[1].slideId, 's2', continuation, 's3', 's4', 's5', 's6']);
  assert.equal(deck.slideCount, 6);
  assert.equal(deck.physicalSlideCount, 8);
  assert.equal(deck.slides[3].title, '区间右端点');
  assert.equal(deck.slides[4].title, '步骤 3');
  assert.deepEqual(deck.slides.filter(s => s.approved).map(s => s.id), ['s6']);
});

test('image assignments reject missing, text-only and unresolved models before delegation', async t => {
  const h = await harness(t);
  h.mark('s1', 'sketch');
  await h.fix('s1', '', ['sketch']);
  await h.fix('s2', '精简标题');
  h.ctx.get = key => key === 'subagentModelSelection' ? {
    allowedRoutes: () => ['flash', 'pro', 'offline'].map(model => ({ provider: 'test', model })),
  } : undefined;
  h.ctx.llm.resolveModelInfo = async (provider, model) => {
    assert.equal(provider, 'test');
    if (model === 'offline') throw Error('unavailable');
    return { inputModalities: model === 'flash' ? ['text', 'image'] : ['text'] };
  };
  const route = async (name, model) => (await h.emit('tools/pre-execute', {
    name: 'subagent', agent: h.root, arguments: { name, provider: 'test', model },
  }, async () => ({ kind: 'allow' })))[0];
  const status = await h.call(h.root, 'ppt_workflow_status');
  assert.deepEqual(status.imageModels, [{ provider: 'test', model: 'flash' }]);
  for (const model of ['pro', 'offline', 'other', undefined]) assert.equal((await route(h.job('s1').name, model)).kind, 'deny');
  assert.equal((await route(h.job('s1').name, 'flash')).kind, 'allow');
  assert.equal((await route(h.job('s2').name, 'pro')).kind, 'allow');
  assert.equal(h.job('s1').status, 'requested');
  const batch = h.load();
  batch.state.pageFixes = [];
  h.project.save(batch);
  await h.act({ action: 'submit-review', sketchIds: ['sketch'] });
  assert.equal((await route('ppt-fix-1', 'pro')).kind, 'deny');
  assert.equal((await route('ppt-fix-1', 'flash')).kind, 'allow');
  h.ctx.get = () => undefined;
  h.root.model = { current: () => ({ provider: 'test', model: 'pro' }) };
  assert.deepEqual((await h.call(h.root, 'ppt_workflow_status')).imageModels, []);
  assert.equal((await route('ppt-fix-1', 'flash')).kind, 'deny');
});

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

test('SVG clarification stays inline, keeps the other six reviews live and wakes the root only once on submit', async t => {
  const h = await harness(t, { assetReview: true });
  const proposed = await h.call(h.root, 'ppt_assets_propose', {
    assets: Array.from({ length: 7 }, (_, i) => ({ name: i === 0 ? '图像注意力' : '图 ' + i, svg })),
  });
  const [target, ...others] = proposed.assets;
  const id = target.id;
  const review = (decision, more) => ({ action: 'asset-review', decision, id, ...more });
  const result = await h.act(review('revise', { note: '精度高一点，格子可以多一点' }));
  assert.equal(result.wake, undefined);
  assert.equal(h.messages.length, 1);
  assert.match(h.messages[0].content[0].text, /精度高一点/);
  assert.match(h.denied('ask_user_question'), /ppt_asset_question/);
  assert.ok(h.denied('ppt_material_recommend'));
  assert.match(h.prompt(h.root), /ppt_asset_question/);
  const args = { assetId: id, question: '希望提高哪一部分的精度？', options: ['网格更密', '轮廓更细', '两者都要'] };
  const ask = () => h.call(h.root, 'ppt_asset_question', args);
  assert.equal((await ask()).pending, true);
  assert.equal((await ask()).ok, false);
  const pending = h.snapshot().assets.find(asset => asset.id === id).question;
  assert.deepEqual(pending.options, args.options);
  const replace = () => h.call(h.root, 'ppt_assets_propose', { assets: [{ name: '新版', replaces: id, svg }] });
  assert.equal((await replace()).ok, false);
  for (const asset of others) await h.act(review('approve', { id: asset.id }));
  assert.equal(h.snapshot().assets.filter(item => item.status === 'approved').length, 6);
  assert.equal(h.snapshot().stage, 'assets');
  const reply = review('answer', { questionId: pending.id, option: 0, note: '改成 12×8' });
  for (const invalid of [{ option: 4 }, { questionId: 'old' }, { option: undefined, note: ' ' }]) {
    assert.equal((await h.command({ ...reply, ...invalid })).kind, 'error');
  }
  assert.equal(h.messages.length, 1);
  assert.equal((await h.act(reply)).wake, undefined);
  assert.equal((await h.command(reply)).kind, 'error');
  assert.equal(h.messages.length, 2);
  assert.match(h.messages[1].content[0].text, /网格更密\n改成 12×8/);
  const initial = { ...pptProjection.init(h.session.header, 0), active: true };
  assert.equal(pptProjection.apply(initial, { type: 'user/message', seq: 3, data: h.messages[1] }), initial);
  assert.equal(h.snapshot().assets[0].question, undefined);
  assert.equal(h.snapshot().assets[0].status, 'revise');
  const revised = (await replace()).assets[0];
  assert.equal(h.snapshot().stage, 'assets');
  await h.act(review('approve', { id: revised.id }));
  assert.equal(h.snapshot().stage, 'draft');
  assert.equal(h.denied('ask_user_question'), undefined);
  assert.equal(h.denied('ppt_material_recommend'), undefined);
});

test('interrupted SVG feedback can be resubmitted, answered with text or discarded without a stale reply', async t => {
  const h = await harness(t, { assetReview: true });
  const [asset] = (await h.call(h.root, 'ppt_assets_propose', { assets: [{ name: '小猫', svg }] })).assets;
  const id = asset.id;
  const review = (decision, extra) => ({ action: 'asset-review', decision, id, ...extra });
  const ask = () => h.call(h.root, 'ppt_asset_question', { assetId: id, question: '保留猫吗？' });
  assert.equal((await ask()).ok, false);
  await h.act(review('revise', { note: '画精细些' }));
  await h.act(review('revise', { note: '网格加密' }));
  assert.match(h.messages.at(-1).content[0].text, /网格加密/);
  await ask();
  const answer = () => review('answer', { questionId: h.snapshot().assets[0].question.id, note: '保留' });
  await h.act(answer());
  assert.equal(h.snapshot().assets[0].clarification.answer, '保留');
  await ask();
  const stale = answer();
  await h.act(review('discard'));
  assert.equal((await h.command(stale)).kind, 'error');
  assert.equal(h.snapshot().assets[0].question, undefined);
});

test('thumbnails follow published slide revisions, resolve SVG images and omit the live script', async t => {
  const h = await harness(t);
  const p = h.load();
  p.store.write(p.files('assets', 'asset.svg'), svg);
  const read = (revision, kind = 'thumbnail') => h.project.readView(h.session, { kind, id: 's2', revision });
  assert.deepEqual(read(1), read(1, 'slide'));
  await h.fix('s2', '做成互动例题');
  const child = await h.start('s2');
  const presentation = {
    html: '<div class="figure">\n {{asset:asset}} \n</div><img src="{{asset:asset}}"><button>下一步</button>',
    css: '.figure{color:blue;background:url("{{asset:asset}}")}',
    javascript: 'document.title="script-only-marker"',
  };
  const result = await h.edit(child, 's2', '互动例题', 1, { slide: { layout: 'html', title: '互动例题', presentation } });
  assert.ok(result.staged);
  assert.ok(read(1).svg);
  assert.throws(() => read(2), { code: 'PAGE_CHANGED' });
  await h.finish(child);
  assert.throws(() => read(1), { code: 'PAGE_CHANGED' });
  const thumbnail = read(2);
  assert.equal(thumbnail.scripted, true);
  assert.equal(thumbnail.html.match(/<img[^>]*src="data:image\/svg\+xml;base64,/g).length, 2);
  assert.match(thumbnail.css, /background:url\("data:image\/svg\+xml;base64,/);
  assert.doesNotMatch(JSON.stringify(thumbnail), /script-only-marker|\{\{asset:/);
  assert.match(read(2, 'slide').html, /script-only-marker/);
});

test('three slots include requested tasks, fourth stays local, and pages publish in completion order', async t => {
  const h = await harness(t);
  await h.fix('s1', '突出有序数组');
  const initial = { ...pptProjection.init(h.session.header, 0), active: true };
  assert.equal(pptProjection.apply(initial, { type: 'user/message', seq: 1, data: h.messages[0] }), initial);
  h.root.status = 'running';
  await h.fix('s2', '标出左端');
  await h.fix('s3', '标出右端');
  await h.fix('s4', '四号意见');
  await h.fix('s4', '补充说明');
  assert.equal(h.messages.length, 3);
  assert.equal(h.job('s4').status, 'queued');
  assert.doesNotMatch(JSON.stringify(h.messages), /四号意见/);
  assert.doesNotMatch(JSON.stringify(await h.call(h.root, 'ppt_workflow_status')), /四号意见/);
  assert.match(h.prompt(h.root), /pageFixes/);
  const name = h.job('s1').name;
  assert.match(h.denied('subagent', { name, reasoning_effort: 'medium' }), /list_subagent_models/);
  assert.equal(h.denied('subagent', { name, provider: 'test', model: 'local', reasoning_effort: 'medium' }), undefined);
  assert.ok(h.guard('ppt-fix-123'));
  assert.ok(h.guard('helper'));
  const a = await h.start('s1'), b = await h.start('s2'), c = await h.start('s3');
  await h.fix('s5', '处理边界');
  assert.equal(h.messages.length, 3);
  assert.equal(h.snapshot().stage, 'review');
  assert.equal(h.snapshot().reviewRound, null);
  const approve = id => ({ action: 'approve-pages', pages: [{ id, revision: 1 }] });
  assert.equal((await h.command(approve('s1'))).kind, 'error');
  await h.act(approve('s6'));
  assert.equal((await h.command({ action: 'submit-review', note: '整套' })).kind, 'error');
  assert.equal((await h.edit(a, 's1', '第一页新版')).staged, true);
  assert.equal((await h.edit(b, 's2', '第二页新版')).staged, true);
  assert.equal((await h.edit(c, 's3', '第三页新版')).staged, true);
  assert.equal(h.snapshot().deck.slides[0].revision, 1);
  await h.finish(b);
  assert.equal(h.messages.length, 4);
  assert.match(h.messages.at(-1).content[0].text, /四号意见\n补充说明/);
  await h.finish(b);
  assert.equal(h.messages.length, 4);
  assert.equal(h.job('s5').status, 'queued');
  const d = await h.start('s4');
  await h.finish(c);
  assert.equal(h.messages.length, 5);
  const e = await h.start('s5');
  await h.finish(a);
  await h.edit(d, 's4', '第四页新版');
  await h.edit(e, 's5', '第五页新版');
  await h.finish(e);
  await h.finish(d);
  const result = h.snapshot();
  assert.ok(result.deck.published);
  assert.ok(result.deck.slides[5].approved);
  assert.deepEqual(result.deck.slides.map(s => s.revision), [2, 2, 2, 2, 2, 1]);
  assert.equal(result.final, null);
  assert.deepEqual(h.load().state.pageFixes, []);
  const html = readFileSync(h.htmlPath, 'utf8');
  for (const slide of result.deck.slides) assert.ok(html.includes(slide.title));
  await h.act({ action: 'approve-pages', pages: result.deck.slides.slice(0, 5).map(({ id, revision }) => ({ id, revision })) });
  assert.ok(h.snapshot().final);
});

test('feedback before start merges, feedback during repair runs once against the published revision', async t => {
  const h = await harness(t);
  await h.fix('s1', '放大标题');
  await h.fix('s1', '加粗');
  const first = await h.start('s1');
  assert.match(h.prompt(first), /单页修复子 Agent/);
  const status = async child => (await h.call(child, 'ppt_workflow_status')).reviewRound;
  assert.equal((await status(first)).note, '放大标题\n加粗');
  await h.edit(first, 's1', '标题已修');
  await h.fix('s1', '增加示例');
  await h.fix('s1', '示例要简短');
  assert.equal(h.messages.length, 1);
  assert.equal(h.snapshot().deck.slides[0].fix.more, true);
  assert.equal((await status(first)).note, '放大标题\n加粗');
  await h.finish(first);
  assert.equal(h.messages.length, 2);
  const second = await h.start('s1');
  assert.equal((await status(second)).note, '增加示例\n示例要简短');
  assert.equal((await status(second)).pageRevision, 2);
  assert.equal((await h.edit(first, 's1', '旧任务', 2)).ok, false);
  assert.equal((await h.edit(second, 's1', '过期写入')).error.code, 'PAGE_CHANGED');
  assert.ok((await h.edit(second, 's1', '简短示例', 2)).ok);
  await h.finish(second);
  const page = h.snapshot().deck.slides[0];
  assert.equal(page.revision, 3);
  assert.equal(page.draftRevision, 1);
  assert.equal(page.title, '简短示例');
  assert.equal(page.fix, undefined);
});

test('only assigned workers may edit, with page-scoped image reads, stale and structural edits rejected', async t => {
  const h = await harness(t);
  h.mark('s1', 'mark1');
  h.mark('s2', 'mark2');
  const action = { action: 'submit-review', scope: 'page', pageId: 's1', pageRevision: 1 };
  for (const extra of [{}, { sketchIds: ['mark2'] }, { note: 'x', pageRevision: 2 }]) {
    assert.equal((await h.command({ ...action, ...extra })).kind, 'error');
  }
  assert.equal(h.messages.length, 0);
  await h.fix('s1', '', ['mark1']);
  await h.fix('s2', '', ['mark2']);
  const a = await h.start('s1'), b = await h.start('s2');
  const read = (child, sketchId) => h.call(child, 'ppt_sketch_read', { sketchId });
  assert.equal((await read(b, 'mark1')).error.code, 'BAD_SELECTION');
  assert.equal((await read(h.root, 'mark1')).ok, true);
  assert.equal((await h.edit(a, 's1', '未读图')).ok, false);
  assert.equal((await read(a, 'mark1')).ok, true);
  assert.equal((await h.edit(h.root, 's1', '主会话越权')).ok, false);
  assert.equal((await h.edit(a, 's2', '越页')).ok, false);
  for (const action of ['add_slide', 'move_slide', 'delete_slide', 'set_title']) {
    assert.equal((await h.edit(a, 's1', '结构', 1, { action })).ok, false);
  }
  assert.equal((await h.edit(a, 's1', '已读图')).ok, true);
  await h.finish(a);
  assert.equal(h.snapshot().deck.slides[0].title, '已读图');
  assert.equal(h.job('s2').status, 'running');
});

test('abort, failed delegation and discarded inbox release slots without publishing partial edits', async t => {
  const h = await harness(t);
  for (const id of ['s1', 's2', 's3', 's4', 's5', 's6']) await h.fix(id, id);
  const a = await h.start('s1');
  await h.edit(a, 's1', '不应发布');
  await h.finish(a, 'aborted');
  assert.equal(h.snapshot().deck.slides[0].title, '步骤 1');
  assert.equal(h.job('s1').status, 'failed');
  assert.equal(h.messages.length, 4);
  await h.emit('agent/inbox/discarded', { agent: h.root, message: h.messages[1] });
  assert.equal(h.job('s2').status, 'failed');
  await h.emit('agent/inbox/claimed', { agent: h.root, message: h.messages[2], turn: 7 });
  await h.emit('session/event', h.session, { type: 'turn/end', data: { turn: 7 } });
  assert.equal(h.job('s3').status, 'failed');
  assert.equal(h.messages.length, 6);
  await h.act({ action: 'discard-page-fix', id: h.job('s3').id });
  assert.equal(h.job('s3'), undefined);
  await h.act({ action: 'retry-page-fix', id: h.job('s1').id });
  assert.equal(h.messages.length, 6);
  const d = await h.start('s4');
  await h.finish(d);
  assert.equal(h.job('s4').status, 'failed');
  assert.equal(h.messages.length, 7);
  assert.equal(h.job('s1').status, 'requested');
  assert.notEqual(h.job('s1').name, a.name);
  const child = await h.start('s1');
  await h.edit(child, 's1', '中断版本');
  h.agents.delete(child.id);
  await h.emit('agent/created', { agent: h.root, signal: new AbortController().signal });
  assert.equal(h.job('s1').status, 'failed');
  await h.act({ action: 'retry-page-fix', id: h.job('s1').id });
  const retry = await h.start('s1');
  await h.finish(retry);
  assert.equal(h.snapshot().deck.slides[0].title, '步骤 1');
});

test('a slow worker survives history pruning and an annotated follow-up reads the new page with the original sketch', async t => {
  const h = await harness(t);
  await h.fix('s1', '标题加粗');
  const slow = await h.start('s1');
  h.mark('s1', 'follow-up');
  await h.fix('s1', '', ['follow-up']);
  for (let i = 1; i <= 11; i++) {
    await h.fix('s2', '修改演示', [], i);
    const fast = await h.start('s2');
    assert.ok((await h.edit(fast, 's2', '演示' + i, i)).ok);
    await h.finish(fast);
  }
  assert.equal(h.job('s1').status, 'running');
  assert.ok((await h.edit(slow, 's1', '加粗标题')).ok);
  await h.emit('session/event', h.session, { type: 'user/message', data: {
    source: { kind: 'subagent-settled', senderSessionId: slow.id, stopReason: 'completed' },
  } });
  const followup = await h.start('s1');
  const { reviewRound } = await h.call(followup, 'ppt_workflow_status');
  assert.equal(reviewRound.pageRevision, 2);
  assert.deepEqual(reviewRound.sketches, ['follow-up']);
  const image = await h.call(followup, 'ppt_sketch_read', { sketchId: 'follow-up' });
  assert.equal(image.pageRevision, 1);
  assert.ok((await h.edit(followup, 's1', '突出中间值', 2)).ok);
  await h.finish(followup);
  assert.deepEqual(h.snapshot().deck.slides.slice(0, 2).map(slide => slide.title), ['突出中间值', '演示11']);
});

test('single page context, atomic patches, isolated verification and settlement share one revision', async t => {
  const h = await harness(t);
  h.mark('s1', 'note-a');
  await h.fix('s1', '修复重放', ['note-a']);
  await h.fix('s2', '别页备注');
  const child = await h.start('s1');
  const read = (args = {}) => h.call(child, 'ppt_page_context', args);
  const patch = (changes, expectedPageRevision = 2) => h.call(child, 'ppt_page_patch', { changes, expectedPageRevision });
  const verify = args => h.call(child, 'ppt_page_verify', args);
  const before = await read();
  assert.deepEqual(before.review, { note: '修复重放', sketches: ['note-a'] });
  assert.equal(before.slideId, 's1');
  assert.equal(before.staged, false);
  assert.doesNotMatch(JSON.stringify(before), /别页备注/);
  for (const name of ['ppt_page_context', 'ppt_page_verify', 'ppt_page_patch', 'ppt_deck_get']) {
    const result = await h.call(child, name, { deckId: before.deckId, slideId: 's2', expectedPageRevision: 1 });
    assert.equal(result.error.code, 'PPT_STAGE');
  }
  const slide = { layout: 'html', title: '重放', notes: '保留讲课备注',
    pptx: { builds: [{ items: '#label' }] },
    presentation: {
      html: '<button id="go">重放</button><p id="label">旧文字</p><div id="cover"></div>',
      css: '#label{position:absolute;left:10px;top:200px;margin:0}#cover{position:absolute;left:0;top:190px;background:white;width:200px;height:80px}',
      javascript: 'document.querySelector("#go").onclick=()=>{setTimeout(()=>{document.body.style.background="red";throw Error("实验报错")},180)}',
    },
  };
  assert.equal((await h.edit(child, 's1', '', 1, { slide })).ok, false);
  await h.call(child, 'ppt_sketch_read', { sketchId: 'note-a' });
  assert.ok((await h.edit(child, 's1', '', 1, { slide })).ok);
  const staged = await read();
  const change = { part: 'html', old: '旧文字', new: '新文字 $&' };
  for (const bad of [
    { ...change, old: '无法匹配' }, { ...change, old: 'id=' }, { ...change, old: '' },
    { ...change, part: '__proto__' }, { ...change, new: '{{asset:missing}}' },
  ]) {
    assert.equal((await patch([change, bad])).ok, false);
    assert.deepEqual(await read(), staged);
  }
  assert.equal((await patch([change], 1)).error.code, 'PAGE_CHANGED');
  const changed = await patch([change, { part: 'css', old: 'left:10px;', new: 'left:1279px;' },
    { part: 'javascript', old: '实验报错', new: '新稿报错' }]);
  assert.equal(changed.pageRevision, 3);
  const current = await read();
  assert.equal(current.staged, true);
  assert.equal(current.slide.notes, slide.notes);
  assert.deepEqual(current.slide.pptx, staged.slide.pptx);
  assert.ok(current.slide.presentation.html.includes('新文字 $&'));
  assert.equal(h.snapshot().deck.slides[0].revision, 1);
  assert.equal((await verify({ expectedPageRevision: 2 })).error.code, 'PAGE_CHANGED');
  assert.equal((await verify({ interaction: { captureMs: [500, 10] } })).error.code, 'BAD_VERIFY');
  const report = await verify({ expectedPageRevision: 3, interaction: { click: '#go', waitBeforeMs: 80, captureMs: [0, 450] } });
  assert.ok(report.ok, JSON.stringify(report));
  assert.equal(report.pageRevision, 3);
  assert.ok(report.issues.some(i => i.type === 'script' && i.text.includes('新稿报错')), JSON.stringify(report));
  assert.ok(report.issues.some(i => i.type === 'overflow' && i.text.includes('新文字')));
  assert.deepEqual(report.screenshots.map(s => s.ms), [0, 450]);
  const images = report.screenshots.map(s => readFileSync(s.path));
  assert.equal(images[0].toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.notDeepEqual(images[0], images[1]);
  assert.equal((await patch([{ part: 'css', old: 'left:1279px;', new: 'left:10px;' }], 3)).pageRevision, 4);
  const next = await verify({ checks: ['overlap'] });
  assert.ok(next.issues.some(i => i.type === 'overlap'), JSON.stringify(next));
  assert.equal(next.screenshots.length, 0);
  await h.finish(child);
  assert.equal(h.snapshot().deck.slides[0].revision, 4);
  assert.equal((await read()).error.code, 'PPT_STAGE');
  assert.equal((await h.call(h.root, 'ppt_page_context', { slideId: 's1' })).slide.notes, slide.notes);
  assert.equal((await h.call(h.root, 'ppt_page_patch', { slideId: 's1', expectedPageRevision: 4,
    changes: [{ ...change, old: '新文字', new: '越权' }] })).error.code, 'PPT_STAGE');
});

test('long pages return usable parts, with Unicode continuation and no disk fallback', async t => {
  const h = await harness(t);
  await h.fix('s3', '只改背景');
  const child = await h.start('s3');
  const read = args => h.call(child, 'ppt_page_context', args);
  const html = '<div>' + '数🔢字'.repeat(1500) + '</div>';
  const put = (html, revision) => h.edit(child, 's3', '', revision, {
    slide: { layout: 'html', title: '长页', presentation: { html, css: 'body{color:blue}' } },
  });
  assert.ok((await put(html, 1)).ok);
  assert.equal((await read()).slide.presentation.html, html);
  const long = html.repeat(4);
  assert.ok((await put(long, 2)).ok);
  const summary = await read();
  assert.ok(summary.truncated && summary.parts.includes('html'));
  assert.equal(summary.path, undefined);
  let offset = 0, entire = '';
  do {
    const part = await read({ part: 'html', offset, expectedPageRevision: 3 });
    assert.ok(part.source && Buffer.byteLength(JSON.stringify(part)) <= 24 * 1024);
    entire += part.source;
    offset = part.nextOffset;
  } while (offset !== null);
  assert.equal(entire, long);
  assert.equal((await read({ part: 'css' })).source, 'body{color:blue}');
  assert.equal((await read({ part: 'css', offset: -1 })).error.code, 'BAD_OFFSET');
  assert.equal((await read({ part: 'constructor' })).error.code, 'BAD_PART');
});

test('root verifies template pages and can patch a reviewed HTML page only in an active round', async t => {
  const h = await harness(t);
  const call = (name, args) => h.call(h.root, name, { slideId: 's2', ...args });
  const report = await call('ppt_page_verify', {});
  assert.ok(report.ok, JSON.stringify(report));
  assert.deepEqual(report.issues, []);
  assert.equal((await call('ppt_page_verify', { interaction: { click: '#missing' } })).error.code, 'VERIFY_CLICK');
  await h.act({ action: 'submit-review', note: '改变颜色' });
  assert.ok((await h.edit(h.root, 's2', '', 1, { slide: { title: '颜色', layout: 'html',
    presentation: { html: '<b>颜色</b>', css: 'b{color:red}' } } })).ok);
  const context = await call('ppt_page_context');
  assert.equal(context.review.note, '改变颜色');
  const result = await call('ppt_page_patch', { expectedPageRevision: context.pageRevision,
    changes: [{ part: 'css', old: 'red', new: 'green' }] });
  assert.equal(result.pageRevision, 3);
  assert.equal((await call('ppt_page_context')).slide.presentation.css, 'b{color:green}');
});

test('batch tools are limited to the active round and cannot bypass the sketch requirement', async t => {
  const h = await harness(t);
  const pageId = 's2';
  await h.fix(pageId, '换成代码页');
  const first = await h.start(pageId);
  const slide = { layout: 'html', title: '区间', presentation: { html: '<div>左端点</div>' } };
  assert.ok((await h.edit(first, pageId, '', 1, { slide })).ok);
  await h.finish(first);
  const sketchId = 'mark-2';
  h.mark(pageId, sketchId, 2);
  await h.act({ action: 'submit-review', sketchIds: [sketchId] });
  const child = { id: 'batch', name: 'ppt-fix-2', session: { header: { origin: 'subagent' }, requestHeader: () => null },
    options: { provider: 'local', model: 'test' } };
  h.agents.set(child.id, child);
  await h.emit('subagent/start', { id: child.id, parentSessionId: h.root.id });
  const read = slideId => h.call(child, 'ppt_page_context', { slideId });
  assert.equal((await read('s1')).error.code, 'PPT_STAGE');
  assert.deepEqual((await read(pageId)).review.sketches, [sketchId]);
  const patch = () => h.call(child, 'ppt_page_patch', { slideId: pageId, expectedPageRevision: 2,
    changes: [{ part: 'html', old: '左端点', new: '右端点' }] });
  assert.equal((await patch()).error.code, 'PPT_STAGE');
  await h.call(child, 'ppt_sketch_read', { sketchId });
  assert.equal((await patch()).pageRevision, 3);
  assert.equal((await read(pageId)).slide.presentation.html, '<div>右端点</div>');
  await h.finish(child);
});
