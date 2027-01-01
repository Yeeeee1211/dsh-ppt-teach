import childProcess from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newId, PptError, requireThat } from '../store.js';
import { outputStem } from '../output.js';

const chunkSize = 768 * 1024;
const digest = data => createHash('sha256').update(data).digest('hex');

export function runConverter(source, progress, signal) {
  return new Promise((resolve, reject) => {
    const runtime = process.resourcesPath && path.join(process.resourcesPath, 'runtime', 'primary-runtime', 'dependencies', 'node', 'bin', 'node.exe');
    const launchError = '无法启动转换程序，请检查本地 Node 运行环境。';
    const transferError = 'PPTX 传输不完整，请重新导出。';
    const cancelled = '已取消导出 PPTX。';
    if (signal.aborted) throw new PptError('PPTX_EXPORT', cancelled);
    let child;
    try {
      // Electron and bundled Node can have different V8 wire formats even at the same Node version.
      child = childProcess.fork(fileURLToPath(new URL('worker.js', import.meta.url)), [], {
        execPath: runtime && existsSync(runtime) ? runtime : process.execPath,
        execArgv: ['--max-old-space-size=768'], serialization: 'json', windowsHide: true,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: ['ignore', 'pipe', 'ignore', 'ipc'],
      });
    } catch {
      throw new PptError('PPTX_EXPORT', launchError);
    }
    const chunks = [];
    const hash = createHash('sha256');
    let result, size = 0, failed = false;
    const fail = message => {
      if (failed) return;
      failed = true;
      reject(new PptError('PPTX_EXPORT', message));
      if (child.pid && child.exitCode === null && !child.signalCode) child.kill();
    };
    const abort = () => fail(cancelled);
    const timeout = setTimeout(() => fail('转换超过 5 分钟，请减少分支或检查页面脚本。'), 300000);
    signal.addEventListener('abort', abort, { once: true });
    child.on('error', () => fail(child.pid ? transferError : launchError));
    child.stdout.on('error', () => fail(transferError));
    child.stdout.on('data', bytes => {
      if (failed) return;
      chunks.push(bytes);
      size += bytes.length;
      hash.update(bytes);
    });
    // IPC and stdout drain independently. Never publish a partial file on an early exit.
    child.once('close', (code, reason) => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      if (failed) return;
      if (code !== 0) {
        const detail = reason ? '信号 ' + reason : '退出码 ' + code;
        return fail('转换进程提前退出（' + detail + '），请重新导出。');
      }
      if (!result?.summary || !size || result.size !== size || result.sha256 !== hash.digest('hex')) {
        return fail(transferError);
      }
      resolve({ buffer: Buffer.concat(chunks, size), summary: result.summary });
    });
    child.on('message', message => {
      if (failed) return;
      if (message.progress) progress(message.progress);
      else if (message.error) fail(message.error);
      else if (message.result) result = message.result;
    });
    child.send(source, error => {
      if (error) fail(child.pid ? '无法向转换进程发送课件，请重新导出。' : launchError);
    });
  });
}

export function createPptxJobs(projects, convert = runConverter) {
  const jobs = new Map();
  const changed = '定稿已变更，请重新导出 PPTX。';
  function current(session, job) {
    const { project, hash } = projects.pptxSource(session, job);
    requireThat(hash === job.hash && project.directory === job.directory, 'DECK_CHANGED', changed);
    return project;
  }
  function start(session, request) {
    const active = [...jobs.values()].filter(job => job.status === 'running');
    requireThat(jobs.get(session.id)?.status !== 'running', 'PPTX_BUSY', '当前课件正在导出。');
    requireThat(active.length < 2, 'PPTX_BUSY', '已有两份课件正在导出，请稍后再试。');
    const { source, hash, project } = projects.pptxSource(session, request);
    const { deckId, revision } = source.deck;
    const staticOnly = request.staticOnly === true;
    if (staticOnly) {
      source.deck = { ...source.deck, slides: source.deck.slides.map(({ pptx, ...slide }) => slide) };
    }
    const id = newId('export');
    const controller = new AbortController();
    const job = { id, deckId, revision, hash, staticOnly, directory: project.directory, controller, status: 'running' };
    jobs.set(session.id, job);
    // Keep completion metadata, never the entire binary, for recent sessions.
    if (jobs.size > 32) jobs.delete([...jobs.keys()].find(key => jobs.get(key).status !== 'running'));
    void Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      const { buffer, summary } = await convert(source, progress => { job.progress = progress; }, controller.signal);
      if (controller.signal.aborted || jobs.get(session.id) !== job) return;
      const latest = current(session, job);
      const name = outputStem(source.deck.title) + '-r' + revision + (staticOnly ? '-静态-' : '-') + id.slice(-12) + '.pptx';
      const chunks = [];
      for (let at = 0; at < buffer.length; at += chunkSize) chunks.push(digest(buffer.subarray(at, at + chunkSize)));
      const file = latest.store.write(latest.files('output', name), buffer);
      Object.assign(job, { status: 'done', file, name, summary, chunks, size: buffer.length });
    }).catch(error => {
      job.status = 'failed';
      job.message = error instanceof PptError ? error.message : '无法保存 PPTX，请检查项目目录权限和可用空间。';
    });
    return { id };
  }
  function view(session, request) {
    const job = jobs.get(session.id);
    const same = job && request.deckId === job.deckId && request.revision === job.revision;
    if (request.kind === 'pptx-status') {
      if (!same) return { status: 'idle' };
      const { id, status, progress, message, file, name, summary, chunks } = job;
      if (status === 'done') current(session, job);
      return { id, status, progress, message, file, name, summary, count: chunks?.length, staticOnly: job.staticOnly };
    }
    const { index } = request;
    requireThat(same && request.id === job.id && job.status === 'done' && Number.isInteger(index)
      && index >= 0 && index < job.chunks.length, 'PPTX_MISSING', '请先导出当前定稿的 PPTX。');
    const project = current(session, job);
    const bytes = project.store.readChunk(project.files('output', job.name), job.size, index * chunkSize, chunkSize);
    requireThat(digest(bytes) === job.chunks[index], 'PPTX_CHANGED', '导出文件已被修改。请使用本地文件或重新导出。');
    return { data: bytes.toString('base64') };
  }
  function dispose() {
    for (const job of jobs.values()) if (job.status === 'running') job.controller.abort();
    jobs.clear();
  }
  return { start, view, dispose };
}
