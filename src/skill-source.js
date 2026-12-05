import { createHash } from 'node:crypto';
import { isRecord, PptError, requireThat, textField } from './store.js';

const GITHUB = 'github.com';
const RAW_GITHUB = 'raw.githubusercontent.com';
const MAX_SOURCE_BYTES = 96 * 1024;
const OWNER = /^[a-z0-9][a-z0-9-]{0,38}$/i;
const REPOSITORY = /^[a-z0-9_.-]{1,100}$/i;

export function githubSkillSource(value) {
  const invalid = '请提供公开 GitHub 仓库、技能目录或 SKILL.md 文件的 HTTPS 链接。';
  requireThat(typeof value === 'string' && value.length <= 512, 'SKILL_SOURCE_URL', invalid);
  let url, parts;
  try {
    url = new URL(value.trim());
    parts = url.pathname.replace(/^\/|\/$/g, '').split('/').map(decodeURIComponent);
  } catch {
    throw new PptError('SKILL_SOURCE_URL', invalid);
  }
  requireThat(url.protocol === 'https:' && !url.username && !url.password && !url.port
    && [GITHUB, RAW_GITHUB].includes(url.hostname), 'SKILL_SOURCE_URL', invalid);
  const [owner, repo, ...location] = parts;
  requireThat(OWNER.test(owner ?? '') && REPOSITORY.test(repo ?? '')
    && parts.every(part => part && part !== '.' && part !== '..' && !/[\\/%\u0000-\u0020\u007f]/.test(part)),
  'SKILL_SOURCE_URL', invalid);

  let file = location;
  if (url.hostname === GITHUB) {
    const [type, ...tail] = location;
    if (type === undefined) file = ['HEAD', 'SKILL.md'];
    else if (type === 'tree') file = [...tail, 'SKILL.md'];
    else {
      requireThat(type === 'blob', 'SKILL_SOURCE_URL', invalid);
      file = tail;
    }
  }
  requireThat(file.length >= 2 && file.at(-1) === 'SKILL.md', 'SKILL_SOURCE_URL', invalid);
  const repository = owner.toLowerCase() + '/' + repo.toLowerCase();
  const suffix = file.map(encodeURIComponent).join('/');
  const source = 'https://' + GITHUB + '/' + repository + '/blob/' + suffix;
  requireThat(source.length <= 512, 'SKILL_SOURCE_URL', invalid);
  const id = 'imported-' + createHash('sha256').update(source).digest('hex').slice(0, 20);
  return { id, source, rawUrl: 'https://' + RAW_GITHUB + '/' + repository + '/' + suffix };
}

async function fetchPublicText(url, signal) {
  const timeout = AbortSignal.timeout(15000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const response = await fetch(url, { redirect: 'error', signal: requestSignal });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    // Rate limits and server errors call for a later retry, not a different link.
    requireThat(response.status !== 403 && response.status !== 429 && response.status < 500,
      'SKILL_SOURCE_BUSY', '来源网站暂时无法访问（HTTP ' + response.status + '）。请稍后重试。');
    return undefined;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      requireThat(size <= MAX_SOURCE_BYTES, 'SKILL_SOURCE_LIMIT', '技能来源返回的内容太长。');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks, size);
}

export async function discoverSkills(query, signal) {
  const keywords = textField(query, 120, '技能关键词', true);
  requireThat(keywords.length >= 2, 'SKILL_QUERY', '请提供至少两个字的公开设计关键词。');
  const url = new URL('https://www.skills.sh/api/search');
  url.searchParams.set('q', keywords);
  url.searchParams.set('limit', '8');
  try {
    const data = await fetchPublicText(url, signal);
    const results = data && JSON.parse(data.toString('utf8')).skills;
    if (!Array.isArray(results)) throw new Error('Skills search returned no catalog');
    const matches = [];
    for (const item of results.slice(0, 8)) {
      if (!isRecord(item) || typeof item.source !== 'string') continue;
      const [owner, repo, extra] = item.source.split('/');
      const skill = item.skillId;
      if (extra !== undefined || !OWNER.test(owner) || !REPOSITORY.test(repo ?? '') || /^\.{1,2}$/.test(repo)
        || typeof skill !== 'string' || !/^[a-z0-9][a-z0-9_.-]{0,79}$/i.test(skill)) continue;
      const repository = owner + '/' + repo;
      matches.push({ skill, repository: 'https://' + GITHUB + '/' + repository,
        listing: 'https://skills.sh/' + repository + '/' + skill,
        installs: Number.isSafeInteger(item.installs) && item.installs >= 0 ? item.installs : null });
    }
    return { matches };
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof PptError) throw error;
    throw new PptError('SKILL_SEARCH_UNAVAILABLE', '暂时无法查询 Skills 目录。请用公开网页搜索，或提供 GitHub 技能链接。');
  }
}

export async function fetchGithubSkill(link, signal) {
  try {
    const body = await fetchPublicText(link.rawUrl, signal);
    requireThat(body, 'SKILL_SOURCE_MISSING', '无法读取这个 GitHub 技能。请检查公开仓库中的 SKILL.md 文件链接。');
    let decoded;
    try {
      decoded = new TextDecoder('utf-8', { fatal: true }).decode(body);
    } catch {
      throw new PptError('SKILL_SOURCE_FORMAT', '来源不是 UTF-8 编码的文本技能文件。');
    }
    requireThat(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(decoded), 'SKILL_SOURCE_FORMAT', '来源不是有效的文本技能文件。');
    const metadata = decoded.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n/)?.[1];
    requireThat(metadata && /^name\s*:/m.test(metadata) && /^description\s*:/m.test(metadata),
      'SKILL_SOURCE_FORMAT', '来源缺少 SKILL.md 所需的名称和说明。');
    return { ...link, content: decoded, sourceHash: createHash('sha256').update(body).digest('hex') };
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof PptError) throw error;
    throw new PptError('SKILL_SOURCE_UNAVAILABLE', '暂时无法从 GitHub 读取技能。请检查网络后重试。');
  }
}
