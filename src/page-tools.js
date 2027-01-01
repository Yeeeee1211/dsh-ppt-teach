import { CODE_PARTS, MAX_CODE_BYTES } from './html-slide.js';
import { isRecord, requireThat } from './store.js';

// Normal teaching slides fit in one result. Larger pages expose selectable
// parts and Unicode code point offsets, never a path into the shared deck.
export const PAGE_CONTEXT_BYTES = 24 * 1024;
const size = value => Buffer.byteLength(JSON.stringify(value));

export function pageContext(project, slide, { part, offset = 0 }) {
  const { deck, state, pageFix } = project;
  const round = state.round?.pages.includes(slide.id) ? state.round : undefined;
  const review = pageFix ?? round;
  const context = {
    deckId: deck.deckId, slideId: slide.id, pageRevision: slide.revision,
    pageNumber: deck.slides.indexOf(slide) + 1, title: slide.title, layout: slide.layout,
    staged: !!pageFix && (slide.id !== pageFix.pageId || slide.revision !== pageFix.pageRevision),
    review: {
      note: review?.note ?? '',
      sketches: pageFix?.sketches ?? state.sketches
        .filter(item => item.pageId === slide.id && round?.sketches.includes(item.id)).map(item => item.id),
    },
    ...(review?.scope && { scope: review.scope }),
  };
  const full = { ...context, slide };
  // Reserve space for the enclosing tool result's ok field.
  const limit = PAGE_CONTEXT_BYTES - 16;
  if (part === undefined && offset === 0 && size(full) <= limit) return full;
  const sources = {
    ...slide.presentation,
    ...(slide.pptx && { pptx: JSON.stringify(slide.pptx) }),
    ...(slide.elements && { elements: JSON.stringify(slide.elements) }),
    notes: slide.notes,
  };
  if (part === undefined) {
    requireThat(offset === 0, 'BAD_OFFSET', '续读时请同时指定 part 和 offset。');
    return { ...context, truncated: true, parts: Object.keys(sources),
      hint: '请指定 part 读取需要的部分，按 nextOffset 续读。' };
  }
  requireThat(typeof part === 'string' && Object.hasOwn(sources, part), 'BAD_PART', '当前页没有这部分源码。');
  const code = Array.from(sources[part]);
  requireThat(Number.isSafeInteger(offset) && offset >= 0 && offset <= code.length, 'BAD_OFFSET', '源码位置无效。');
  const result = { ...context, part, source: '', nextOffset: null };
  let length = Math.min(code.length - offset, limit);
  for (;;) {
    result.source = code.slice(offset, offset + length).join('');
    result.nextOffset = offset + length < code.length ? offset + length : null;
    if (size(result) <= limit) return result;
    length = Math.floor(length / 2);
    requireThat(length, 'PAGE_CONTEXT_LIMIT', '本页意见过长，请用 ppt_deck_get 分段读取。');
  }
}

// Apply all changes to a copy. No partial edits, replacement interpolation or
// regex matching. The normal edit path validates the entire resulting slide.
export function patchSlide(slide, changes) {
  requireThat(slide.presentation, 'BAD_HTML', '局部替换只适用于 HTML 页。其他版式请用 ppt_deck_edit。');
  requireThat(Array.isArray(changes) && changes.length > 0 && changes.length <= 32,
    'BAD_PATCH', '请一次提交 1 至 32 处替换。');
  const presentation = { ...slide.presentation };
  for (const [index, change] of changes.entries()) {
    requireThat(isRecord(change) && CODE_PARTS.includes(change.part) && typeof change.old === 'string'
      && change.old.length && typeof change.new === 'string' && change.new.length <= MAX_CODE_BYTES,
    'BAD_PATCH', '每处替换需要 part、非空的 old 和字符串 new。');
    const code = presentation[change.part];
    const start = code.indexOf(change.old);
    requireThat(start >= 0 && code.indexOf(change.old, start + 1) < 0, 'PATCH_MATCH',
      '第 ' + (index + 1) + ' 处原文' + (start < 0 ? '不存在' : '不唯一') + '，请核对当前版本并补足上下文。');
    const next = code.slice(0, start) + change.new + code.slice(start + change.old.length);
    requireThat(Buffer.byteLength(next) <= MAX_CODE_BYTES, 'BAD_HTML', '替换后的页面源码过大。');
    presentation[change.part] = next;
  }
  requireThat(CODE_PARTS.some(key => presentation[key] !== slide.presentation[key]), 'BAD_PATCH', '本次替换没有修改页面。');
  return { ...slide, presentation };
}
