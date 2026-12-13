// Runs in Chromium's isolated world. CSS Custom Highlights hide individual
// ranges without changing line breaks, inherited colours, borders or SVG.
export function measure({ links, builds }) {
  const rect = r => ({ x: r.x, y: r.y, w: r.width, h: r.height });
  const visible = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const onSlide = r => r.width > 0 && r.height > 0 && r.x >= -1 && r.y >= -1 && r.right <= 1281 && r.bottom <= 721;
  const targets = new Set();
  const covered = (el, r) => [0.15, 0.5, 0.85].some(fraction => {
    const top = document.elementFromPoint(r.x + r.width * fraction, r.y + r.height / 2);
    return top && !el.contains(top) && !top.contains(el);
  });
  const buttons = links.map(({ target, to }) => {
    const matches = document.querySelectorAll(target);
    const el = matches[0];
    if (matches.length !== 1 || targets.has(el) || !visible(el) || el.matches(':disabled')
      || !onSlide(el.getBoundingClientRect()) || covered(el, el.getBoundingClientRect())) {
      throw Error('按钮缺失、被隐藏、超出画面或重复匹配。');
    }
    targets.add(el);
    return { ...rect(el.getBoundingClientRect()), to };
  });
  const effects = [];
  for (const { items, trigger, intervalMs } of builds) {
    const elements = document.querySelectorAll(items);
    if (!elements.length || elements.length + effects.length > 80) throw Error('动画选择器没有匹配项或总数超过 80。');
    for (const el of elements) {
      if (effects.some(e => e.el.contains(el) || el.contains(e.el))) throw Error('分步动画的文字块不能重叠。');
      effects.push({ el, trigger, intervalMs, found: false });
    }
  }
  const warnings = new Set();
  if ([...document.querySelectorAll('button,[role=button],input,select,textarea,a[href],summary')].some(el =>
    visible(el) && onSlide(el.getBoundingClientRect()) && ![...targets].some(t => t.contains(el) || el.contains(t)))) {
    warnings.add('部分控件只保留外观，完整操作请用 HTML。');
  }

  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function ink(css) {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = css;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return { color: [r, g, b].map(c => c.toString(16).padStart(2, '0')).join(''), alpha: a / 255 };
  }
  function fontFace(css) {
    const face = css.fontFamily.split(',')[0].trim().replace(/["']/g, '');
    if (/monospace|ui-monospace/i.test(face)) return 'Consolas';
    if (!face || /^(system-ui|sans-serif|ui-sans-serif|inherit)$/i.test(face)) return 'Microsoft YaHei';
    if (face === 'serif') return 'SimSun';
    return face.slice(0, 80);
  }
  // Single-line runs need just one layout query. Split wrapped text by
  // measured grapheme position, keeping emoji and combining marks intact.
  const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' });
  function linesOf(node) {
    const whole = document.createRange();
    whole.selectNodeContents(node);
    if (whole.getClientRects().length <= 1) return [whole];
    let line, y;
    const ranges = [];
    for (const { segment, index } of segmenter.segment(node.data)) {
      const r = document.createRange();
      r.setStart(node, index);
      r.setEnd(node, index + segment.length);
      const b = r.getBoundingClientRect();
      if (b.width <= 0) continue;
      if (!line || Math.abs(b.y - y) > 1) {
        line = r;
        y = b.y;
        ranges.push(line);
      } else line.setEnd(node, index + segment.length);
    }
    return ranges;
  }
  const highlight = new Highlight();
  const lines = [];
  let count = 0;
  let block;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (!node.data.trim() || !el || el.closest('script,style,svg,math,canvas,textarea,select,template,[data-pptx-image]') || !visible(el)) continue;
    count += node.length;
    if (count > 24000) throw Error('可见文字超过 24000 字，请拆页。');
    const css = getComputedStyle(el);
    const size = parseFloat(css.fontSize);
    const { color, alpha } = ink(css.webkitTextFillColor || css.color);
    if (!alpha || size < 1) continue;
    let opacity = alpha, owner, complex = false;
    const clips = [];
    for (let ancestor = el; ancestor; ancestor = ancestor.parentElement) {
      const c = getComputedStyle(ancestor);
      opacity *= Number(c.opacity);
      if (!owner && c.display !== 'inline' && c.display !== 'contents') owner = ancestor;
      if (c.transform !== 'none') {
        const m = new DOMMatrix(c.transform);
        if (!m.is2D || m.a !== 1 || m.b || m.c || m.d !== 1) complex = true;
      }
      if (c.overflow !== 'visible') clips.push(ancestor.getBoundingClientRect());
      if (c.rotate !== 'none' || c.scale !== 'none' || c.clipPath !== 'none' || c.backgroundClip === 'text'
        || c.writingMode !== 'horizontal-tb' || c.filter !== 'none') complex = true;
    }
    if (opacity <= 0.01) continue;
    if (complex || size > 300 || css.direction === 'rtl' || css.textTransform !== 'none') {
      warnings.add('特殊排版文字保留为图片。');
      continue;
    }
    const effect = effects.findIndex(e => e.el.contains(el));
    for (const range of linesOf(node)) {
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (covered(el, r)) {
        warnings.add('受遮挡的文字保留在背景中。');
        continue;
      }
      if (!onSlide(r) || clips.some(c => r.left < c.left - 3 || r.right > c.right + 3 || r.top < c.top - 5 || r.bottom > c.bottom + 5)) {
        warnings.add('裁切或超出页面的文字保留为图片。');
        continue;
      }
      const text = /^pre|break-spaces/.test(css.whiteSpace) ? range.toString() : range.toString().replace(/[ \t\r\n]+/g, ' ');
      if (!text.trim()) continue;
      const run = { text, face: fontFace(css), color, size, bold: Number(css.fontWeight) >= 600,
        italic: css.fontStyle === 'italic', spacing: parseFloat(css.letterSpacing) || 0,
        transparency: Math.round(100 * (1 - opacity)), underline: css.textDecorationLine.includes('underline') };
      const prev = lines.at(-1);
      const gap = prev ? r.x - prev.x - prev.w : 0;
      if (prev && block === owner && prev.effect === effect && Math.abs(prev.y + prev.h / 2 - r.y - r.height / 2) <= 2
        && gap >= -1 && gap <= size * 0.36) {
        if (gap > size * 0.15 && !/^\s/.test(text) && !/\s$/.test(prev.runs.at(-1).text)) run.text = ' ' + text;
        prev.w = r.right - prev.x;
        prev.h = Math.max(prev.h, r.height);
        prev.y = Math.min(prev.y, r.y);
        prev.runs.push(run);
      } else {
        lines.push({ ...rect(r), runs: [run], effect, title: Boolean(el.closest('h1,h2,[role=heading]')) });
      }
      if (lines.length > 600) throw Error('单页文字行超过 600，请拆页。');
      block = owner;
      if (effect >= 0) effects[effect].found = true;
      highlight.add(range);
    }
  }
  if (effects.some(e => !e.found)) throw Error('动画对象需要有可见、可编辑的文字。');
  if (!lines.length) warnings.add('画面中未提取到可编辑文字。');
  const style = document.createElement('style');
  style.textContent = '::highlight(dsh-pptx){color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}';
  document.head.append(style);
  CSS.highlights.set('dsh-pptx', highlight);
  return { lines, buttons, effects: effects.map(({ trigger, intervalMs }) => ({ trigger, intervalMs })), warnings: [...warnings] };
}
