import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createStore, requireThat } from './store.js';

export const MAX_SNIPPET_BYTES = 64 * 1024;
export const MAX_DEPENDENCY_BYTES = 16 * 1024 * 1024;
const INDEX_BYTES = 64 * 1024;
const CATALOG_BYTES = 512 * 1024;
const MAX_ITEMS = 100;
const DRAFT_DAYS = 30;
const itemIdPattern = /^material-[a-f0-9]{32}$/;

function itemId(id) {
  requireThat(typeof id === 'string' && itemIdPattern.test(id), 'MATERIAL_NOT_FOUND', '找不到这份素材。');
  return id;
}

function summary({ id, title, summary: description, sourceName, snippets, createdAt }) {
  return { id, title, summary: description, sourceName, createdAt,
    kinds: [...new Set(snippets.map(item => item.kind))], snippetCount: snippets.length };
}

export function createMaterialLibrary(directory) {
  const store = createStore(directory);
  const sessionKey = session => createHash('sha256').update(session.id).digest('hex');
  const draftPath = session => ['drafts', sessionKey(session) + '.json'];
  const decisionsPath = session => ['choices', sessionKey(session) + '.json'];
  const itemPath = (id, ...parts) => ['items', itemId(id), ...parts];

  function catalog() {
    return store.readJson(['catalog.json'], CATALOG_BYTES) ?? [];
  }

  function saved(id) {
    itemId(id);
    const entry = catalog().find(item => item.id === id);
    requireThat(entry, 'MATERIAL_NOT_FOUND', '找不到这份已入库的素材。');
    return entry;
  }

  function index(id) {
    const value = store.readJson(itemPath(id, 'index.json'), INDEX_BYTES);
    requireThat(value?.id === id, 'MATERIAL_NOT_FOUND', '找不到这份素材的源码索引。');
    return value;
  }

  function draft(session, entries) {
    const id = store.readJson(draftPath(session), 256);
    if (!id || (entries ?? catalog()).some(item => item.id === id)) return null;
    // A pointer can outlive its files once an entry is deleted. Treat that as no draft.
    const value = store.readJson(itemPath(id, 'index.json'), INDEX_BYTES);
    return value?.id === id ? summary(value) : null;
  }

  const listed = parts => {
    try { return fs.readdirSync(store.path(...parts)); } catch { return []; }
  };

  // Drafts from sessions that were never resolved, and files left by an interrupted write, expire.
  function prune() {
    const installed = new Set(catalog().map(item => item.id));
    const pending = new Set();
    for (const name of listed(['drafts'])) {
      if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
      const id = store.readJson(['drafts', name], 256);
      if (typeof id !== 'string' || !itemIdPattern.test(id) || installed.has(id)) continue;
      const created = Date.parse(store.readJson(itemPath(id, 'index.json'), INDEX_BYTES)?.createdAt ?? '');
      if (created > Date.now() - DRAFT_DAYS * 24 * 60 * 60 * 1000) pending.add(id);
      else store.writeJson(['drafts', name], null);
    }
    for (const name of listed(['items'])) {
      if (itemIdPattern.test(name) && !installed.has(name) && !pending.has(name)) {
        fs.rmSync(store.path('items', name), { recursive: true, force: true });
      }
    }
  }
  try { prune(); } catch {}

  function writeDraft(session, { id, title, summary: description, sourceName, prompt, snippets, dependencies }) {
    requireThat(!draft(session), 'MATERIAL_DRAFT_PENDING', '已有一份草稿。请先在「素材库」加入或放弃它。');
    const entry = {
      version: 1, id, title, summary: description, sourceName,
      createdAt: new Date().toISOString(), promptFile: 'prompt.md',
      snippets: snippets.map(({ content, ...item }) => item),
      dependencies: dependencies.map(({ content, ...item }) => item),
    };
    try {
      store.write(itemPath(id, 'prompt.md'), prompt);
      for (const snippet of snippets) store.write(itemPath(id, 'snippets', snippet.filename), snippet.content);
      for (const dependency of dependencies) {
        if (dependency.content) store.write(itemPath(id, 'dependencies', dependency.filename), dependency.content);
      }
      store.writeJson(itemPath(id, 'index.json'), entry);
      store.writeJson(draftPath(session), id);
    } catch (error) {
      try { fs.rmSync(store.path(...itemPath(id)), { recursive: true, force: true }); } catch {}
      throw error;
    }
    return summary(entry);
  }

  function action(session, { action, id, enabled }) {
    itemId(id);
    const entries = catalog();
    const installed = entries.find(item => item.id === id);
    if (action === 'material-library-setting') {
      requireThat(installed && typeof enabled === 'boolean', 'BAD_MATERIAL_ACTION', '无法修改这份素材的启用状态。');
      if (installed.enabled !== enabled) {
        installed.enabled = enabled;
        store.writeJson(['catalog.json'], entries);
      }
      return { enabled };
    }
    if (action === 'material-library-delete') {
      requireThat(installed, 'MATERIAL_NOT_FOUND', '找不到这份已入库的素材。');
      store.writeJson(['catalog.json'], entries.filter(item => item.id !== id));
      try { fs.rmSync(store.path(...itemPath(id)), { recursive: true, force: true }); } catch {}
      return { deleted: true };
    }
    if (action === 'material-library-add' && installed) return { added: true };
    const pending = draft(session, entries);
    requireThat(pending?.id === id, 'MATERIAL_DRAFT_CHANGED', '这份素材草稿已更改，请刷新后再操作。');
    if (action === 'material-library-add') {
      requireThat(entries.length < MAX_ITEMS, 'MATERIAL_LIMIT', '素材库已达到 100 份的上限。请先删除不再使用的素材。');
      store.writeJson(['catalog.json'], [{ ...pending, enabled: true }, ...entries]);
      store.writeJson(draftPath(session), null);
      return { added: true };
    }
    requireThat(action === 'material-library-discard', 'BAD_MATERIAL_ACTION', '无法执行这个素材库操作。');
    store.writeJson(draftPath(session), null);
    try { fs.rmSync(store.path(...itemPath(id)), { recursive: true, force: true }); } catch {}
    return { discarded: true };
  }

  function text(id, kind, filename) {
    const parts = kind === 'prompt' ? itemPath(id, 'prompt.md') : itemPath(id, 'snippets', filename);
    const value = store.readText(parts, MAX_SNIPPET_BYTES);
    requireThat(value !== undefined, 'MATERIAL_NOT_FOUND', '找不到素材的提示词或源码片段。');
    return value;
  }

  function snippet(entry, snippetId) {
    const item = entry.snippets.find(value => value.id === snippetId);
    requireThat(item, 'MATERIAL_PART_NOT_FOUND', '找不到这个源码片段，请先查看索引。');
    return item;
  }

  function view(session, request) {
    const entries = catalog();
    if (request.kind === 'material-library') return { draft: draft(session, entries), entries };
    const id = itemId(request.id);
    requireThat(entries.some(item => item.id === id) || draft(session, entries)?.id === id,
      'MATERIAL_NOT_FOUND', '找不到可以预览的素材。');
    const entry = index(id);
    if (request.kind === 'material-library-detail') return { index: entry, prompt: text(id, 'prompt') };
    const part = snippet(entry, request.snippetId);
    return { source: text(id, 'snippet', part.filename) };
  }

  function decisions(session) {
    return store.readJson(decisionsPath(session), INDEX_BYTES) ?? {};
  }

  function enabledEntry(id) {
    const entry = saved(id);
    requireThat(entry.enabled, 'MATERIAL_DISABLED', '老师已停用这份素材。');
    return entry;
  }

  function getReference(session, id) {
    enabledEntry(id);
    requireThat(decisions(session)[id] === 'approved', 'MATERIAL_APPROVAL_REQUIRED', '请先推荐这份素材，请老师确认在本课件使用。');
    return index(id);
  }

  return {
    draft, writeDraft, action, view, enabledEntry, getReference,
    candidates(session) {
      const choices = decisions(session);
      return catalog().filter(item => item.enabled).map(item => ({
        id: item.id, title: item.title, summary: item.summary, kinds: item.kinds,
        decision: choices[item.id] ?? 'unasked',
      }));
    },
    decision(session, id) { return decisions(session)[id] ?? 'unasked'; },
    setDecision(session, id, decision) {
      enabledEntry(id);
      store.writeJson(decisionsPath(session), { ...decisions(session), [id]: decision });
    },
    prompt(entry) { return text(entry.id, 'prompt'); },
    snippet(entry, snippetId) {
      const part = snippet(entry, snippetId);
      return { part, source: text(entry.id, 'snippet', part.filename) };
    },
    dependency(entry, dependencyId) {
      const dependency = entry.dependencies.find(item => item.id === dependencyId);
      requireThat(dependency?.filename, 'MATERIAL_PART_NOT_FOUND', '这项依赖没有保存在素材库。请查看索引。');
      const content = store.read(itemPath(entry.id, 'dependencies', dependency.filename), MAX_DEPENDENCY_BYTES);
      requireThat(content, 'MATERIAL_PART_NOT_FOUND', '找不到已保存的依赖文件。');
      return { dependency, content };
    },
  };
}
