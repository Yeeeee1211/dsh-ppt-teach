import { existsSync, readdirSync, realpathSync, renameSync } from 'node:fs';
import path from 'node:path';
import { createStore, requireThat } from './store.js';

// The composer's @file grammar: @path, @"path with spaces", and a quoted folder left open after its slash.
const MENTION = /(?<!\S)@(?:"([^"\r\n]+?)(?:"|(?<=\/)(?=\s|$))|([^\s"，。；：！？、”’]+))/gu;

export function splitFileMentions(text = '') {
  const references = [];
  const remaining = text.replace(MENTION, (mention, quoted, plain) => {
    const target = quoted ?? plain.replace(/[,.;:!?]+$/u, '');
    // "@someone" is not a file. Workspace files carry an extension, folders a trailing slash.
    if (!target.endsWith('/') && !/\.[^./\\\s]{1,10}$/u.test(target)) return mention;
    references.push(target);
    return '';
  });
  return { references, remaining };
}

export function fileMentions(text) {
  return splitFileMentions(text).references;
}

function topicName(text = '') {
  const firstLine = text.trimStart().split(/\r?\n/, 1)[0];
  const topic = text.match(/《([^》\r\n]+)》/u)?.[1] ?? firstLine;
  const clean = topic.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  return Array.from(clean).slice(0, 24).join('').trim();
}

function topicFromText(text = '') {
  const mention = fileMentions(text)[0];
  return topicName(text.replace(MENTION, ' ')) || (mention ? topicName(path.parse(mention.replace(/\/$/, '')).name) : '');
}

export function topicFromMessage(message) {
  const content = message.content ?? [];
  const text = content.filter(block => block.type === 'text').map(block => block.text).join('\n').slice(0, 16000);
  const attachment = content.find(block => (block.type === 'file' || block.type === 'image') && block.attachment?.name)?.attachment;
  return topicFromText(text) || (attachment ? topicName(path.parse(attachment.name).name) : '');
}

export function createProjectLocator(legacyDir) {
  const legacy = createStore(legacyDir);

  return (session, id, projection, firstTopic) => {
    if (existsSync(path.join(legacyDir, id))) return { store: legacy, folder: id };

    const cwd = session.header?.cwd;
    requireThat(typeof cwd === 'string' && path.isAbsolute(cwd), 'PPT_WORKSPACE', '请在工作区内新建 PPT 会话。');
    const workspace = realpathSync(cwd);
    const suffix = '-' + id.slice(-12);
    const matches = readdirSync(workspace, { withFileTypes: true }).filter(entry => {
      const name = entry.name.toLowerCase();
      return name.startsWith('ppt-') && name.endsWith(suffix);
    });
    requireThat(matches.length <= 1 && (!matches.length || matches[0].isDirectory()), 'PPT_WORKSPACE', '这个会话的课件目录有冲突。请检查工作区里的同号目录。');
    const store = createStore(workspace);
    const existing = matches[0]?.name;
    const fallback = 'PPT-课件' + suffix;
    const preferred = 'PPT-' + (topicFromText(projection.userTexts[0]?.text) || firstTopic || '课件') + suffix;
    // Skill searches and settings can precede the teacher's first course message.
    if (existing === fallback && preferred !== fallback && firstTopic
      && !projection.userTexts.length && !projection.materials.length) {
      const original = store.path(existing);
      const entries = readdirSync(original, { withFileTypes: true });
      if (entries.every(entry => entry.isFile() && ['Agent.md', 'project.json'].includes(entry.name))) {
        try {
          renameSync(original, store.path(preferred));
          return { store, folder: preferred };
        } catch (error) {
          if (!['EACCES', 'EBUSY', 'EPERM'].includes(error.code)) throw error;
        }
      }
    }
    return { store, folder: existing ?? preferred };
  };
}
