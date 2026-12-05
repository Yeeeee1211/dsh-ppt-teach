import { readFileSync, readdirSync } from 'node:fs';
import { createStore, requireThat, textField } from './store.js';
import { githubSkillSource } from './skill-source.js';

const MAX_SKILL_BYTES = 6000;
const IMPORTS = 'design-skills';
const IMPORTED_ID = /^imported-[a-f0-9]{20}$/;
const PACKAGE_HEADER = /^---\r?\nname: (imported-[a-f0-9]{20})\r?\ndescription: ([^\r\n]+)\r?\nmetadata:\r?\n  title: ([^\r\n]+)\r?\n  source: ([^\r\n]+)\r?\n  source-sha256: "([a-f0-9]{64})"\r?\n---\r?\n\r?\n/;

export const mainSkill = {
  id: 'html-slide-design',
  title: 'HTML 课件设计',
  summary: '统筹整套课件的版式、图解、动画、互动和投影可读性。',
};

export const informationTechnologySkill = {
  id: 'information-technology',
  title: '信息技术',
  summary: '用代码卡片、流程图和分步演示讲清算法、程序与数字系统。',
};

const subskills = [
  ['frontend-slides', '课件版式与视觉节奏'],
  ['slide-diagrams', '单页图解'],
  ['animations', '教学动画与交互'],
  ['classroom-interaction', '单页课堂互动'],
  ['web-design-guidelines', '课件可读性检查'],
];

export function skillEnabled(state, id) {
  return id === mainSkill.id ? !state.disabledSkills?.includes(id) : Boolean(state.enabledSkills?.includes(id));
}

export function skillCatalog(state, imported = []) {
  return [mainSkill, informationTechnologySkill, ...imported].map(skill => ({ ...skill, enabled: skillEnabled(state, skill.id) }));
}

export function skillOwner(id) {
  if (id === mainSkill.id || subskills.some(([key]) => key === id)) return mainSkill.id;
  return id;
}

export function readSkill(id) {
  const topLevel = [mainSkill, informationTechnologySkill].find(skill => skill.id === id);
  const title = topLevel?.title ?? subskills.find(([key]) => key === id)?.[1];
  requireThat(title, 'SKILL_NOT_FOUND', '找不到这个内置设计技能。');
  const source = readFileSync(new URL('../skills/' + id + '/SKILL.md', import.meta.url), 'utf8');
  requireThat(Buffer.byteLength(source) <= MAX_SKILL_BYTES, 'SKILL_TOO_LARGE', '内置设计技能超过读取上限。');
  return { id, title, content: source.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '') };
}

export function skillSummary({ id, title, summary, source }) {
  return { id, title, summary, ...(source ? { source } : {}) };
}

function skillText(value, limit, label) {
  const safe = textField(value, limit, label, true);
  requireThat(!/[\u0000-\u001f\u007f]/.test(safe), 'SKILL_TEXT', label + '请使用一行文字。');
  return safe;
}

export function compileSkill(candidate, { id, source, sourceHash }) {
  const title = skillText(candidate.title, 60, '技能名称');
  const summary = skillText(candidate.summary, 180, '技能说明');
  const content = textField(candidate.content, MAX_SKILL_BYTES, '课件设计说明', true).replace(/\r\n/g, '\n');
  requireThat(Buffer.byteLength(content) <= MAX_SKILL_BYTES && Buffer.byteLength(JSON.stringify({ id, title, content, source })) <= 8150,
    'SKILL_TOO_LARGE', '封装后的技能内容过长。请缩短说明和示例。');
  requireThat(!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(content) && !/^---\n/.test(content),
    'SKILL_FORMAT', '请提交独立的课件设计说明和示例。');
  return { id, title, summary, source, sourceHash, content };
}

export function createSkillLibrary(outputDir) {
  const store = createStore(outputDir);
  const files = id => [IMPORTS, id, 'SKILL.md'];

  function read(id) {
    if (typeof id !== 'string' || !IMPORTED_ID.test(id)) return undefined;
    const file = store.readText(files(id), 8192);
    if (file === undefined) return undefined;
    const header = PACKAGE_HEADER.exec(file);
    requireThat(header?.[1] === id, 'SKILL_FORMAT', '已保存的设计技能格式不正确。');
    const [, , summary, title, source, sourceHash] = header;
    const link = githubSkillSource(JSON.parse(source));
    requireThat(link.id === id, 'SKILL_FORMAT', '已保存的设计技能来源不一致。');
    return compileSkill({ title: JSON.parse(title), summary: JSON.parse(summary), content: file.slice(header[0].length) },
      { id, source: link.source, sourceHash });
  }

  function list() {
    let entries;
    try {
      entries = readdirSync(store.path(IMPORTS), { withFileTypes: true });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return [];
    }
    const skills = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || !IMPORTED_ID.test(entry.name)) continue;
      const skill = read(entry.name);
      if (skill) skills.push(skillSummary(skill));
    }
    return skills.sort((a, b) => a.title.localeCompare(b.title, 'zh'));
  }

  function install(skill) {
    const previous = read(skill.id);
    if (previous) {
      requireThat(previous.content === skill.content && previous.sourceHash === skill.sourceHash
        && previous.title === skill.title && previous.summary === skill.summary,
      'SKILL_EXISTS', '这项来源已由另一个课件加入。请在「设计技能」查看后启用。');
      return false;
    }
    store.write(files(skill.id), [
      '---', 'name: ' + skill.id, 'description: ' + JSON.stringify(skill.summary), 'metadata:',
      '  title: ' + JSON.stringify(skill.title), '  source: ' + JSON.stringify(skill.source),
      '  source-sha256: ' + JSON.stringify(skill.sourceHash), '---', '', skill.content, '',
    ].join('\n'));
    return true;
  }

  return { list, read, install };
}
