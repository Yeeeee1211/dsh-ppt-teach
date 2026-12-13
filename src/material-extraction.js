import { constants } from 'node:fs';
import { open, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { MAX_DEPENDENCY_BYTES, MAX_SNIPPET_BYTES } from './material-library.js';
import { isRecord, newId, PptError, requireThat, textField } from './store.js';
import { splitFileMentions } from './workspace.js';

export const EXTRACT_MATERIAL = 'extract-material';
const REQUEST_PREFIX = 'dsh-ppt-material-extraction';
const MAX_SOURCE_BYTES = 4 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 24 * 1024 * 1024;
const MAX_ATTACHMENTS = 10;
const MAX_SNIPPET_TOTAL_BYTES = 256 * 1024;
const htmlExtensions = new Set(['.html', '.htm']);
const codeExtensions = new Set(['.css', '.scss', '.less', '.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.json', '.svg', '.txt', '.md', '.glsl', '.vert', '.frag']);
const assetExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.woff', '.woff2', '.ttf', '.otf', '.glb', '.gltf', '.bin', '.obj', '.mtl', '.stl']);
export const MATERIAL_KINDS = ['style', 'animation', 'storyboard', 'layout', 'interaction', 'other'];
export const MATERIAL_LANGUAGES = { html: '.html', css: '.css', javascript: '.js', json: '.json', svg: '.svg', text: '.txt' };

export function isMaterialExtractionMessage(message) {
  return /^dsh-ppt-material-extraction-[a-f0-9]{32}$/.test(message?.id ?? '');
}

function checkOffset(value, offset) {
  requireThat(Number.isSafeInteger(offset) && offset >= 0 && offset <= value.length, 'BAD_OFFSET', '源码读取位置无效。');
}

export function materialTextChunk(value, offset = 0) {
  checkOffset(value, offset);
  let end = Math.min(offset + 1100, value.length);
  if (end < value.length && /[\uD800-\uDBFF]/.test(value[end - 1])) end -= 1;
  return { text: value.slice(offset, end), offset, nextOffset: end < value.length ? end : null, totalChars: value.length };
}

function isLocalPath(value) {
  if (/^[\\/]{2}|[\u0000-\u001f\u007f-\u009f]/u.test(value)) return false;
  if (process.platform !== 'win32') return true;
  // Reject rooted paths without a drive, drive-relative paths and alternate data streams.
  return !/^[\\/]/u.test(value) && !value.replace(/^[a-z]:[\\/]/i, '').includes(':');
}

function withinWorkspace(directory, target) {
  const relative = path.relative(directory, target);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

async function localSource(reference, cwd) {
  const name = path.basename(reference);
  requireThat(isLocalPath(reference), 'BAD_MATERIAL_FILE', '请使用本机文件或工作区文件「' + name + '」。');
  try {
    let target;
    // The Desktop picker emits absolute paths for explicit selections outside the workspace.
    if (path.isAbsolute(reference)) {
      target = await realpath(reference);
    } else {
      requireThat(typeof cwd === 'string' && path.isAbsolute(cwd) && isLocalPath(cwd), 'BAD_MATERIAL_FILE', '请从当前工作区选择素材文件。');
      const workspace = await realpath(cwd);
      const selected = path.resolve(workspace, reference);
      requireThat(withinWorkspace(workspace, selected), 'BAD_MATERIAL_FILE', '请从当前工作区选择素材文件。');
      target = await realpath(selected);
      requireThat(withinWorkspace(workspace, target), 'BAD_MATERIAL_FILE', '请从当前工作区选择素材文件。');
    }
    requireThat(isLocalPath(target), 'BAD_MATERIAL_FILE', '请使用本机文件「' + name + '」。');
    const info = await stat(target);
    requireThat(info.isFile(), 'BAD_MATERIAL_FILE', '「' + name + '」不是普通文件，请重新选择。');
    return { type: 'local', attachment: { name, bytes: info.size }, target, info };
  } catch (error) {
    if (error instanceof PptError) throw error;
    throw new PptError('BAD_MATERIAL_FILE', '无法打开文件「' + name + '」。请重新选择。');
  }
}

function sourceList(blocks) {
  const sources = blocks.map(({ type, attachment }, i) => {
    const extension = type === 'image' ? '.' + attachment.mediaType.split('/')[1] : path.extname(attachment.name).toLowerCase();
    const kind = htmlExtensions.has(extension) ? 'html' : codeExtensions.has(extension) ? 'code' : 'asset';
    requireThat(type === 'image' || kind !== 'asset' || assetExtensions.has(extension), 'BAD_MATERIAL_FILE',
      '暂不支持附加文件「' + attachment.name + '」。请附上 HTML、源码、图片、字体或模型文件。');
    requireThat(Number.isSafeInteger(attachment.bytes) && attachment.bytes > 0
      && attachment.bytes <= (kind === 'asset' ? MAX_DEPENDENCY_BYTES : MAX_SOURCE_BYTES),
    'MATERIAL_ATTACHMENT_LIMIT', '文件「' + (attachment.name ?? '图片') + '」太大或为空。');
    return { id: 'source-' + (i + 1), name: attachment.name ?? ('图片 ' + (i + 1)), kind, extension,
      bytes: attachment.bytes, type, attachment };
  });
  const htmlCount = sources.filter(source => source.kind === 'html').length;
  requireThat(htmlCount === 1, 'MATERIAL_HTML_REQUIRED', htmlCount === 0
    ? '请附上或选择一份 HTML 文件（.html 或 .htm），再发送 /extract-material。'
    : '一次只能提取一份 HTML，请保留要提取的 HTML 和它的依赖。');
  requireThat(sources.reduce((sum, file) => sum + file.bytes, 0) <= MAX_ATTACHMENT_BYTES,
    'MATERIAL_ATTACHMENT_LIMIT', '附件总大小超过 24 MiB，请只附上需要的文件。');
  return sources;
}

function decodeSource(bytes) {
  const bom = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  try {
    return new TextDecoder(bom, { fatal: true }).decode(bytes);
  } catch {
    try {
      return new TextDecoder('gb18030', { fatal: true }).decode(bytes);
    } catch {
      requireThat(false, 'MATERIAL_ENCODING', '无法读取文件的文字。请用 UTF-8 编码保存后重新上传。');
    }
  }
}

function bounds(source, { begin, through }, html) {
  if (begin === undefined && through === undefined) {
    requireThat(!html, 'MATERIAL_RANGE', 'HTML 需要指定片段的起止标记。');
    return [0, source.length];
  }
  const valid = anchor => typeof anchor === 'string' && anchor.length > 0 && anchor.length <= 200;
  requireThat(valid(begin) && valid(through), 'MATERIAL_RANGE', '请提供原文中片段起点和终点的准确标记。');
  const start = source.indexOf(begin);
  requireThat(start >= 0 && source.indexOf(begin, start + 1) < 0, 'MATERIAL_RANGE',
    '片段的起点未找到，或在文件里出现多次。请换一个唯一的原文标记。');
  const finish = begin === through ? start : source.indexOf(through, start + begin.length);
  requireThat(finish >= 0, 'MATERIAL_RANGE', '在起点之后找不到片段终点。请核对原文。');
  return [start, finish + through.length];
}

function lineNumber(text, offset) {
  return text.slice(0, offset).split(/\r\n|\r|\n/).length;
}

// The last line of a snippet is the line of its last character before any trailing line break.
function lastLineNumber(text, start, end) {
  let last = end;
  while (last > start + 1 && (text[last - 1] === '\n' || text[last - 1] === '\r')) last -= 1;
  return lineNumber(text, last - 1);
}

function publicSource({ id, name, kind, bytes }) {
  return { id, name, kind, bytes };
}

async function boundedBytes(stream, file) {
  let size = 0;
  const chunks = [];
  for await (const chunk of stream) {
    size += chunk.byteLength;
    requireThat(size <= file.bytes, 'BAD_MATERIAL_FILE', '附件大小已变化，请重新附上文件。');
    chunks.push(chunk);
  }
  requireThat(size === file.bytes, 'BAD_MATERIAL_FILE', '附件不完整，请重新附上文件。');
  return Buffer.concat(chunks, size);
}

async function readLocalSource({ target, info, attachment: file }, signal) {
  try {
    const handle = await open(target, constants.O_RDONLY | constants.O_NONBLOCK | (constants.O_NOFOLLOW ?? 0));
    try {
      const current = await handle.stat();
      requireThat(current.isFile() && current.dev === info.dev && current.ino === info.ino
        && current.size === file.bytes && current.mtimeMs === info.mtimeMs,
      'BAD_MATERIAL_FILE', '素材文件已变化，请重新选择「' + file.name + '」。');
      const data = await boundedBytes(handle.createReadStream({ autoClose: false, signal }), file);
      requireThat((await handle.stat()).mtimeMs === current.mtimeMs,
        'BAD_MATERIAL_FILE', '素材文件已变化，请重新选择「' + file.name + '」。');
      return data;
    } finally {
      await handle.close();
    }
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof PptError) throw error;
    throw new PptError('BAD_MATERIAL_FILE', '无法读取文件「' + file.name + '」。请重新选择。');
  }
}

async function attachmentBytes(attachments, file, signal) {
  if (file.type === 'local') return file.data;
  if (file.type === 'image') return Buffer.from((await attachments.readImage(file.attachment, signal)).data);
  return boundedBytes(attachments.readFileStream(file.attachment, signal), file);
}

export function createMaterialExtraction(library, attachments) {
  const queued = new WeakMap();
  const active = new WeakMap();

  async function queue({ agent, rawInput, attachments: blocks, signal }) {
    const { session } = agent;
    requireThat(!queued.has(session) && !active.has(session), 'MATERIAL_IMPORT_BUSY', '当前会话正在提取素材，请等这一轮完成。');
    requireThat(!library.draft(session), 'MATERIAL_DRAFT_PENDING', '已有一份草稿。请先在「素材库」加入或放弃它。');
    // Desktop non-image selections arrive as @paths, uploads and images as attachments.
    const { references, remaining } = splitFileMentions(rawInput);
    const note = textField(remaining.trim(), 800, '提取要求');
    requireThat(references.length + blocks.length <= MAX_ATTACHMENTS, 'MATERIAL_ATTACHMENT_LIMIT',
      '一次最多选择 10 个文件，请保留 HTML 和需要的依赖。');
    const id = newId(REQUEST_PREFIX);
    const request = { id, text: new Map(), phase: 'extracting' };
    const checkOpen = () => {
      signal?.throwIfAborted();
      requireThat(queued.get(session) === request, 'MATERIAL_IMPORT_CLOSED', '这次素材提取已经结束。');
    };
    queued.set(session, request);
    try {
      checkOpen();
      const local = await Promise.all(references.map(reference => localSource(reference, session.header?.cwd)));
      const sources = sourceList([...local, ...blocks]);
      // Snapshot exactly the selected files while the command is running. A queued turn
      // must never re-open a path whose contents may have changed since submission.
      for (const [index, file] of local.entries()) {
        checkOpen();
        sources[index].data = await readLocalSource(file, signal);
      }
      checkOpen();
      const html = sources.find(source => source.kind === 'html');
      Object.assign(request, { sources, html });
      const running = agent.status === 'running';
      agent.followup({ id, role: 'user', source: { kind: 'user' }, content: [
        { type: 'text', text: '/extract-material ' + html.name + (note ? '\n' + note : '') },
      ] });
      return running ? '已排队，当前回复结束后会提取 HTML 素材。' : '已开始提取 HTML 素材。';
    } catch (error) {
      if (queued.get(session) === request) queued.delete(session);
      throw error;
    }
  }

  function current(session) {
    const request = active.get(session);
    requireThat(request?.phase === 'extracting', 'MATERIAL_IMPORT_CLOSED', '请先用 /extract-material 发送一份 HTML。');
    return request;
  }

  function source(request, id) {
    const result = request.sources.find(file => file.id === id);
    requireThat(result, 'MATERIAL_SOURCE_NOT_FOUND', '找不到这次提交的附件。请先查看附件清单。');
    return result;
  }

  async function readText(request, file, signal) {
    requireThat(file.kind !== 'asset', 'MATERIAL_BINARY_FILE', '这是图片、字体或模型文件，可以列为依赖。');
    if (!request.text.has(file.id)) {
      const loaded = await attachmentBytes(attachments, file, signal);
      request.text.set(file.id, decodeSource(loaded));
    }
    return request.text.get(file.id);
  }

  async function stage(session, args, signal) {
    const request = current(session);
    const title = textField(args.title, 100, '素材名称', true);
    const description = textField(args.summary, 240, '素材简介', true);
    const prompt = textField(args.prompt, 6000, '复现提示词', true);
    requireThat(Buffer.byteLength(prompt) <= 8192, 'MATERIAL_PROMPT_LIMIT', '复现提示词太长。请保留主要效果和步骤。');
    requireThat(Array.isArray(args.snippets) && args.snippets.length >= 1 && args.snippets.length <= 12,
      'MATERIAL_SNIPPETS', '请选取 1 至 12 个适合复用的源码片段。');
    const snippets = [];
    const htmlRanges = [];
    let total = 0;
    for (const selection of args.snippets) {
      requireThat(isRecord(selection) && MATERIAL_KINDS.includes(selection.kind)
        && Object.hasOwn(MATERIAL_LANGUAGES, selection.language), 'MATERIAL_SNIPPETS', '源码片段的用途或语言不正确。');
      const file = source(request, selection.sourceId);
      const original = await readText(request, file, signal);
      const [start, end] = bounds(original, selection, file.kind === 'html');
      if (file.kind === 'html') htmlRanges.push([start, end]);
      const content = original.slice(start, end);
      const bytes = Buffer.byteLength(content);
      requireThat(content.trim() && bytes <= MAX_SNIPPET_BYTES, 'MATERIAL_SNIPPETS', '每个源码片段最多 64 KiB，请缩小范围。');
      total += bytes;
      requireThat(total <= MAX_SNIPPET_TOTAL_BYTES, 'MATERIAL_SNIPPETS', '源码片段总大小超过 256 KiB，请保留最有用的部分。');
      const id = 'snippet-' + (snippets.length + 1);
      const filename = id + MATERIAL_LANGUAGES[selection.language];
      snippets.push({
        id, filename, path: 'snippets/' + filename, sourceId: file.id, sourceName: file.name,
        title: textField(selection.title, 100, '源码片段名称', true),
        kind: selection.kind, language: selection.language,
        firstLine: lineNumber(original, start), lastLine: lastLineNumber(original, start, end), bytes, content,
      });
    }
    if (htmlRanges.length) {
      const html = request.text.get(request.html.id);
      let covered = html.length - html.trimStart().length;
      for (const [start, end] of htmlRanges.sort((a, b) => a[0] - b[0])) {
        if (start > covered) break;
        covered = Math.max(covered, end);
      }
      requireThat(covered < html.trimEnd().length, 'MATERIAL_FULL_HTML', '请只保留可复用片段，素材的源码不能拼成整份 HTML。');
    }

    const selections = args.dependencies ?? [];
    requireThat(Array.isArray(selections) && selections.length <= 12, 'MATERIAL_DEPENDENCIES', '依赖索引最多填写 12 项。');
    const dependencies = [];
    const savedFiles = new Set();
    for (const selection of selections) {
      requireThat(isRecord(selection), 'MATERIAL_DEPENDENCIES', '依赖索引格式不正确。');
      const reference = textField(selection.reference, 220, '依赖名称或引用路径', true);
      const usage = textField(selection.usage, 200, '依赖用途', true);
      const id = 'dependency-' + (dependencies.length + 1);
      const file = selection.sourceId === undefined ? null : source(request, selection.sourceId);
      requireThat(file?.kind !== 'html', 'MATERIAL_FULL_HTML', '原始 HTML 不能作为可复用依赖保存。');
      const part = { id, reference, usage, status: 'external' };
      if (file) {
        part.sourceName = file.name;
        part.snippetIds = snippets.filter(item => item.sourceId === file.id).map(item => item.id);
        part.status = part.snippetIds.length ? 'snippet' : 'attached';
        if (file.kind === 'asset') {
          part.status = 'saved';
          part.filename = file.id + file.extension;
          part.bytes = file.bytes;
          if (!savedFiles.has(file.id)) {
            part.content = await attachmentBytes(attachments, file, signal);
            savedFiles.add(file.id);
          }
        }
      }
      dependencies.push(part);
    }
    signal?.throwIfAborted();
    requireThat(current(session) === request, 'MATERIAL_IMPORT_CLOSED', '这次素材提取已经结束。');
    const draft = library.writeDraft(session, {
      id: newId('material'), title, summary: description, sourceName: request.html.name, prompt, snippets, dependencies,
    });
    request.phase = 'drafted';
    request.text.clear();
    return { draft, note: '请老师打开「素材库」，预览后点「加入素材库」。' };
  }

  return {
    queue, stage,
    claim(session, id, turn) {
      const request = queued.get(session);
      if (request?.id !== id) return;
      queued.delete(session);
      active.set(session, { ...request, turn });
    },
    discard(session, id) {
      if (queued.get(session)?.id === id) queued.delete(session);
    },
    end(session, turn) {
      if (active.get(session)?.turn === turn) active.delete(session);
    },
    clear(session) { queued.delete(session); active.delete(session); },
    phase(session) { return active.get(session)?.phase; },
    sources(session) { return { files: current(session).sources.map(publicSource) }; },
    async readSource(session, args, signal) {
      const request = current(session);
      const file = source(request, args.sourceId);
      const text = await readText(request, file, signal);
      signal?.throwIfAborted();
      requireThat(current(session) === request, 'MATERIAL_IMPORT_CLOSED', '这次素材提取已经结束。');
      const offset = args.offset ?? 0;
      if (args.find === undefined) return { file: publicSource(file), ...materialTextChunk(text, offset) };
      checkOffset(text, offset);
      const marker = textField(args.find, 120, '源码查找关键词', true);
      const matchOffset = text.indexOf(marker, offset);
      if (matchOffset < 0) return { file: publicSource(file), matchOffset: null, nextOffset: null, totalChars: text.length };
      return { file: publicSource(file), matchOffset, ...materialTextChunk(text, Math.max(offset, matchOffset - 140)) };
    },
  };
}
