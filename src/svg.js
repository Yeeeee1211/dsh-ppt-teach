import { requireThat, textField } from './store.js';

// XML 1.0 forbids these, so one pasted control character would make the whole SVG unreadable.
const INVALID_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

export function xml(value) {
  return String(value).replace(INVALID_XML, '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[character]);
}

const ELEMENTS = new Set([
  'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'title', 'desc', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'marker',
]);
const TEXT_ELEMENTS = new Set(['text', 'tspan', 'title', 'desc']);
const COLORS = new Set(['fill', 'stroke', 'stop-color', 'color']);
const LOCAL_LINKS = new Set(['clip-path', 'marker-start', 'marker-mid', 'marker-end']);
const GEOMETRY = new Set([
  'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'fr',
  'dx', 'dy', 'width', 'height', 'opacity', 'fill-opacity', 'stroke-opacity', 'stop-opacity',
  'stroke-width', 'stroke-miterlimit', 'stroke-dashoffset', 'font-size', 'offset',
  'letter-spacing', 'refX', 'refY', 'markerWidth', 'markerHeight',
]);
const ENUMS = {
  'fill-rule': /^(nonzero|evenodd)$/,
  'clip-rule': /^(nonzero|evenodd)$/,
  'stroke-linecap': /^(butt|round|square)$/,
  'stroke-linejoin': /^(miter|round|bevel)$/,
  'text-anchor': /^(start|middle|end)$/,
  'dominant-baseline': /^(auto|middle|central|alphabetic|hanging|text-before-edge|text-after-edge)$/,
  'font-weight': /^(normal|bold|[1-9]00)$/,
  'font-style': /^(normal|italic|oblique)$/,
  'gradientUnits': /^(objectBoundingBox|userSpaceOnUse)$/,
  'clipPathUnits': /^(objectBoundingBox|userSpaceOnUse)$/,
  'spreadMethod': /^(pad|reflect|repeat)$/,
  'markerUnits': /^(strokeWidth|userSpaceOnUse)$/,
  'vector-effect': /^non-scaling-stroke$/,
  'preserveAspectRatio': /^(none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?: (?:meet|slice))?)$/,
};

const ENTITY = /&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos);/g;
const NUMBER = '[-+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][-+]?\\d{1,2})?';
const SINGLE = new RegExp('^' + NUMBER + '(?:%|px)?$');
const NUMBERS = new RegExp(NUMBER, 'g');
const LOCAL = /^url\(\s*#[a-zA-Z_][\w-]{0,63}\s*\)$/;

function decode(value) {
  requireThat(!value.replace(ENTITY, '').includes('&'), 'BAD_SVG', 'SVG 包含不支持的实体。');
  return value.replace(ENTITY, (_match, entity) => {
    if (entity[0] !== '#') return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity];
    const code = entity.startsWith('#x') ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    requireThat(code >= 32 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff), 'BAD_SVG', 'SVG 包含无效字符。');
    return String.fromCodePoint(code);
  });
}

function numberSequence(value, count) {
  const tokens = value.match(NUMBERS) ?? [];
  return tokens.length > 0 && (count === undefined || tokens.length === count)
    && value.replace(NUMBERS, '').replace(/[\s,]/g, '') === ''
    && tokens.every(token => Math.abs(Number(token)) <= 1e6);
}

function validAttribute(name, value, root) {
  if (name === 'xmlns') return root && value === 'http://www.w3.org/2000/svg';
  if (name === 'id') return /^[a-zA-Z_][\w-]{0,63}$/.test(value);
  if (COLORS.has(name)) {
    return /^(?:#[\da-fA-F]{3,8}|[a-zA-Z]{1,28}|rgba?\([\d\s,%.]+\))$/.test(value) || LOCAL.test(value);
  }
  if (LOCAL_LINKS.has(name)) return value === 'none' || LOCAL.test(value);
  if (GEOMETRY.has(name)) return SINGLE.test(value) && Math.abs(parseFloat(value)) <= 1e6;
  if (name === 'viewBox') {
    const dimensions = (value.match(NUMBERS) ?? []).map(Number);
    return numberSequence(value, 4) && dimensions[2] > 0 && dimensions[3] > 0;
  }
  if (name === 'points' || name === 'stroke-dasharray') return value === 'none' || numberSequence(value);
  if (name === 'd') {
    return /[Mm]/.test(value) && /^[\d,\s.+eE\-MmZzLlHhVvCcSsQqTtAa]+$/.test(value)
      && (value.match(NUMBERS) ?? []).every(number => Math.abs(Number(number)) <= 1e6);
  }
  if (name === 'transform' || name === 'gradientTransform') {
    const transforms = value.match(/(?:matrix|translate|scale|rotate|skewX|skewY)\([\d\s,.+eE-]+\)/g) ?? [];
    return transforms.length > 0
      && value.replace(/(?:matrix|translate|scale|rotate|skewX|skewY)\([\d\s,.+eE-]+\)/g, '').trim() === ''
      && transforms.every(item => numberSequence(item.slice(item.indexOf('(') + 1, -1)));
  }
  if (name === 'font-family') return /^[\p{L}\d ,_"'-]{1,100}$/u.test(value);
  if (name === 'orient') return /^(auto|auto-start-reverse)$/.test(value) || SINGLE.test(value);
  return Object.hasOwn(ENUMS, name) && ENUMS[name].test(value);
}

/** Compile a local drawing from a deliberately small SVG vocabulary. */
export function sanitizeSvg(input, maxBytes) {
  requireThat(typeof input === 'string' && Buffer.byteLength(input) <= maxBytes, 'BAD_SVG', 'SVG 文件超过大小上限。');
  const source = input.trim().replace(/^<\?xml\s+version=(?:"1\.[01]"|'1\.[01]')(?:\s+encoding=(?:"UTF-8"|'UTF-8'))?\s*\?>/i, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const tokens = source.match(/<[^<>]*>|[^<>]+/g) ?? [];
  requireThat(tokens.join('') === source && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(source), 'BAD_SVG', 'SVG 文件格式不正确。');
  const stack = [];
  const output = [];
  let nodes = 0;
  let foundRoot = false;
  for (const token of tokens) {
    if (!token.startsWith('<')) {
      if (TEXT_ELEMENTS.has(stack.at(-1))) output.push(xml(decode(token)));
      else requireThat(token.trim() === '', 'BAD_SVG', '请把图中文字放在 text 元素里。');
      continue;
    }
    const close = /^<\/([A-Za-z]+)\s*>$/.exec(token);
    if (close) {
      requireThat(stack.pop() === close[1], 'BAD_SVG', 'SVG 元素未正确闭合。');
      output.push('</' + close[1] + '>');
      continue;
    }
    const open = /^<([A-Za-z]+)([\s\S]*?)(\/?)>$/.exec(token);
    requireThat(open && ELEMENTS.has(open[1]), 'BAD_SVG', 'SVG 含有不支持的元素。请用基本图形、路径和文字。');
    requireThat(++nodes <= 340 && stack.length < 20, 'BAD_SVG', 'SVG 的图形或嵌套层数过多。');
    const [, tag, , end] = open;
    const root = stack.length === 0;
    requireThat(!root || (!foundRoot && tag === 'svg' && end === ''), 'BAD_SVG', '请提供一张包含 svg 根元素的图。');
    const attrs = new Map();
    let remaining = open[2];
    while (remaining.trim()) {
      const attr = /^\s+([A-Za-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(remaining);
      requireThat(attr !== null && !attrs.has(attr[1]), 'BAD_SVG', 'SVG 属性写法不正确。');
      const value = decode(attr[2] ?? attr[3]).trim();
      requireThat(validAttribute(attr[1], value, root), 'BAD_SVG', 'SVG 不支持属性 ' + attr[1] + ' 的这个值。');
      attrs.set(attr[1], value);
      remaining = remaining.slice(attr[0].length);
    }
    if (root) {
      foundRoot = true;
      requireThat(attrs.has('viewBox'), 'BAD_SVG', 'SVG 需要填写 viewBox。');
      attrs.set('xmlns', 'http://www.w3.org/2000/svg');
    }
    output.push('<' + tag + Array.from(attrs, ([key, value]) => ' ' + key + '="' + xml(value) + '"').join('') + (end ? '/>' : '>'));
    if (!end) stack.push(tag);
  }
  const result = output.join('');
  requireThat(foundRoot && stack.length === 0 && Buffer.byteLength(result) <= maxBytes, 'BAD_SVG', 'SVG 文件不完整或超过大小上限。');
  return result;
}

export function validateAssetName(name) {
  return textField(name, 64, '素材名称', true);
}
