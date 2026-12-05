import { MATERIAL_KINDS, MATERIAL_LANGUAGES, materialTextChunk } from './material-extraction.js';
import { newId, PptError, requireThat, textField } from './store.js';

const schema = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = description => ({ type: 'string', description });
const choice = (values, description) => ({ type: 'string', enum: values, description });
const array = (items, description) => ({ type: 'array', items, description });
const offset = { type: 'integer', description: '上一页的 nextOffset，第一次读取省略。' };
const sourceId = str('从 ppt_material_sources 获得的附件编号。');
const materialId = str('从 ppt_material_list 获得的素材编号。');
const approvedLabel = '用于这套课件';
const declinedLabel = '暂不使用';

const snippet = schema({
  title: str('老师能看懂的片段名称。'),
  kind: choice(MATERIAL_KINDS, '设计用途：样式、动画、分镜、布局、交互或其他。'),
  language: choice(Object.keys(MATERIAL_LANGUAGES), '片段源码语言。Three.js 场景代码用 javascript。'),
  sourceId,
  begin: str('片段的准确起点，必须是文件中唯一出现的一小段原文。HTML 必填。'),
  through: str('紧随起点之后的准确终点。保存结果包含起点和终点。HTML 必填。'),
}, ['title', 'kind', 'language', 'sourceId']);

const dependency = schema({
  reference: str('源代码中实际使用的依赖名称、路径、包名或 URL。'),
  usage: str('这项依赖对复现效果的作用，以及可用的替代方式。'),
  sourceId: str('已随命令附上这个依赖时，填写它的附件编号。'),
}, ['reference', 'usage']);

function page(items, start = 0, limit) {
  requireThat(Number.isSafeInteger(start) && start >= 0, 'BAD_OFFSET', '素材读取位置无效。');
  const end = Math.min(start + limit, items.length);
  return { items: items.slice(start, end), nextOffset: end < items.length ? end : null };
}

function markdown(value) {
  return value.replace(/[\\`*_{}\[\]()<>#!|~]/g, '\\$&');
}

export function materialTools({ library, extraction, project, ask, isPptRoot }) {
  const confirming = new WeakSet();

  async function recommend(root, args, signal) {
    const { session } = root;
    const entry = library.enabledEntry(args.materialId);
    if (library.decision(session, entry.id) === 'approved') return { status: 'approved', materialId: entry.id };
    requireThat(!confirming.has(session), 'MATERIAL_CONFIRMATION_PENDING', '老师正在确认另一份素材。请等回答后再推荐。');
    const reason = textField(args.reason, 240, '推荐理由', true);
    const questionId = newId('ppt-material-choice');
    const question = '这套课件要参考「' + markdown(entry.title) + '」吗？';
    confirming.add(session);
    let response;
    try {
      response = await ask({ agent: root, signal, questions: [{
        id: questionId, question,
        detail: markdown(reason),
        options: [{ label: approvedLabel }, { label: declinedLabel }],
        intent: {
          kind: 'approval', approve: approvedLabel, reject: declinedLabel,
          display: {
            question: { zh: question, en: 'Use “' + entry.title + '” as a reference for this deck?' },
            approve: { zh: approvedLabel, en: 'Use in this deck' },
          },
        },
      }] });
    } catch (error) {
      if (error?.code === 'NO_PROVIDER') throw new PptError('MATERIAL_CONFIRMATION_UNAVAILABLE', '请在 DSH 界面打开这个会话，以便确认素材。');
      throw error;
    } finally {
      confirming.delete(session);
    }
    signal?.throwIfAborted();
    requireThat(isPptRoot(root), 'PPT_MODE', '请在当前 PPT 模式的课件会话确认使用素材。');
    const answer = response?.answers?.find(item => item.id === questionId);
    const selected = answer?.selected?.length === 1 && !answer.custom ? answer.selected[0] : null;
    if (selected !== approvedLabel && selected !== declinedLabel) return { status: 'cancelled', materialId: entry.id };
    const decision = selected === approvedLabel ? 'approved' : 'declined';
    library.setDecision(session, entry.id, decision);
    return { status: decision, materialId: entry.id };
  }

  function read(root, args) {
    const entry = library.getReference(root.session, args.materialId);
    switch (args.part) {
      case 'prompt': return { materialId: entry.id, ...materialTextChunk(library.prompt(entry), args.offset) };
      case 'index': {
        const sections = [
          ...entry.snippets.map(({ sourceId, filename, ...item }) => ({ ...item, type: 'snippet' })),
          ...entry.dependencies.map(item => ({ ...item, type: 'dependency' })),
        ];
        return { materialId: entry.id, sourceName: entry.sourceName, ...page(sections, args.offset, 2) };
      }
      case 'snippet': {
        const { part, source } = library.snippet(entry, args.partId);
        return { materialId: entry.id, snippetId: part.id, title: part.title, language: part.language,
          ...materialTextChunk(source, args.offset) };
      }
      case 'dependency': {
        const { dependency, content } = library.dependency(entry, args.partId);
        const current = project.load(root.session);
        const parts = ['source', 'materials', entry.id, dependency.filename];
        current.store.write(current.files(...parts), content);
        return { materialId: entry.id, reference: dependency.reference, relativePath: parts.join('/') };
      }
      default: throw new PptError('BAD_ARGS', '请选择要读取的提示词、索引、源码片段或已保存依赖。');
    }
  }

  return {
    extract: [
      ['ppt_material_sources', '列出 /extract-material 这一次提交的 HTML 和依赖附件。', schema({}),
        root => extraction.sources(root.session)],
      ['ppt_material_source_read', '分页读取本次附件的文字源码。只读源码，图片和模型列在依赖索引。',
        schema({ sourceId, offset, find: str('可选。从 offset 起查找准确的原文，直接读取首次匹配附近的源码。') }, ['sourceId']),
        (root, args, exec) => extraction.readSource(root.session, args, exec.signal)],
      ['ppt_material_draft', '从本次附件保存复现提示词、准确截取的源码及依赖索引，等待老师在「素材库」确认。',
        schema({
          title: str('简短的素材名，能体现可复用的设计。'),
          summary: str('用一两句白话介绍可参考的效果。'),
          prompt: str('老师或 Agent 可复现其设计的简明中文提示词，包含主要步骤、效果和边界。最多 8 KiB。'),
          snippets: array(snippet, '最多 12 个适合独立参考的真实片段。独立代码文件可省略起止标记。'),
          dependencies: array(dependency, '列出三方库、字体、图片、模型等复现所需依赖，最多 12 项。'),
        }, ['title', 'summary', 'prompt', 'snippets']),
        (root, args, exec) => extraction.stage(root.session, args, exec.signal)],
    ],
    reuse: [
      ['ppt_material_list', '浏览老师已启用的 HTML 素材简介、参考类型和本课件的确认状态。', schema({ offset }),
        (root, args) => page(library.candidates(root.session), args.offset, 3)],
      ['ppt_material_recommend', '向老师推荐一份启用的素材并确认是否用于本课件。只能由主 Agent 提问。',
        schema({ materialId, reason: str('用一句简单的话说清准备参考什么、对这节课有什么帮助。') }, ['materialId', 'reason']),
        (root, args, exec) => recommend(root, args, exec.signal)],
      ['ppt_material_read', '按需读取经老师确认的素材。先读 prompt 和 index，再取需要的代码片段或依赖。',
        schema({ materialId, part: choice(['prompt', 'index', 'snippet', 'dependency'], '要读取的内容。dependency 会把已保存依赖写入当前项目。'),
          partId: str('读取 snippet 或 dependency 时使用索引里的编号。'), offset }, ['materialId', 'part']), read],
    ],
  };
}
