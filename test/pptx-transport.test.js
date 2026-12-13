import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { test } from 'node:test';
import JSZip from 'jszip';
import { createDeck, validateSlide } from '../src/deck.js';
import { runConverter } from '../src/pptx/jobs.js';

// Keep real process boundaries even when simulating a worker that dies mid-export.
function watchFork(t, script) {
  const { fork } = childProcess;
  return t.mock.method(childProcess, 'fork', (file, args, options) =>
    fork(file, args, script ? { ...options, execArgv: ['-e', script] } : options));
}

test('desktop export uses version-independent IPC and returns an intact binary PPTX', async t => {
  const spy = watchFork(t);
  const deck = createDeck('二分查找');
  deck.slides.push(validateSlide({ layout: 'title', title: deck.title }, {}));
  const progress = [];
  const { buffer, summary } = await runConverter({ deck, assets: [] }, p => progress.push(p), new AbortController().signal);
  // Same-version Node tests would otherwise pass with incompatible V8 serialization.
  const options = spy.mock.calls[0].arguments[2];
  assert.equal(options.serialization ?? 'json', 'json');
  assert.deepEqual(progress, [{ current: 1, total: 1 }]);
  assert.equal(summary.total, 1);
  assert.ok(Buffer.isBuffer(buffer));
  const zip = await JSZip.loadAsync(buffer, { checkCRC32: true });
  assert.match(await zip.file('ppt/slides/slide1.xml').async('string'), /二分查找/);
});

test('waits for all binary data and rejects truncated or corrupted output', async t => {
  watchFork(t, `
    process.once('message', ({ mode, size }) => {
      const bytes = Buffer.alloc(size, 0xff);
      const sha256 = require('node:crypto').createHash('sha256').update(bytes).digest('hex');
      if (mode === 'corrupt') bytes[0] = 0;
      process.send({ result: { size, sha256, summary: { total: 1 } } }, () => {
        process.disconnect();
        process.stdout.end(mode === 'truncate' ? bytes.subarray(0, -1) : bytes);
      });
    });
  `);
  const size = 2 * 1024 * 1024 + 1;
  const run = mode => runConverter({ mode, size }, () => {}, new AbortController().signal);
  assert.ok((await run('ok')).buffer.equals(Buffer.alloc(size, 0xff)));
  for (const mode of ['truncate', 'corrupt']) {
    await assert.rejects(run(mode), { code: 'PPTX_EXPORT', message: /不完整/ });
  }
});

test('an early worker exit reports its code without guessing browser or memory problems', async t => {
  watchFork(t, "process.once('message', () => process.exit(7))");
  await assert.rejects(runConverter({}, () => {}, new AbortController().signal), error => {
    assert.equal(error.code, 'PPTX_EXPORT');
    assert.match(error.message, /退出码 7/);
    assert.doesNotMatch(error.message, /浏览器|内存/);
    return true;
  });
});
