import { createHash } from 'node:crypto';
import { isRecord, newId, requireThat, textField, validId } from './store.js';
import { xml } from './svg.js';
import { createPageNonce, renderSlideDocument, validatePresentation } from './html-slide.js';
import { validatePlan } from './pptx/plan.js';

export const LAYOUTS = ['title', 'bullets', 'two-col', 'quote', 'image-text', 'section', 'html'];
export const THEMES = {
  default: { background: '#f7faff', ink: '#172a46', accent: '#1d5aa6', muted: '#49617d', warn: '#9e2835', paper: '#e7eef8' },
  paper: { background: '#fffaf0', ink: '#342b23', accent: '#895017', muted: '#65584b', warn: '#a82e3a', paper: '#f5e8d1' },
  board: { background: '#142924', ink: '#f3fbf4', accent: '#9fe4bf', muted: '#c2d5c8', warn: '#ffb8a7', paper: '#203d34' },
};

function number(value, low, high, label) {
  requireThat(Number.isFinite(value) && value >= low && value <= high, 'BAD_SLIDE', label + '超出范围。');
  return Math.round(value);
}

function choice(value, options, label) {
  requireThat(options.includes(value), 'BAD_SLIDE', label + '无效。');
  return value;
}

function color(value, palette) {
  requireThat(typeof value === 'string' && (palette.includes(value) || /^#[a-fA-F0-9]{6}$/.test(value)), 'BAD_SLIDE', '页面配色无效。');
  return value;
}

export function createDeck(title, theme = 'default', aspect = '16:9') {
  return {
    version: 1,
    deckId: newId('deck'),
    title: textField(title, 120, '课件标题', true),
    theme: choice(theme, Object.keys(THEMES), '主题'),
    aspect: choice(aspect, ['16:9'], '宽高比'),
    slides: [],
    updatedAt: new Date().toISOString(),
    revision: 1,
  };
}

export function validateSlide(value, { approvedAssets, sketchIds, existing, defaultTitle = '' }) {
  requireThat(isRecord(value), 'BAD_SLIDE', '请提供页面内容。');
  const {
    layout,
    title = existing?.title ?? defaultTitle,
    subtitle = existing?.subtitle ?? '',
    bullets = existing?.bullets ?? [],
    notes = existing?.notes ?? '',
    sourceSketch = existing?.sourceSketch ?? '',
  } = value;
  requireThat(Array.isArray(bullets) && bullets.length <= 8, 'BAD_SLIDE', '一页最多写 8 条要点。');
  const normalized = {
    id: existing?.id ?? (value.id === undefined ? newId('slide') : validId(value.id)),
    revision: (existing?.revision ?? 0) + 1,
    layout: choice(layout, LAYOUTS, '页面版式'),
    title: textField(title, 100, '页面标题'),
    subtitle: textField(subtitle, 420, '副标题'),
    bullets: bullets.map(value => textField(value, 200, '要点', true)),
    notes: textField(notes, 1800, '讲课备注'),
    sourceSketch: textField(sourceSketch, 100, '引用草图'),
  };
  requireThat(!normalized.sourceSketch || sketchIds.has(normalized.sourceSketch), 'SKETCH_NOT_FOUND', '找不到该会话中的草图。');
  if (layout === 'html') {
    requireThat(value.elements === undefined && !value.assetId, 'BAD_SLIDE', '代码页通过 HTML 引用素材和布局。');
    const slide = { ...normalized, presentation: validatePresentation(value.presentation, approvedAssets) };
    if (value.pptx !== undefined) slide.pptx = validatePlan(value.pptx);
    return slide;
  }
  requireThat(value.pptx === undefined, 'BAD_SLIDE', '互动说明只用于 HTML 版式。');
  requireThat(value.presentation === undefined, 'BAD_SLIDE', '请使用 html 版式保存页面代码。');
  if (value.elements !== undefined) {
    requireThat(Array.isArray(value.elements) && value.elements.length > 0 && value.elements.length <= 36, 'BAD_SLIDE', '自由布局需要 1 至 36 个元素。');
    normalized.elements = value.elements.map(element => validateElement(element, approvedAssets));
  }
  if (value.assetId) {
    requireThat(approvedAssets.has(value.assetId), 'ASSET_NOT_APPROVED', '页面只能使用已通过的会话素材。');
    normalized.assetId = value.assetId;
  }
  return normalized;
}

function validateElement(value, approvedAssets) {
  requireThat(isRecord(value), 'BAD_SLIDE', '页面元素格式不正确。');
  const { x, y, w, h } = value;
  const frame = {
    x: number(x, 0, 1279, '横坐标'), y: number(y, 0, 719, '纵坐标'),
    w: number(w, 1, 1280, '宽度'), h: number(h, 1, 720, '高度'),
  };
  requireThat(frame.x + frame.w <= 1280 && frame.y + frame.h <= 720, 'BAD_SLIDE', '元素超出页面范围。');
  switch (value.kind) {
    case 'text':
      return {
        ...frame, kind: 'text', text: textField(value.text, 700, '文本内容', true),
        size: number(value.size ?? 38, 16, 112, '字号'),
        align: choice(value.align ?? 'start', ['start', 'middle', 'end'], '对齐方式'),
        bold: value.bold === true,
        color: color(value.color ?? 'ink', ['ink', 'accent', 'muted', 'warn']),
      };
    case 'shape':
      return {
        ...frame, kind: 'shape', shape: choice(value.shape, ['rect', 'ellipse', 'line', 'arrow'], '图形类型'),
        color: color(value.color ?? 'accent', ['ink', 'accent', 'muted', 'warn', 'none']),
        fill: color(value.fill ?? 'none', ['accent', 'paper', 'none']),
      };
    case 'asset':
      requireThat(approvedAssets.has(value.assetId), 'ASSET_NOT_APPROVED', '页面只能使用已通过的会话素材。');
      return { ...frame, kind: 'asset', assetId: value.assetId };
    default:
      requireThat(false, 'BAD_SLIDE', '请使用文本、图形或已审核素材。');
  }
}

function unit(character) {
  return /[\u0020-\u007e]/.test(character) ? (character === ' ' ? 0.33 : 0.62) : 1;
}

function wrap(text, width, fontSize) {
  const lines = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    let units = 0;
    for (const character of paragraph) {
      const weight = unit(character);
      if ((units + weight) * fontSize > width && line) {
        lines.push(line.trimEnd());
        line = '';
        units = 0;
      }
      if (line || character !== ' ') {
        line += character;
        units += weight;
      }
    }
    lines.push(line);
  }
  return lines;
}

function textBox(value, box, palette, collect) {
  let size = box.size;
  let lines = wrap(value, box.w, size);
  while (size > 16 && lines.length * size * 1.27 > box.h) {
    size = Math.max(16, size - 2);
    lines = wrap(value, box.w, size);
  }
  const color = palette[box.color] ?? box.color;
  const anchor = box.align ?? 'start';
  const x = box.x + (anchor === 'middle' ? box.w / 2 : anchor === 'end' ? box.w : 0);
  if (collect) {
    collect({ ...box, size, lines, color, align: anchor });
    return '';
  }
  return `<svg x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" overflow="hidden"><text x="${x - box.x}" y="${size}" fill="${color}" font-size="${size}" font-weight="${box.bold ? '700' : '400'}" text-anchor="${anchor}">${lines.map((line, index) => `<tspan x="${x - box.x}" dy="${index === 0 ? 0 : size * 1.27}">${xml(line)}</tspan>`).join('')}</text></svg>`;
}

function inlineAsset(svg, frame, prefix) {
  // Every use gets independent SVG IDs, including gradient and clip references.
  const content = svg.replace(/\bid="([A-Za-z_][\w-]*)"/g, (_match, id) => 'id="' + prefix + id + '"')
    .replace(/url\(\s*#([A-Za-z_][\w-]*)\s*\)/g, (_match, id) => 'url(#' + prefix + id + ')');
  const start = content.indexOf('>');
  const attributes = content.slice(4, start).replace(/ (?:x|y|width|height|xmlns)="[^"]*"/g, '');
  return `<svg x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}"${attributes}>${content.slice(start + 1)}`;
}

function renderShape(box, palette) {
  const { x, y, w, h } = box;
  const stroke = palette[box.color] ?? box.color;
  const fill = palette[box.fill] ?? box.fill;
  const attributes = `fill="${fill}" stroke="${stroke}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  switch (box.shape) {
    case 'rect': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" ${attributes}/>`;
    case 'ellipse': return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${attributes}/>`;
    case 'line': return `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y + h}" ${attributes}/>`;
    case 'arrow': {
      const angle = Math.atan2(h, w);
      const tips = [-0.55, 0.55].map(delta => [(x + w - 19 * Math.cos(angle + delta)).toFixed(2), (y + h - 19 * Math.sin(angle + delta)).toFixed(2)].join(','));
      return `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y + h}" ${attributes}/><polyline points="${tips[0]} ${x + w},${y + h} ${tips[1]}" ${attributes}/>`;
    }
  }
}

function template(slide, palette, asset, collect) {
  const text = (value, x, y, w, h, size, color = 'ink', bold = false) =>
    value ? textBox(value, { x, y, w, h, size, color, bold }, palette, collect) : '';
  if (slide.layout === 'title' || slide.layout === 'section') {
    return `<rect x="74" y="168" width="86" height="8" rx="4" fill="${palette.accent}"/>`
      + text(slide.title, 72, 207, 1136, 202, 77, 'ink', true)
      + text([slide.subtitle, ...slide.bullets].filter(Boolean).join('\n'), 75, 427, 1130, 220, 37, 'muted');
  }
  if (slide.layout === 'quote') {
    return text(slide.title, 70, 54, 1140, 95, 46, 'ink', true)
      + `<rect x="70" y="179" width="1140" height="420" rx="22" fill="${palette.paper}"/><rect x="70" y="179" width="11" height="420" rx="5" fill="${palette.accent}"/>`
      + text([slide.subtitle, ...slide.bullets].filter(Boolean).join('\n'), 110, 218, 1060, 343, 58, 'ink', true);
  }

  const image = slide.layout === 'image-text' && slide.assetId;
  const columns = slide.layout === 'two-col';
  const heading = text(slide.title, 70, 51, 1140, 110, 58, 'ink', true)
    + text(slide.subtitle, 72, 163, 1136, 100, 31, 'muted');
  const startY = slide.subtitle ? 273 : 189;
  const block = (bullets, x, width) => {
    if (bullets.length === 0) return '';
    const row = Math.min(98, (647 - startY) / bullets.length);
    return bullets.map((bullet, i) => {
      const y = startY + i * row;
      return `<circle cx="${x + 7}" cy="${y + Math.min(19, row / 2)}" r="5" fill="${palette.accent}"/>`
        + text(bullet, x + 31, y, width - 35, row - 6, columns || image ? 35 : 43);
    }).join('');
  };
  if (columns) {
    const cut = Math.ceil(slide.bullets.length / 2);
    return heading + block(slide.bullets.slice(0, cut), 73, 540)
      + block(slide.bullets.slice(cut), 660, 540);
  }
  if (image) {
    return heading + block(slide.bullets, 73, 550)
      + asset(slide.assetId, { x: 664, y: startY - 10, w: 545, h: 657 - startY });
  }
  return heading + block(slide.bullets, 73, 1138);
}

/** The deck HTML and the review canvas share exactly this page renderer. */
export function renderSlideSvg(deck, slide, assetSvg, standalone = true, collectText) {
  const palette = THEMES[deck.theme] ?? THEMES.default;
  let count = 0;
  const asset = (id, frame) => inlineAsset(assetSvg(id), frame, 'a-' + slide.id + '-' + (++count) + '-');
  const content = slide.elements === undefined ? template(slide, palette, asset, collectText) : slide.elements.map(element => {
    if (element.kind === 'text') return textBox(element.text, element, palette, collectText);
    if (element.kind === 'shape') return renderShape(element, palette);
    return asset(element.assetId, element);
  }).join('');
  const namespace = standalone ? ' xmlns="http://www.w3.org/2000/svg"' : '';
  return `<svg${namespace} width="1280" height="720" viewBox="0 0 1280 720" role="img" aria-label="${xml(slide.title || deck.title)}" font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, system-ui, sans-serif"><rect width="1280" height="720" fill="${palette.background}"/>${content}</svg>`;
}

const PLAY = String.raw`
const pages = [...document.querySelectorAll('.slide')];
const earlier = document.querySelector('#prev');
const later = document.querySelector('#next');
const counter = document.querySelector('#counter');
const notes = document.querySelector('#notes');
const printButton = document.querySelector('#print');
let page = 0;
let showNotes = false;
let visible = null;
let frame = null;
let frameUrl = null;
let frameReady = null;
const resizeFrame = new ResizeObserver(() => {
  if (frame && visible) frame.style.transform = 'scale(' + visible.clientWidth / 1280 + ')';
});
function createFrame(node) {
  const content = node.querySelector('[data-page]');
  if (!content) return null;
  const bytes = Uint8Array.from(atob(content.content.textContent), character => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'text/html;charset=utf-8' }));
  const item = document.createElement('iframe');
  item.setAttribute('sandbox', 'allow-scripts');
  item.title = node.getAttribute('aria-label');
  item.width = 1280;
  item.height = 720;
  item.className = 'slide-frame';
  const ready = new Promise(resolve => {
    const timeout = setTimeout(resolve, 3000);
    item.addEventListener('load', () => {
      clearTimeout(timeout);
      resolve();
    }, { once: true });
  });
  item.src = url;
  node.prepend(item);
  return { item, url, ready };
}
function mountVisible(node) {
  if (visible === node) return;
  if (frame) {
    resizeFrame.disconnect();
    frame.remove();
    URL.revokeObjectURL(frameUrl);
    frame = null;
    frameReady = null;
  }
  visible = node;
  const created = createFrame(node);
  if (!created) return;
  frame = created.item;
  frameUrl = created.url;
  frameReady = created.ready;
  frame.style.transform = 'scale(' + node.clientWidth / 1280 + ')';
  resizeFrame.observe(node);
}
// Printing shows every page, so code pages other than the visible one need their own frames.
const printFrames = [];
let printReady = null;
function mountForPrint() {
  if (printReady) return printReady;
  const pending = pages.filter(node => node !== visible).map(node => {
    const created = createFrame(node);
    if (!created) return null;
    printFrames.push(created);
    return created.ready;
  });
  printReady = Promise.all([frameReady, ...pending]);
  return printReady;
}
function unmountPrint() {
  for (const { item, url } of printFrames.splice(0)) {
    item.remove();
    URL.revokeObjectURL(url);
  }
  printReady = null;
}
async function printDeck() {
  if (printReady || !pages.length) return;
  const ready = mountForPrint();
  await ready;
  if (printReady === ready) window.print();
}
printButton.addEventListener('click', printDeck);
document.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey
    || event.key.toLowerCase() !== 'p' || !pages.length) return;
  event.preventDefault();
  void printDeck();
});
window.addEventListener('beforeprint', mountForPrint);
window.addEventListener('afterprint', unmountPrint);
function show(index) {
  if (pages.length === 0 || printReady) return;
  page = Math.max(0, Math.min(pages.length - 1, index));
  pages.forEach((node, i) => { node.hidden = i !== page; });
  mountVisible(pages[page]);
  earlier.disabled = page === 0;
  later.disabled = page === pages.length - 1;
  counter.textContent = (page + 1) + ' / ' + pages.length;
  notes.textContent = pages[page].querySelector('[data-notes]').content.textContent;
  notes.hidden = !showNotes || notes.textContent.length === 0;
}
earlier.addEventListener('click', () => show(page - 1));
later.addEventListener('click', () => show(page + 1));
document.querySelector('#notes-toggle').addEventListener('click', () => { showNotes = !showNotes; show(page); });
function useKey(key) {
  const moves = { ArrowLeft: page - 1, PageUp: page - 1, ArrowRight: page + 1, PageDown: page + 1, ' ': page + 1, Home: 0, End: pages.length - 1 };
  if (Object.hasOwn(moves, key)) { show(moves[key]); return true; }
  if (key.toLowerCase() === 'n') { showNotes = !showNotes; show(page); return true; }
  return false;
}
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches('button, textarea, input')) return;
  if (useKey(event.key)) event.preventDefault();
});
window.addEventListener('message', event => {
  if (event.source === frame?.contentWindow && event.origin === 'null'
    && event.data?.type === 'dsh-ppt-slide-key' && typeof event.data.key === 'string') {
    if (event.data.key === 'print' && navigator.userActivation?.isActive) void printDeck();
    else useKey(event.data.key);
  }
});
show(page);
`;

// Fit the original 1280×720 frame inside the printable area without reflowing its contents.
const PRINT_WIDTH_MM = 250;
const PRINT_STYLE = `@page{size:A4 landscape;margin:10mm}
@media print {
  html,body{min-height:0;margin:0;padding:0;background:white;display:block}
  .viewer{width:auto;margin:0}
  .slide,.slide[hidden]{display:block!important;width:${PRINT_WIDTH_MM}mm;height:${PRINT_WIDTH_MM * 9 / 16}mm;margin:0 auto;border-radius:0;break-inside:avoid;print-color-adjust:exact}
  .slide + .slide{break-before:page}
  .slide-frame{transform:scale(${PRINT_WIDTH_MM * 96 / 25.4 / 1280})!important}
  header,nav,#notes{display:none!important}
}`;

// Upgrade only the generated stylesheet in a download. Preserve the approved file and its scripts.
const LEGACY_PRINT_STYLE = '@media print{@page{size:1280px 720px;margin:0}body{display:block;background:white;padding:0}.viewer{width:1280px}.slide,.slide[hidden]{display:block!important;break-after:page;border-radius:0}.slide-frame{transform:none!important}header,nav,#notes{display:none!important}}';

export function updatePrintLayout(html) {
  const index = html.indexOf(LEGACY_PRINT_STYLE);
  if (index < 0 || index > html.indexOf('</style>')) return html;
  return html.slice(0, index) + PRINT_STYLE + html.slice(index + LEGACY_PRINT_STYLE.length);
}

export function renderDeckHtml(deck, assetSvg, status = 'draft') {
  const title = xml(deck.title);
  const scriptHash = createHash('sha256').update(PLAY).digest('base64');
  const nonce = deck.slides.some(slide => slide.presentation) ? createPageNonce() : null;
  const sandboxPolicy = nonce ? ` 'nonce-${nonce}'; frame-src blob:; font-src data:` : '';
  const sections = deck.slides.map(slide => {
    const content = slide.presentation
      ? `<template data-page>${Buffer.from(renderSlideDocument(slide.presentation, assetSvg, { nonce })).toString('base64')}</template>`
      : renderSlideSvg(deck, slide, assetSvg, false);
    return `<section class="slide" aria-label="${xml(slide.title)}">${content}<template data-notes>${xml(slide.notes)}</template></section>`;
  });
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${scriptHash}'${sandboxPolicy}; img-src data:; base-uri 'none'; form-action 'none'">
<title>${title}</title>
<style>
.slide{position:relative}.slide-frame{position:absolute;inset:0;width:1280px;height:720px;border:0;transform-origin:top left}
*{box-sizing:border-box}body{font:15px system-ui, sans-serif;background:#111827;color:#edf2fb;margin:0;min-height:100vh;display:grid;place-items:center;padding:18px}.viewer{width:min(100%,calc((100vh - 102px)*16/9));margin:auto}.slide{background:#f7faff;border-radius:12px;overflow:hidden;aspect-ratio:16/9}.slide>svg{display:block;width:100%;height:100%}nav{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:14px;margin-top:14px}button{font:inherit;padding:7px 12px;border:1px solid #6e7e94;border-radius:7px;background:#23324a;color:inherit;cursor:pointer}button:disabled{opacity:.48;cursor:default}button:focus-visible{outline:2px solid #9cd2ff}#counter{min-width:60px;text-align:center}#notes{white-space:pre-wrap;padding:12px 16px;background:#23324a;border-radius:8px}header{margin:0 0 12px;font-size:14px}.empty{font-size:20px;text-align:center;padding:20px}[hidden]{display:none!important}
${PRINT_STYLE}
</style>
</head>
<body>
<main class="viewer" aria-label="课件放映">
<header>${title}${status === 'draft' ? ' · 审阅稿' : ''}</header>
${sections.join('\n') || '<p class="empty">课件暂无页面</p>'}
<p id="notes" hidden></p>
<nav aria-label="放映控制"><button id="prev" type="button">上一页</button><span id="counter" aria-live="polite">0 / ${sections.length}</span><button id="next" type="button">下一页</button><button id="notes-toggle" type="button">讲课备注</button><button id="print" type="button"${sections.length ? '' : ' disabled'}>打印</button></nav>
</main>
<script>${PLAY}</script>
</body>
</html>
`;
}
