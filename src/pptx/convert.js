import PptxGenJS from 'pptxgenjs';
import { chromium } from 'playwright-core';
import { capturePage, launchBrowser } from './capture.js';
import { finishPackage } from './timing.js';
import { MAX_PRESENTATION_PAGES } from './plan.js';
import { xml } from '../svg.js';

const clean = text => text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '');
const area = ({ x, y, w, h }) => ({ x: x / 96, y: y / 96, w: w / 96, h: h / 96 });

function addLine(slide, line, index) {
  const { x, y, w, h, runs, align } = line;
  const objectName = (line.title ? '标题_' : '正文_') + (index + 1);
  const size = Math.max(...runs.map(run => run.size));
  const data = runs.map(run => ({
    text: clean(run.text),
    options: {
      fontFace: xml(run.face), fontSize: Math.max(1, run.size * 0.75), color: run.color,
      bold: run.bold, italic: run.italic, charSpacing: (run.spacing || 0) * 0.75,
      transparency: run.transparency ?? 0, underline: run.underline ? { style: 'sng' } : false,
    },
  }));
  const pad = align ? 0 : Math.max(0, Math.min(5, x, 1280 - x - w));
  slide.addText(data, {
    ...area({ x: x - pad, y: y + h / 2 - size * 0.70, w: w + 2 * pad, h: size * 1.40 }),
    objectName, fontFace: data[0].options.fontFace, fontSize: size * 0.75, lang: 'zh-CN',
    margin: 0, paraSpaceAfter: 0, paraSpaceBefore: 0, valign: 'middle',
    align: align === 'start' ? 'left' : align === 'end' ? 'right' : 'center',
    wrap: false, isTextBox: true,
  });
  return objectName;
}

function addContent(slide, data) {
  slide.background = { data: 'data:image/png;base64,' + data.image };
  const items = data.effects.map(() => []);
  for (const [i, line] of data.lines.entries()) {
    const name = addLine(slide, line, i);
    if (line.effect >= 0) items[line.effect].push(name);
  }
  const groups = [];
  let ms = 0;
  for (const [i, effect] of data.effects.entries()) {
    const click = effect.trigger === 'click';
    if (!groups.length || click) {
      groups.push({ click, items: [] });
      ms = 0;
    } else ms += effect.intervalMs;
    for (const name of items[i]) groups.at(-1).items.push({ name, ms });
  }
  return groups;
}

function addLinks(slide, data, destinations, next) {
  const links = new Map();
  const action = (rect, to) => {
    const objectName = '跳转_' + (links.size + 1);
    slide.addShape('rect', {
      ...area(rect), objectName, fill: { color: 'FFFFFF', transparency: 100 },
      line: { transparency: 100 }, hyperlink: { slide: to },
    });
    links.set(objectName, to);
  };
  for (const button of data.buttons) action(button, destinations.get(button.to));
  if (slide.hidden) {
    const main = destinations.values().next().value;
    const nav = next ? [['回到本页', main], ['下一页', next]] : [['返回题目', main]];
    const overlaps = (r, b) => r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y;
    const width = nav.length * 108;
    const positions = [20, 662, 72, 610].flatMap(y => [1260 - width, 20].map(x => ({ x, y, w: width, h: 36 })));
    const free = positions.filter(r => !data.buttons.some(b => overlaps(r, b)));
    const place = free.find(r => !data.lines.some(b => overlaps(r, b)));
    if (!place) throw Error('请为分支导航在右上或右下角留出空白。');
    for (const [j, [label, to]] of nav.entries()) {
      const rect = { x: place.x + j * 108, y: place.y, w: 100, h: 36 };
      slide.addText(label, { ...area(rect), fontFace: 'Microsoft YaHei', fontSize: 12, bold: true,
        lang: 'zh-CN', color: 'FFFFFF', align: 'center', valign: 'middle', margin: 0,
        fill: { color: '112839' }, shape: 'roundRect', objectName: '导航_' + j });
      action(rect, to);
    }
  }
  return links;
}

export async function convert({ deck, assets }, progress = () => {}) {
  const files = new Map(assets);
  const ppt = new PptxGenJS();
  ppt.layout = 'LAYOUT_WIDE';
  ppt.author = 'dsh-ppt';
  ppt.title = clean(deck.title);
  ppt.theme = { headFontFace: 'Microsoft YaHei', bodyFontFace: 'Microsoft YaHei', lang: 'zh-CN' };
  let total = 0;
  const pages = deck.slides.map(slide => {
    const states = slide.pptx?.states ?? [{ id: 'main', steps: [] }];
    const destinations = new Map(states.map(state => [state.id, ++total]));
    return { slide, states, destinations, first: destinations.get(states[0].id) };
  });
  if (!total || total > MAX_PRESENTATION_PAGES) throw Error('主讲页和分支合计需在 1 至 100 张之间，请减少互动状态或导出静态版。');
  const manifest = [], warnings = new Set();
  let imageBytes = 0, textBoxes = 0, animations = 0, buttons = 0;
  const browser = await launchBrowser(chromium);
  try {
    for (const [index, { slide, states, destinations }] of pages.entries()) {
      for (const [i, state] of states.entries()) {
        progress({ current: manifest.length + 1, total });
        try {
          const data = await capturePage(browser, deck, slide, state, id => files.get(id));
          imageBytes += data.image.length * 0.75;
          if (imageBytes > 80 * 1024 * 1024) throw Error('图片总量超过 80 MiB，请减少复杂图片或分支。');
          const output = ppt.addSlide();
          output.hidden = i !== 0;
          const groups = addContent(output, data);
          const links = addLinks(output, data, destinations, pages[index + 1]?.first);
          const tip = i ? '互动分支页。请用页面上的返回或下一页按钮导航。'
            : states.length > 1 ? '放映时点击页面按钮进入分支，分支页内的文字需要单独编辑。' : '';
          output.addNotes([clean(slide.notes), tip, ...data.warnings].filter(Boolean).join('\n'));
          manifest.push({ hidden: i !== 0, groups, links });
          textBoxes += data.lines.length;
          buttons += links.size;
          animations += groups.reduce((sum, group) => sum + group.items.length, 0);
          for (const message of data.warnings) warnings.add('第 ' + (index + 1) + ' 页 · ' + message);
        } catch (error) {
          throw Error('第 ' + (index + 1) + ' 页（' + state.id + '）' + error.message, { cause: error });
        }
      }
    }
  } finally {
    await browser.close();
  }
  const buffer = await finishPackage(await ppt.write({ outputType: 'nodebuffer' }), manifest);
  return { buffer, summary: { total, extra: total - pages.length, textBoxes, animations, buttons, warnings: [...warnings] } };
}
