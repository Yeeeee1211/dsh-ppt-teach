import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { pptProjection } from '../src/projection.js';

// Render the two registered slots as element trees, without a browser or any DSH account.
function client({ effects, globals } = {}) {
  let loader, copy;
  const slots = new Map();
  let state = [];
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(initial) {
      const value = state.length ? state.shift() : typeof initial === 'function' ? initial() : initial;
      return [value, () => {}];
    },
    useEffect(effect) { effects?.push(effect); }, useRef: current => ({ current }), useId: () => 'panel', useCallback: fn => fn,
  };
  const window = { __ModuleLoader__: { load: value => { loader = value; } } };
  runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window, AbortController, ...globals });
  const plugin = loader.factory(() => react);
  plugin.apply({
    effect: fn => fn(), locale: { register: (_, value) => { copy = value.zh; } },
    slots: { inject: (_, fn) => fn(), register: (slot, fn) => slots.set(slot.name, fn) },
  });
  const props = view => ({ t: key => copy[key], sessionId: 'lesson', useInput: () => false,
    useProjection: key => key === 'agentPreset' ? 'dsh-ppt' : view });
  return {
    slots, props, inject: plugin.inject,
    tile(element, fields) {
      state = [...fields];
      return element.type(element.props);
    },
    assetFeedback(asset, act, fields = []) {
      const dock = slots.get('conversation.input.dock')(props({ subagent: false, revision: 1 }));
      state = [{ stage: 'assets', assets: [asset], materials: [] }, { drawings: {}, note: '' }, 'assets'];
      let tree = dock.type(dock.props);
      for (const name of ['Assets', 'AssetCard', 'AssetFeedback']) {
        const element = find(tree, node => node.type?.name === name);
        if (name === 'AssetFeedback') state = [...fields];
        tree = element.type({ ...element.props, act });
      }
      return tree;
    },
    review(data, local, overrides) {
      const dock = slots.get('conversation.input.dock')(props({ subagent: false, revision: 1 }));
      state = [data, local, 'review'];
      const panel = dock.type(dock.props);
      const review = find(panel, element => element.type?.name === 'Review');
      return review.type({ ...review.props, ...overrides });
    },
  };
}

function find(node, predicate) {
  if (!node || typeof node !== 'object') return;
  if (predicate(node)) return node;
  for (const child of Array.isArray(node) ? node : node.children ?? []) {
    const result = find(child, predicate);
    if (result) return result;
  }
}

test('both PPT slots stay unmounted in a child with the inherited preset and while its projection loads', () => {
  const { slots, props } = client();
  const view = origin => {
    const state = pptProjection.init({ origin }, 0);
    const active = pptProjection.apply(state, { type: 'agent-preset/selected', seq: 1, data: { agentPreset: 'dsh-ppt' } });
    return pptProjection.wire.viewSchema.parse(pptProjection.wire.view(active));
  };
  assert.equal(slots.size, 2);
  for (const slot of slots.values()) {
    assert.equal(slot(props(undefined)), null);
    assert.equal(slot(props(view('subagent'))), null);
    assert.equal(slot(props(view('user'))).props.revision, 2);
  }
});

test('SVG questions keep choices and free text inside the asset, without default answers or implicit submission', () => {
  const { assetFeedback } = client();
  const actions = [];
  const asset = { id: 'svg1', status: 'revise', name: '图像注意力', feedback: '精度高一点',
    question: { id: 'q1', question: '哪部分需要细化？', options: ['网格', '轮廓'] } };
  const render = fields => assetFeedback(asset, action => actions.push(action), fields);
  const button = (tree, text) => find(tree, node => node.type === 'button' && node.children.includes(text));
  const initial = render();
  assert.equal(button(initial, '提交回答').props.disabled, true);
  assert.equal(button(initial, '网格').props['aria-pressed'], false);
  button(initial, '网格').props.onClick();
  assert.deepEqual(actions, []);
  const selected = render([0, '改成 12×8']);
  assert.equal(button(selected, '网格').props['aria-pressed'], true);
  assert.equal(button(selected, '提交回答').props.disabled, false);
  button(selected, '提交回答').props.onClick();
  assert.deepEqual({ ...actions[0] }, { id: 'svg1', action: 'asset-review', decision: 'answer',
    questionId: 'q1', option: 0, note: '改成 12×8' });
  delete asset.question;
  assert.ok(button(render(), '补充修改意见'));
  button(render([undefined, '网格更密', true]), '重新提交').props.onClick();
  assert.deepEqual({ ...actions[1] }, { id: 'svg1', action: 'asset-review', decision: 'revise', note: '网格更密' });
  button(initial, '按原意见继续').props.onClick();
  assert.deepEqual({ ...actions[2] }, { id: 'svg1', action: 'asset-review', decision: 'answer',
    questionId: 'q1', note: '按原意见继续' });
});

test('the slide rail loads visible HTML pages, shows an image and drops it on a revision change', () => {
  const effects = [], requests = [];
  let observed;
  class IntersectionObserver {
    observe(element) { observed = element; }
    disconnect() { observed = null; }
  }
  const { review, tile } = client({ effects, globals: { IntersectionObserver } });
  const page = { id: 'demo', revision: 1, number: 2, title: '读这句话', interactive: true };
  const read = async request => { requests.push(request); return { svg: '<svg/>' }; };
  const tree = review({ stage: 'review', materials: [], assets: [], deck: { published: true, slides: [page] } },
    { note: '', drawings: {} }, { read });
  const element = find(tree, node => node.type?.name === 'SlideTile');
  effects.length = 0;
  const hidden = tile(element, [false]);
  hidden.props.ref.current = {};
  const cleanup = effects.splice(0).map(effect => effect());
  assert.equal(observed, hidden.props.ref.current);
  assert.equal(requests.length, 0);
  cleanup.forEach(stop => stop?.());
  assert.equal(observed, null);
  tile(element, [true]);
  const loaded = effects.splice(0).map(effect => effect());
  assert.deepEqual(requests.map(item => ({ ...item })), [{ kind: 'thumbnail', id: 'demo', revision: 1 }]);
  loaded.forEach(stop => stop?.());
  const ready = { key: 'thumbnail/demo//1/0', value: 'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E' };
  const image = node => node.type === 'img';
  assert.match(find(tile(element, [true, ready]), image).props.src, /^data:image\/svg\+xml/);
  page.revision = 2;
  assert.equal(find(tile(element, [true, ready]), image), undefined);
});

test('review distinguishes teaching pages from approvals of the actual split slides', () => {
  const slides = [{ id: 'a', number: 1, revision: 1, approved: true }, { id: 'b', number: 2, revision: 1 }];
  const tree = client().review({ stage: 'review', materials: [], assets: [], deck: { published: true, slideCount: 1, slides } },
    { note: '', drawings: {} }, {});
  assert.ok(find(tree, node => node.type === 'span' && node.children.includes('共 1 个教学页 · 1/2 张已通过')));
});

test('the primary action submits only current slide notes and drawings, preserving other drafts and deck feedback', async () => {
  const { review } = client();
  const drawing = (note, strokes = []) => ({ note, strokes, regions: [] });
  const local = { note: '跨页意见', drawings: {
    's1/1/overlay': drawing('标题加粗'), 's1/1/board': drawing('调整间距', [{ tool: 'rect' }]),
    's2/1/overlay': drawing('第二页备注'),
  } };
  const data = { stage: 'review', materials: [], assets: [], deck: { published: true, revision: 4, slides: [
    { id: 's1', revision: 2, draftRevision: 1, number: 1, interactive: true },
    { id: 's2', revision: 1, number: 2, fix: { status: 'running' } },
  ] } };
  const actions = [], cleared = [];
  const render = () => review(data, local, {
    perform: task => task(), act: action => actions.push(action),
    writeDrawing: key => cleared.push(key), writeNote: () => assert.fail('cleared cross-slide feedback'),
    commit: async (_, mode, slide) => {
      assert.equal(mode, 'board');
      assert.equal(slide.id, 's1');
      return { sketchId: 'board1' };
    },
  });
  const button = (tree, title) => find(tree, node => node.type === 'button' && node.children.includes(title));
  const tree = render();
  assert.ok(find(tree, node => node.type === 'label' && node.children.includes('本页备注')));
  const fix = button(tree, '修复当前页面');
  assert.match(fix.props.className, /dppt-primary/);
  assert.equal(fix.props.disabled, false);
  await fix.props.onClick();
  assert.deepEqual(JSON.parse(JSON.stringify(actions)), [{ action: 'submit-review', scope: 'page', pageId: 's1',
    pageRevision: 2, note: '标题加粗', sketchIds: ['board1'] }]);
  assert.deepEqual(cleared, ['s1/1/overlay', 's1/1/board']);
  for (const key of cleared) delete local.drawings[key];
  assert.equal(button(render(), '修复当前页面').props.disabled, true);
  assert.equal(button(render(), '提交整套课件意见（2 页）').props.disabled, true);
  delete data.deck.slides[1].fix;
  assert.equal(button(render(), '提交整套课件意见（2 页）').props.disabled, false);
});

test('the client injects the associated remote command service by its 0.4 key', () => {
  const { inject } = client();
  assert.ok(inject.includes('remote:commands'));
  assert.ok(!inject.includes('remote.commands'));
});
