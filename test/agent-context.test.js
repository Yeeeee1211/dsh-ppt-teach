import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { scopePptContext } from '../src/agent-context.js';
import { pptPrompt, subagentPrompt } from '../src/prompt.js';
import { subagentDraftState } from '../src/research.js';
import { readSkill } from '../src/skills.js';
import { registerTools } from '../src/tools.js';
import { pptProjection } from '../src/projection.js';

test('PPT preset can load on DSH 0.4 without the retired Office and workflow rows', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const patch = readFileSync(new URL('../' + pkg.dsh.bundle.patch, import.meta.url), 'utf8');
  assert.ok(patch.includes(pkg.name));
  assert.match(patch, /@deepseek-ai\/dsh-agent-preset/);
  assert.doesNotMatch(patch, /@deepseek-ai\/dsh-tool-office\b/);
  assert.doesNotMatch(patch, /@deepseek-ai\/dsh-workflow-ptc\b/);
  assert.doesNotMatch(patch, /@deepseek-ai\/dsh-tool-workflow\b/);
  assert.doesNotMatch(patch, /workflowEngine\s*:/);
  assert.equal(pkg.engines?.dsh, '^0.4.0-rc.2');
});

test('0.2 still gates registered tools by step when there is no composable registry', () => {
  const main = { session: {} }, normal = { session: {} };
  const predicates = new Map();
  const ctx = { effect: fn => fn(), tools: {
    register(tool, { when }) { predicates.set(tool.name, when); },
  } };
  registerTools(ctx, {}, agent => agent, agent => agent === main);
  assert.equal(predicates.get('ppt_deck_create')({ agent: main }), true);
  assert.equal(predicates.get('ppt_deck_create')({ agent: normal }), false);
  assert.equal(predicates.get('ppt_research_report')({ agent: main }), false);
});

test('a 0.3 session created in PPT mode collects the first message without a preset change', () => {
  const message = { seq: 0, type: 'user/message', data: {
    source: { kind: 'user' }, content: [{ type: 'text', text: '二分查找 @lesson.md' }],
  } };
  const initial = pptProjection.init({ agentPreset: 'dsh-ppt' }, 0);
  const state = pptProjection.apply(initial, message);
  assert.equal(state.materials[0].path, 'lesson.md');
  assert.equal(state.userTexts[0].text, '二分查找 @lesson.md');
  assert.equal(state.revision, 1);
  const switched = pptProjection.apply(state, { seq: 1, type: 'agent-preset/selected', data: { agentPreset: 'standard' } });
  assert.equal(pptProjection.apply(switched, { ...message, seq: 2 }), switched);
  const child = pptProjection.init({ agentPreset: 'dsh-ppt', origin: 'subagent' }, 0);
  assert.equal(pptProjection.apply(child, message), child);
});

test('0.3 tool registry resolves the same live permissions for listings, lookups and execution', async () => {
  let registry, phase;
  const main = { session: {} }, normal = { session: {} };
  const child = role => ({ session: {}, root: main, role });
  const fix = child('fix'), search = child('research');
  const ctx = {
    effect: fn => fn(),
    tools: { include(source) { registry = source; }, register() { assert.fail('0.3 ignores register options'); } },
  };
  registerTools(ctx, {}, agent => agent.root ?? agent, agent => agent === main,
    { phase: () => phase }, { phase: () => undefined }, undefined, { roleOf: agent => agent.role });
  const names = agent => registry.getAll(agent).map(tool => tool.name);
  assert.deepEqual(names(normal), []);
  assert.deepEqual(names({}), []); // A preset scope is not a live Agent.
  assert.ok(names(undefined).includes('ppt_deck_edit')); // Host catalog for restrictions
  assert.deepEqual(names(search).sort(), ['ppt_research_fetch', 'ppt_research_report', 'ppt_workflow_status']);
  assert.equal(registry.get('ppt_research_report', main), undefined);
  assert.equal(registry.get('ppt_deck_create', fix), undefined);
  const edit = registry.get('ppt_deck_edit', main);
  assert.ok(edit && registry.getAll(main).includes(edit));
  assert.equal(registry.get('ppt_deck_edit', normal), undefined);
  phase = 'searching';
  assert.equal(registry.get('ppt_deck_edit', main), undefined);
  assert.ok(!names(main).includes('ppt_deck_edit'));
  assert.equal((await edit.execute({}, { agent: main })).error.code, 'PPT_MODE');
  assert.equal(registry.get('ppt_deck_edit', fix), edit);
  phase = undefined;
  assert.equal(registry.get('ppt_deck_edit', main), edit);
});

test('PPT scopes include preset tools, handle delayed children and reconnects, and leave other sessions alone', async () => {
  const handlers = new Map(), agents = new Map(), changes = new Set();
  const tools = ['read', 'read_image', 'pwsh', 'web_fetch', 'web_search', 'skill', 'subagent', 'wait_agent',
    'list_subagent_models', 'send_message', 'ask_user_question', 'mcp__github__issue', 'mcp__playwright__browser_click'];
  let cleanup;
  const ctx = {
    agents, effect: fn => { cleanup = fn(); }, on: (name, handler) => handlers.set(name, handler),
  };
  const emit = (name, ...args) => handlers.get(name)(...args);
  const create = (id, root, role) => {
    const denied = new Set();
    const agent = { id, root, role, visible: () => tools.filter(name => !denied.has(name)) };
    agent.ctx = { inject(_deps, fn) {
      let change;
      fn({
        on(name, handler) {
          assert.equal(name, 'tools/change');
          changes.add(handler);
          change = handler;
        },
        tools: {
          getAll(scope) {
            if (scope === undefined) return [{ name: 'team_task_create' }];
            assert.equal(scope, agent);
            return [...agent.visible(), 'run_code'].map(name => ({ name }));
          },
          restrict({ deny }) {
            assert.ok(!deny.includes('run_code'), 'the PTC entry is reserved by DSH');
            for (const name of deny) denied.add(name);
            change();
          },
        },
      });
      return { dispose() { changes.delete(change); denied.clear(); } };
    } };
    agents.set(id, agent);
    return agent;
  };
  const main = create('main'), normal = create('other');
  let ppt = true;
  scopePptContext(ctx, a => a?.root ?? a, a => a === main && ppt, { roleOf: a => a.role });
  for (const agent of [main, normal]) emit('agent/created', { agent });
  const fix = create('fix', undefined, 'fix');
  emit('agent/created', { agent: fix });
  fix.root = main;
  emit('subagent/start', { id: fix.id });
  const search = create('search', main, 'research');
  emit('agent/created', { agent: search });
  tools.push('team_task_create');
  assert.ok(!main.visible().includes('team_task_create'));
  tools.push('mcp__other__late', 'mcp__playwright__browser_snapshot');
  for (const change of changes) change();
  assert.deepEqual(normal.visible(), tools);
  assert.deepEqual(fix.visible(), ['read_image', 'mcp__playwright__browser_click', 'mcp__playwright__browser_snapshot']);
  assert.deepEqual(search.visible(), ['web_fetch', 'web_search']);
  assert.deepEqual(main.visible(), tools.filter(name => !['skill', 'team_task_create', 'mcp__github__issue', 'mcp__other__late'].includes(name)));
  const sections = ['harness:identity', 'tool:pwsh', 'mcp-resource-servers', 'mcp:github', 'mcp:playwright',
    'tool:goal', 'dsh-ppt:teacher-workflow'].map(name => ({ name }));
  const assemble = agent => emit('system-prompt/assemble', {}, { agent }, async () => ({ sections }));
  assert.deepEqual((await assemble(normal)).sections, sections);
  assert.deepEqual((await assemble(fix)).sections.map(s => s.name),
    ['harness:identity', 'mcp:playwright', 'dsh-ppt:teacher-workflow']);
  const messages = ['user', 'skill-catalog', 'skill-invocation', 'runtime-context'].map(kind => ({ source: { kind } }));
  const step = agent => emit('agent/pre-step', { agent }, async () => ({ kind: 'enter', messages }));
  assert.deepEqual((await step(main)).messages, [messages[0], messages[3]]);
  assert.equal((await step(normal)).messages, messages);
  ppt = false;
  emit('agent-preset/selected', main.id);
  assert.deepEqual(main.visible(), tools);
  await cleanup();
  assert.equal(changes.size, 0);
});

test('only enabled design text is loaded in authoring and repair, never in research or other lessons', () => {
  const selected = 'imported-' + '1'.repeat(20);
  const state = { enabledSkills: [], disabledSkills: [], ...subagentDraftState() };
  const reads = [];
  const project = { state, rules: '课件规则', directory: 'example', skillLibrary: {
    read(id) { reads.push(id); return { id, title: '课件配色', content: '颜色按数据语义区分' }; },
    list() { assert.fail('should not read the shared catalog'); },
  } };
  const main = () => pptPrompt(project, 'review');
  const fix = () => subagentPrompt(project, 'fix');
  const primary = readSkill('html-slide-design').content;
  const subject = readSkill('information-technology').content;
  assert.ok(main().includes(primary) && !main().includes(subject));
  assert.deepEqual(reads, []);
  state.disabledSkills.push('html-slide-design');
  state.enabledSkills.push('information-technology', selected);
  for (const prompt of [main(), fix()]) {
    assert.ok(!prompt.includes(primary) && prompt.includes(subject));
    assert.match(prompt, /颜色按数据语义区分/);
    assert.match(prompt, /ppt_page_verify/);
  }
  assert.doesNotMatch(subagentPrompt(project, 'research'), /颜色按数据语义区分|设计参考结束|课件规则/);
  assert.deepEqual(reads, [selected, selected]);
  state.enabledSkills = [];
  assert.doesNotMatch(main(), /颜色按数据语义区分|设计参考结束/);
  for (const stage of ['interview', 'revision', 'review']) {
    const prompt = pptPrompt(project, stage);
    assert.match(prompt, /list_subagent_models/);
    assert.match(prompt, /provider、model 和 reasoning_effort/);
  }
});
