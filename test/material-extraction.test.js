import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createMaterialExtraction } from '../src/material-extraction.js';
import { createMaterialLibrary } from '../src/material-library.js';
import { pptProjection } from '../src/projection.js';

const html = '<main><ol>2, 5, 8</ol></main>';
const css = 'ol { color: blue }';
const javascript = 'const mid = 1;';
const upload = (name, data) => ({ type: 'file', attachment: { name, bytes: Buffer.byteLength(data), data } });

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'dsh-ppt-test-'));
  t.after(() => {
    assert.equal(path.dirname(root), path.resolve(tmpdir()));
    rmSync(root, { recursive: true, force: true });
  });
  const cwd = path.join(root, 'workspace');
  mkdirSync(cwd);
  const write = (name, content) => writeFileSync(path.join(cwd, name), content);
  write('search.html', html);
  write('search.css', css);
  write('search.js', javascript);
  const library = createMaterialLibrary(path.join(root, 'library'));
  const extraction = createMaterialExtraction(library, {
    async *readFileStream(ref) { yield Buffer.from(ref.data); },
    async readImage(ref) { return { data: ref.data }; },
  });
  const session = { id: 'binary-search', header: { cwd } };
  const messages = [];
  const agent = { session, followup: message => messages.push(message) };
  const queue = (rawInput, attachments = [], signal) => extraction.queue({ agent, rawInput, attachments, signal });
  const claim = () => extraction.claim(session, messages.at(-1).id, 'turn');
  const read = async sourceId => (await extraction.readSource(session, { sourceId })).text;
  return { root, cwd, write, library, extraction, session, messages, queue, claim, read };
}

test('a single Desktop selection is snapshotted and does not become course material', async t => {
  const { write, queue, claim, messages, read } = fixture(t);
  await queue('@search.html，请保留数组高亮');
  write('search.html', 'changed after submission');
  claim();
  assert.equal(await read('source-1'), html);
  assert.match(messages[0].content[0].text, /请保留数组高亮/);
  const state = { ...pptProjection.init({}, 0), active: true };
  assert.equal(pptProjection.apply(state, { type: 'user/message', seq: 1, data: messages[0] }), state);
});

test('HTML, CSS and JS chips plus an image upload produce a private draft with readable dependencies', async t => {
  const { root, write, queue, claim, messages, read, session, extraction, library } = fixture(t);
  write('二分 查找.HTM', html);
  const script = path.join(root, '辅助 脚本.js');
  writeFileSync(script, javascript);
  const image = { type: 'image', attachment: { mediaType: 'image/png', bytes: 3, data: Buffer.from([1, 2, 3]) } };
  await queue('@"二分 查找.HTM" @search.css @"' + script + '" 保留区间', [image]);
  claim();
  assert.equal(messages[0].content[0].text, '/extract-material 二分 查找.HTM\n保留区间');
  const { files } = extraction.sources(session);
  assert.deepEqual(files.map(file => file.kind), ['html', 'code', 'code', 'asset']);
  assert.ok(!JSON.stringify(files).includes('dsh-ppt-test-'));
  assert.equal(await read('source-3'), javascript);
  const { draft } = await extraction.stage(session, {
    title: '查找区间', summary: '数组高亮', prompt: '突出当前区间',
    snippets: [{ sourceId: 'source-2', title: '颜色', language: 'css', kind: 'style' }],
    dependencies: [{ sourceId: 'source-4', reference: 'marker.png', usage: '下标' }],
  });
  const view = { kind: 'material-library-detail', id: draft.id };
  const { index } = library.view(session, view);
  assert.equal(library.snippet(index, 'snippet-1').source, css);
  assert.deepEqual(library.dependency(index, 'dependency-1').content, image.attachment.data);
  assert.throws(() => library.view({ id: 'other' }, view), { code: 'MATERIAL_NOT_FOUND' });
  extraction.end(session, 'turn');
  await assert.rejects(queue('@search.html'), { code: 'MATERIAL_DRAFT_PENDING' });
});

test('uploads and local files share limits and failed commands release the session', async t => {
  const { cwd, root, queue, claim, messages, read } = fixture(t);
  const file = upload('web.html', html);
  await assert.rejects(queue('@search.js'), { code: 'MATERIAL_HTML_REQUIRED' });
  await assert.rejects(queue('@search.html', [file]), { code: 'MATERIAL_HTML_REQUIRED' });
  await assert.rejects(queue('@search.html', Array(10).fill(upload('a.css', css))), { code: 'MATERIAL_ATTACHMENT_LIMIT' });
  truncateSync(path.join(cwd, 'search.js'), 4 * 1024 * 1024 + 1);
  await assert.rejects(queue('@search.js', [file]), { code: 'MATERIAL_ATTACHMENT_LIMIT' });
  writeFileSync(path.join(root, 'outside.html'), html);
  symlinkSync(root, path.join(cwd, 'linked'), 'junction');
  for (const ref of ['@../outside.html', '@linked/outside.html', '@//server/share/file.html', '@missing.html', '@linked/']) {
    await assert.rejects(queue(ref), { code: 'BAD_MATERIAL_FILE' });
  }
  await assert.rejects(queue('@search.html', [], AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(messages.length, 0);
  await queue('保留样式', [file, upload('web.css', css)]);
  claim();
  assert.equal(await read('source-1'), html);
  assert.equal(await read('source-2'), css);
});

test('a cleared selection cannot enqueue or clear a newer request', async t => {
  const { extraction, session, queue, messages, claim, read } = fixture(t);
  const first = queue('@search.html @search.css @search.js');
  await assert.rejects(queue('@search.html'), { code: 'MATERIAL_IMPORT_BUSY' });
  extraction.clear(session);
  const second = queue('@search.html');
  await assert.rejects(first, { code: 'MATERIAL_IMPORT_CLOSED' });
  await second;
  claim();
  assert.equal(messages.length, 1);
  assert.equal(await read('source-1'), html);
});
