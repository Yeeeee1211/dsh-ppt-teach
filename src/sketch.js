import { isRecord, requireThat, textField, validId } from './store.js';
import { xml } from './svg.js';

export const BOARD_WIDTH = 1280;
export const BOARD_HEIGHT = 720;
export const SKETCH_COLORS = { ink: '#183253', accent: '#155eb3', muted: '#546888', warn: '#b32631' };

function boundedNumber(value, max, name) {
  requireThat(Number.isFinite(value) && value >= 0 && value <= max, 'BAD_SKETCH', name + '超出画板范围。');
  return Math.round(value);
}

function location(value) {
  return { x: boundedNumber(value.x, BOARD_WIDTH, '横坐标'), y: boundedNumber(value.y, BOARD_HEIGHT, '纵坐标') };
}

function box(stroke) {
  return {
    ...location(stroke),
    w: boundedNumber(stroke.w, BOARD_WIDTH, '宽度'),
    h: boundedNumber(stroke.h, BOARD_HEIGHT, '高度'),
  };
}

export function validateSketch(value, { maxStrokes, maxSketchBytes }, approvedAssets) {
  requireThat(isRecord(value) && value.version === 1 && Array.isArray(value.strokes), 'BAD_SKETCH', '草图格式不正确。');
  requireThat(value.strokes.length <= maxStrokes, 'SKETCH_LIMIT', '笔画超限 ' + value.strokes.length + '/' + maxStrokes + '。');
  requireThat(Buffer.byteLength(JSON.stringify(value)) <= maxSketchBytes, 'SKETCH_LIMIT', '草图超过 ' + maxSketchBytes + ' 字节。');
  const seen = new Set();
  function identifier(item) {
    const id = validId(item.id);
    requireThat(!seen.has(id), 'BAD_SKETCH', '草图标记编号重复。');
    seen.add(id);
    return id;
  }
  const strokes = value.strokes.map(stroke => {
    requireThat(isRecord(stroke), 'BAD_SKETCH', '有一笔无法读取。');
    const common = { id: identifier(stroke), tool: stroke.tool, color: stroke.color ?? 'ink' };
    requireThat(Object.hasOwn(SKETCH_COLORS, common.color), 'BAD_SKETCH', '画笔颜色不正确。');
    switch (stroke.tool) {
      case 'pen':
        requireThat(Array.isArray(stroke.points) && stroke.points.length >= 1 && stroke.points.length <= 512, 'BAD_SKETCH', '笔画包含无效的坐标。');
        return { ...common, points: stroke.points.map(point => {
          requireThat(Array.isArray(point) && point.length === 2, 'BAD_SKETCH', '笔画包含无效的坐标。');
          return [boundedNumber(point[0], BOARD_WIDTH, '横坐标'), boundedNumber(point[1], BOARD_HEIGHT, '纵坐标')];
        }) };
      case 'rect':
      case 'ellipse':
        return { ...common, ...box(stroke) };
      case 'asset':
        requireThat(approvedAssets.has(stroke.assetId), 'ASSET_NOT_APPROVED', '画板只能插入当前会话中已通过的素材。');
        return { ...common, ...box(stroke), assetId: validId(stroke.assetId) };
      case 'line':
      case 'arrow':
        return { ...common, ...location(stroke), x2: boundedNumber(stroke.x2, BOARD_WIDTH, '横坐标'), y2: boundedNumber(stroke.y2, BOARD_HEIGHT, '纵坐标') };
      case 'text':
        return { ...common, ...location(stroke), text: textField(stroke.text, 160, '画板文字', true), size: 28 };
      default:
        requireThat(false, 'BAD_SKETCH', '画板包含未知的绘图工具。');
    }
  });
  const regions = value.regions ?? [];
  requireThat(Array.isArray(regions) && regions.length <= 20, 'BAD_SKETCH', '单页局部备注最多 20 条。');
  return {
    version: 1,
    canvas: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
    strokes,
    regions: regions.map(region => {
      requireThat(isRecord(region), 'BAD_SKETCH', '局部备注无法读取。');
      return { id: identifier(region), ...location(region), note: textField(region.note, 500, '局部备注', true) };
    }),
    note: textField(value.note ?? '', 2000, '画板备注'),
  };
}

/** Local vector copy, saved alongside the raster the model receives. */
export function sketchSvg(sketch, assetSvg) {
  const elements = sketch.strokes.map(stroke => {
    const color = SKETCH_COLORS[stroke.color];
    const { x, y, w, h, x2, y2 } = stroke;
    const strokeAttrs = ' fill="none" stroke="' + color + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';
    switch (stroke.tool) {
      case 'pen':
        if (stroke.points.length === 1) return `<circle cx="${stroke.points[0][0]}" cy="${stroke.points[0][1]}" r="2" fill="${color}"/>`;
        return `<polyline points="${stroke.points.map(point => point.join(',')).join(' ')}"${strokeAttrs}/>`;
      case 'rect': return `<rect x="${x}" y="${y}" width="${w}" height="${h}"${strokeAttrs}/>`;
      case 'ellipse': return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"${strokeAttrs}/>`;
      case 'line':
      case 'arrow': {
        const line = `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}"${strokeAttrs}/>`;
        if (stroke.tool === 'line') return line;
        const angle = Math.atan2(y2 - y, x2 - x);
        const tips = [-0.52, 0.52].map(delta => [
          Math.round(x2 - 18 * Math.cos(angle + delta)), Math.round(y2 - 18 * Math.sin(angle + delta)),
        ].join(','));
        return line + `<polyline points="${tips[0]} ${x2},${y2} ${tips[1]}"${strokeAttrs}/>`;
      }
      case 'text':
        return `<text x="${x}" y="${y}" fill="${color}" font-size="28" font-family="sans-serif">${xml(stroke.text)}</text>`;
      case 'asset':
        return `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/svg+xml;base64,${Buffer.from(assetSvg(stroke.assetId), 'utf8').toString('base64')}"/>`;
    }
  });
  for (const [i, region] of sketch.regions.entries()) {
    elements.push(`<circle cx="${region.x}" cy="${region.y}" r="15" fill="#b32631"/><text x="${region.x}" y="${region.y + 5}" fill="#fff" font-size="14" font-family="sans-serif" text-anchor="middle">${i + 1}</text>`);
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">' + elements.join('') + '</svg>';
}

export function sketchSummary(sketch) {
  const categories = { pen: '笔迹', rect: '矩形', ellipse: '椭圆', line: '直线', arrow: '箭头', text: '文字', asset: '素材' };
  const counts = new Map();
  for (const stroke of sketch.strokes) counts.set(stroke.tool, (counts.get(stroke.tool) ?? 0) + 1);
  const labels = Array.from(counts, ([tool, count]) => count + ' 个' + categories[tool]);
  if (sketch.regions.length) labels.push(sketch.regions.length + ' 处局部备注');
  return labels.join('、') || '页面备注';
}
