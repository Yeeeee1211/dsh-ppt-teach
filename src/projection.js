import { createHash } from 'node:crypto';
import { isMaterialExtractionMessage } from './material-extraction.js';
import { isSkillSearchMessage } from './skill-search.js';
import { isPageFixMessage } from './page-fixes.js';
import { isAssetMessage } from './asset-review.js';
import { fileMentions } from './workspace.js';

const allText = event => (event.data.content ?? [])
  .filter(block => block.type === 'text')
  .map(block => block.text)
  .join('\n');

const schema = {
  parse(value) {
    if (typeof value?.active !== 'boolean' || typeof value.subagent !== 'boolean' || !Number.isSafeInteger(value.revision) || !Number.isSafeInteger(value.start)
      || !Array.isArray(value.materials) || !Array.isArray(value.userTexts)) throw new Error('Invalid dsh-ppt projection');
    return value;
  },
};
const viewSchema = {
  parse(value) {
    if (!Number.isSafeInteger(value?.revision) || value.revision < 0 || typeof value.subagent !== 'boolean') throw new Error('Invalid dsh-ppt view');
    return value;
  },
};

export const pptProjection = {
  key: 'dsh-ppt',
  stateVersion: 5,
  stateSchema: schema,
  // DSH 0.3 records the initial preset on the header. Later selections (and
  // older logs that only have selection events) still take precedence.
  init: (header, start) => ({
    subagent: header?.origin === 'subagent',
    active: header?.agentPreset === 'dsh-ppt' && header.origin !== 'subagent',
    start, revision: 0, materials: [], userTexts: [], teamChoice: null,
  }),
  apply(state, event) {
    if (state.subagent) return state;
    if (event.type === 'agent-preset/selected') {
      const active = event.data.agentPreset === 'dsh-ppt';
      return active !== state.active ? { ...state, active, revision: event.seq + 1 } : state;
    }
    if (event.seq < state.start || !state.active) return state;
    if (event.type === 'user/message' && event.data.source?.kind === 'user'
      && !isSkillSearchMessage(event.data) && !isMaterialExtractionMessage(event.data)
      && !isPageFixMessage(event.data) && !isAssetMessage(event.data)) {
      const materials = new Map(state.materials.map(item => [item.id, item]));
      for (const block of event.data.content ?? []) {
        if ((block.type === 'file' || block.type === 'image') && typeof block.attachment?.attachmentId === 'string') {
          const ref = block.attachment;
          materials.set(ref.attachmentId, { id: ref.attachmentId, name: ref.name ?? '课堂参考图片', kind: block.type, bytes: ref.bytes });
        }
      }
      const full = allText(event);
      // Files the teacher picked with @ stay as plain text in the message. The agent reads them from the workspace.
      for (const target of fileMentions(full)) {
        const id = 'path-' + createHash('sha256').update(target).digest('hex').slice(0, 32);
        materials.set(id, { id, name: target, kind: target.endsWith('/') ? 'folder' : 'path', path: target });
      }
      const words = full.slice(0, 16000);
      return {
        ...state, revision: event.seq + 1, materials: [...materials.values()].slice(-40),
        userTexts: words ? [...state.userTexts, { seq: event.seq, text: words }].slice(-32) : state.userTexts,
      };
    }
    if (event.type === 'team/mode') return { ...state, teamChoice: event.data.enabled };
    // A finished search or fix sub-agent changes what the panel shows.
    if (event.type === 'user/message' && event.data.source?.kind === 'subagent-settled') return { ...state, revision: event.seq + 1 };
    if (['tool/result', 'command/done', 'turn/end'].includes(event.type)) return { ...state, revision: event.seq + 1 };
    return state;
  },
  wire: { viewSchema, view: ({ revision, subagent }) => ({ revision, subagent }), summary: false },
};
