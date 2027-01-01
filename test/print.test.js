import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createDeck, renderDeckHtml, updatePrintLayout, validateSlide } from '../src/deck.js';
import { createProjects } from '../src/project.js';
import { outputStem } from '../src/output.js';

function example() {
  const deck = createDeck('二分查找');
  deck.slides = [
    { layout: 'title', title: '升序数组' },
    { layout: 'html', title: '取中点', presentation: { html: '<button>下一步</button>' } },
    { layout: 'html', title: '找不到', presentation: { html: '<output>-1</output>' } },
  ].map(slide => validateSlide(slide, { approvedAssets: new Set(), sketchIds: new Set() }));
  return deck;
}

test('draft and final use one scaled 16:9 slide per landscape sheet with no trailing break', () => {
  for (const status of ['draft', 'final']) {
    const html = renderDeckHtml(example(), null, status);
    assert.equal(html.match(/<section class="slide"/g).length, 3);
    assert.match(html, /@page\{size:A4 landscape;margin:10mm\}/);
    assert.match(html, /\.slide \+ \.slide\{break-before:page\}/);
    assert.doesNotMatch(html, /break-after:page/);
    const [, width, height] = html.match(/\.slide\[hidden\]\{[^}]*width:([\d.]+)mm;height:([\d.]+)mm/);
    const scale = Number(html.match(/\.slide-frame\{transform:scale\(([\d.]+)\)/)[1]);
    assert.ok(Number(width) <= 297 - 20 && Number(height) <= 210 - 20);
    assert.ok(Math.abs(1280 * scale - width * 96 / 25.4) < 0.01);
    assert.ok(Math.abs(720 * scale - height * 96 / 25.4) < 0.01);
    const script = html.match(/<script>([\s\S]+)<\/script>/)[1];
    const hash = createHash('sha256').update(script).digest('base64');
    assert.ok(html.includes("'sha256-" + hash + "'"));
    assert.equal(updatePrintLayout(html), html);
  }
});

test('downloading a legacy final updates only its print stylesheet, leaving the approved file untouched', t => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'dsh-ppt-print-'));
  t.after(() => {
    assert.equal(path.dirname(cwd), path.resolve(tmpdir()));
    rmSync(cwd, { recursive: true, force: true });
  });
  const projects = createProjects({ outputDir: path.join(cwd, 'out'), maxDeckSlides: 30 },
    () => ({ materials: [], userTexts: [] }));
  const session = { id: 'legacy', header: { cwd } };
  const project = projects.load(session);
  const deck = example();
  Object.assign(project.state, { deckId: deck.deckId, finalRevision: deck.revision });
  project.store.writeJson(project.files('decks', deck.deckId + '.json'), deck);
  const legacy = '@media print{@page{size:1280px 720px;margin:0}body{display:block;background:white;padding:0}.viewer{width:1280px}.slide,.slide[hidden]{display:block!important;break-after:page;border-radius:0}.slide-frame{transform:none!important}header,nav,#notes{display:none!important}}';
  const expected = renderDeckHtml(deck, null, 'final') + '<!-- local edit -->';
  const original = expected.replace(/@page\{[\s\S]*?(?=\n<\/style>)/, legacy);
  assert.notEqual(original, expected);
  const file = project.store.write(project.files('decks', deck.deckId + '-final.html'), original);
  projects.save(project);
  assert.equal(projects.readView(session, { kind: 'snapshot' }).final.path, file);
  assert.equal(projects.readView(session, { kind: 'final' }).html, expected);
  assert.equal(readFileSync(file, 'utf8'), original);
});

test('output names stay inside a single Windows-safe, Unicode-safe path component', () => {
  assert.equal(outputStem('  课件/二分: 查找?  '), '课件 二分 查找');
  assert.equal(outputStem('..\\..//'), '课件');
  assert.equal(outputStem('NUL.txt'), '_NUL.txt');
  assert.equal(outputStem('com1 '), '_com1');
  assert.equal(outputStem('🎓'.repeat(100)), '🎓'.repeat(52));
});
