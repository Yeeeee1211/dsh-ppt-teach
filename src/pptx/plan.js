import { isRecord, requireThat } from '../store.js';

export const MAX_PRESENTATION_PAGES = 100;

const check = (test, message) => requireThat(test, 'BAD_PPTX_PLAN', 'PPTX 互动说明需要修改。' + message);

function fields(record, keys) {
  check(isRecord(record) && Object.keys(record).every(key => keys.includes(key)), '只支持以下字段 ' + keys.join('、') + '。');
}
function list(items, max, label) {
  check(Array.isArray(items) && items.length <= max, label + '最多 ' + max + ' 项。');
  return items;
}
function selector(value) {
  check(typeof value === 'string' && value.trim() && value.length <= 180 && !/[\x00-\x1f]/.test(value), '请提供本页 CSS 选择器。');
  return value.trim();
}

// A state always starts from a fresh instance of the same slide. A reset is
// simply a link to the first state. Never carry script or file names here.
export function validatePlan(plan) {
  fields(plan, ['states', 'links', 'builds']);
  check(Buffer.byteLength(JSON.stringify(plan)) <= 32 * 1024, '单页说明最多 32 KiB。');
  const ids = new Set();
  const states = list(plan.states ?? [{ id: 'main' }], 20, '状态').map((state, i) => {
    fields(state, ['id', 'steps', 'ready']);
    const { id, ready } = state;
    check(typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id) && !ids.has(id), '状态编号需唯一，使用字母、数字、下划线或短横线。');
    ids.add(id);
    const steps = list(state.steps ?? [], 12, '每个状态的点击步骤').map(step => {
      fields(step, ['click']);
      return { click: selector(step.click) };
    });
    check(i ? steps.length : !steps.length, '首个状态是初始题面，不能点击。后续状态需要从题面开始的点击步骤。');
    if (ready !== undefined) {
      fields(ready, ['selector', 'text']);
      check(ready.text === undefined || typeof ready.text === 'string' && ready.text.length <= 200, '就绪文字最多 200 字。');
      return { id, steps, ready: { selector: selector(ready.selector), ...(ready.text !== undefined && { text: ready.text }) } };
    }
    return { id, steps };
  });
  check(states.length, '至少需要初始状态。');
  const destinations = new Set();
  const links = list(plan.links ?? [], 160, '按钮跳转').map(link => {
    fields(link, ['from', 'target', 'to']);
    const { from, to } = link;
    const target = selector(link.target);
    check(ids.has(from) && ids.has(to), '跳转两端必须是本页已有状态。');
    const key = from + '\n' + target;
    check(!destinations.has(key), '同一状态的按钮只能有一个目标。');
    destinations.add(key);
    return { from, target, to };
  });
  const reached = new Set([states[0].id]);
  for (const id of reached) for (const link of links) if (link.from === id) reached.add(link.to);
  check(reached.size === ids.size, '存在从题面无法点击到达的状态。');
  const builds = list(plan.builds ?? [], 40, '淡入动画').map(build => {
    fields(build, ['state', 'items', 'effect', 'intervalMs', 'trigger']);
    const { state = states[0].id, intervalMs = 300, trigger = 'click', effect = 'fade' } = build;
    check(ids.has(state) && ['auto', 'click'].includes(trigger) && effect === 'fade'
      && Number.isInteger(intervalMs) && intervalMs >= 100 && intervalMs <= 3000, '核对动画状态、触发方式和间隔（100–3000 毫秒）。');
    return { state, items: selector(build.items), trigger, effect, intervalMs };
  });
  return { states, links, builds };
}

export function exportSummary(deck) {
  const staticPages = [];
  let extra = 0;
  for (const [i, slide] of deck.slides.entries()) {
    if (slide.pptx) extra += slide.pptx.states.length - 1;
    if (slide.presentation?.javascript.trim() && !slide.pptx?.links.length && !slide.pptx?.builds.length) staticPages.push(i + 1);
  }
  return { extra, staticPages };
}
