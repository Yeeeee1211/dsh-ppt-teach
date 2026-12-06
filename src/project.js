import { createHash } from 'node:crypto';
import { isRecord, newId, PptError, requireThat, textField, validId } from './store.js';
import { createDeck, renderDeckHtml, renderSlideSvg, validateSlide } from './deck.js';
import { CODE_PARTS, MAX_CODE_BYTES, renderSlideDocument } from './html-slide.js';
import { sanitizeSvg, validateAssetName } from './svg.js';
import { sketchSummary, sketchSvg, validateSketch } from './sketch.js';
import { createSkillLibrary, mainSkill, readSkill, skillCatalog, skillEnabled, skillOwner, skillSummary } from './skills.js';
import { nextFixName, normalizeSubagentState, researchStatus, researchView, subagentDraftState } from './research.js';
import { createProjectLocator } from './workspace.js';

const STATE_BYTES = 4 * 1024 * 1024;
const DECK_BYTES = 16 * 1024 * 1024;
const RULES_BYTES = 32 * 1024;
const IMAGE_BYTES = 4 * 1024 * 1024;
const SOURCE_EXTENSIONS = { html: /\.html?$/i, css: /\.css$/i, javascript: /\.(?:js|mjs)$/i };
const HASH = value => createHash('sha256').update(value).digest('hex');
const INITIAL_RULES = '# 课件全局规则\n\n暂无全局规则。\n';

function phase(state, deck) {
  if (!state.materialsReady) return 'materials';
  if (state.brief?.status !== 'approved') return state.brief?.status === 'pending' ? 'brief' : 'interview';
  if (deck === null && (!state.assets.length || state.assets.some(asset => ['pending', 'revise'].includes(asset.status)))) return 'assets';
  if (state.publishedRevision === null) return 'draft';
  if (state.round !== null) return 'revision';
  if (state.ruleChange !== null) return 'rules';
  return state.finalRevision === deck?.revision ? 'final' : 'review';
}

function ensureReady(ok, message) {
  requireThat(ok, 'PPT_STAGE', message);
}

function distinctIds(values, label, limit, empty = false) {
  requireThat(Array.isArray(values) && values.length <= limit && (empty || values.length > 0), 'BAD_SELECTION', label + '数量不正确。');
  const ids = [...new Set(values.map(value => validId(value, label)))];
  requireThat(ids.length === values.length, 'BAD_SELECTION', label + '包含重复项。');
  return ids;
}

function draftState(sessionId) {
  return {
    version: 1, sessionId, revision: 0, materialsReady: false, references: [],
    brief: null, assets: [], sketches: [], deckId: null, publishedRevision: null,
    approvals: {}, round: null, ruleChange: null, finalRevision: null, teamInitialized: false,
    disabledSkills: [], enabledSkills: [], boardRequest: null, ...subagentDraftState(),
  };
}

function receivedMaterials(project) {
  return [...project.projection.materials, ...project.state.references];
}

function normalizeRules(rules) {
  requireThat(Array.isArray(rules) && rules.length <= 30, 'BAD_RULES', '全局规则最多 30 条。');
  return rules.map(rule => textField(rule, 320, '全局规则', true));
}

function ruleDocument(rules) {
  return rules.length ? '# 课件全局规则\n\n' + rules.map(rule => '- ' + rule.replace(/\r?\n/g, '\n  ')).join('\n') + '\n' : INITIAL_RULES;
}

export function createProjects(config, stateOfSession) {
  const locateProject = createProjectLocator(config.outputDir);
  const skillLibrary = createSkillLibrary(config.outputDir);

  function projectId(session) {
    requireThat(typeof session?.id === 'string' && session.id.length <= 250, 'BAD_SESSION', '找不到 PPT 会话。');
    return 'project-' + HASH(session.id).slice(0, 32);
  }

  function load(session, { initialize = true, firstTopic } = {}) {
    const id = projectId(session);
    const projection = stateOfSession(session);
    const { store, folder } = locateProject(session, id, projection, firstTopic);
    const files = (...parts) => [folder, ...parts];
    const state = store.readJson(files('project.json'), STATE_BYTES) ?? draftState(session.id);
    requireThat(state.version === 1 && state.sessionId === session.id, 'BAD_PROJECT', '课件项目记录无法读取。');
    normalizeSubagentState(state);
    const rulesFile = files('Agent.md');
    const storedRules = store.readText(rulesFile, RULES_BYTES);
    if (storedRules === undefined && initialize) store.write(rulesFile, INITIAL_RULES);
    const source = state.deckId === null ? null : store.readJson(files('decks', validId(state.deckId) + '.json'), DECK_BYTES);
    requireThat(source !== undefined, 'DECK_NOT_FOUND', '找不到已保存的课件文件。');
    let deck = null;
    if (source) {
      requireThat(source.version === 1 && source.deckId === state.deckId && Array.isArray(source.slides)
        && source.slides.length <= config.maxDeckSlides && Number.isSafeInteger(source.revision), 'BAD_DECK', '已保存的课件数据不正确。');
      // Revalidate the saved page data before building a preview or offline file.
      requireThat(['default', 'paper', 'board'].includes(source.theme) && source.aspect === '16:9', 'BAD_DECK', '课件主题或尺寸不正确。');
      const assets = new Set(state.assets.filter(asset => asset.status === 'approved').map(asset => asset.id));
      const sketches = new Set(state.sketches.map(item => item.id));
      deck = {
        version: 1, deckId: source.deckId, title: textField(source.title, 120, '课件标题', true),
        theme: source.theme, aspect: source.aspect, updatedAt: String(source.updatedAt ?? ''), revision: source.revision,
        slides: source.slides.map(slide => {
          requireThat(isRecord(slide) && Number.isSafeInteger(slide.revision) && slide.revision > 0, 'BAD_SLIDE', '已保存的页面版本不正确。');
          return { ...validateSlide(slide, { approvedAssets: assets, sketchIds: sketches }), id: validId(slide.id), revision: slide.revision };
        }),
      };
    }
    return {
      id, store, files, state, deck, rules: storedRules ?? INITIAL_RULES, session, projection,
      directory: store.path(folder),
      initialized: initialize || storedRules !== undefined,
    };
  }

  function save(project) {
    project.state.revision += 1;
    project.store.writeJson(project.files('project.json'), project.state);
  }

  function approvedAssets(project) {
    return new Set(project.state.assets.filter(asset => asset.status === 'approved').map(asset => asset.id));
  }

  function readAsset(project, id, includePending = false) {
    validId(id);
    requireThat(project.state.assets.some(asset => asset.id === id && (includePending || asset.status === 'approved')), 'ASSET_NOT_FOUND', '找不到可用的会话素材。');
    const source = project.store.readText(project.files('assets', id + '.svg'), config.maxSvgBytes);
    requireThat(source !== undefined, 'ASSET_NOT_FOUND', '素材文件缺失。');
    // Revalidate local files to keep the renderer safe after external edits.
    return sanitizeSvg(source, config.maxSvgBytes);
  }

  function writeDeck(project) {
    project.deck.updatedAt = new Date().toISOString();
    requireThat(Buffer.byteLength(JSON.stringify(project.deck, null, 2)) <= DECK_BYTES - 1, 'DECK_LIMIT', '课件数据超过保存上限。请精简页面。');
    return project.store.writeJson(project.files('decks', project.deck.deckId + '.json'), project.deck);
  }

  function getDeck(project, id) {
    requireThat(project.deck && project.deck.deckId === validId(id, '课件编号'), 'DECK_NOT_FOUND', '这个课件不在当前会话。');
    return project.deck;
  }

  function page(project, id) {
    const result = project.deck?.slides.find(slide => slide.id === validId(id, '页面编号'));
    requireThat(result, 'PAGE_NOT_FOUND', '这个页面已移除或属于另一个项目。');
    return result;
  }

  function requirePageRevision(project, id, revision) {
    const result = page(project, id);
    requireThat(result.revision === revision, 'PAGE_CHANGED', '这一页有新版本。请查看新版后继续。');
    return result;
  }

  function reviewable(project) {
    ensureReady(project.deck && project.state.publishedRevision === project.deck.revision, '先打开最新审阅稿。');
    ensureReady(project.state.round === null, 'DeepSeek 正在处理本轮意见。请等新版课件。');
  }

  function finalFile(project) {
    return project.files('decks', project.deck.deckId + '-final.html');
  }

  function finalizeIfReady(project) {
    const { deck, state } = project;
    if (!deck || !deck.slides.length || state.round || state.ruleChange
      || state.publishedRevision !== deck.revision
      || !deck.slides.every(slide => state.approvals[slide.id] === slide.revision)) return false;
    project.store.write(finalFile(project), renderDeckHtml(deck, id => readAsset(project, id), 'final'));
    state.finalRevision = deck.revision;
    return true;
  }

  function setRuleFile(project, rules) {
    const data = ruleDocument(rules);
    requireThat(Buffer.byteLength(data) <= RULES_BYTES, 'BAD_RULES', '全局规则超过文件大小上限。');
    project.store.write(project.files('Agent.md'), data);
    project.rules = data;
  }

  function metadata(project) {
    const { deck, state } = project;
    return {
      stage: phase(state, deck),
      revision: state.revision,
      materials: receivedMaterials(project),
      brief: state.brief,
      skills: skillCatalog(state, skillLibrary.list()),
      assets: state.assets.map(asset => ({ ...asset })),
      boardRequest: state.boardRequest ?? null,
      research: researchView(state),
      deck: deck && {
        id: deck.deckId, title: deck.title, revision: deck.revision,
        published: state.publishedRevision === deck.revision,
        slides: deck.slides.map((slide, idx) => ({
          id: slide.id, title: slide.title, number: idx + 1, revision: slide.revision,
          approved: state.approvals[slide.id] === slide.revision, interactive: Boolean(slide.presentation),
        })),
      },
      reviewRound: state.round && { id: state.round.id, pages: state.round.pages },
      ruleChange: state.ruleChange,
      final: deck && state.finalRevision === deck.revision && !state.round && !state.ruleChange
        ? { path: project.store.path(...finalFile(project)), name: deck.deckId + '.html' } : null,
      rulesPath: project.store.path(...project.files('Agent.md')),
      limits: { maxStrokes: config.maxStrokes, maxSketchBytes: config.maxSketchBytes },
    };
  }

  function readView(session, request) {
    const project = load(session, { initialize: false });
    switch (request.kind) {
      case 'snapshot': return metadata(project);
      case 'skill': {
        const imported = skillLibrary.read(request.id);
        if (imported) return { ...skillSummary(imported), content: imported.content };
        requireThat(skillCatalog(project.state).some(skill => skill.id === request.id), 'SKILL_NOT_FOUND', '找不到这项设计技能。');
        return readSkill(request.id);
      }
      case 'asset': return { svg: readAsset(project, request.id, true) };
      case 'research': return researchView(project.state);
      case 'slide': {
        const { deck, state } = project;
        ensureReady(deck && state.publishedRevision !== null, '课件审阅稿还在制作。');
        const slide = requirePageRevision(project, request.id, request.revision);
        const asset = id => readAsset(project, id);
        return slide.presentation ? { html: renderSlideDocument(slide.presentation, asset, { preview: true }) }
          : { svg: renderSlideSvg(deck, slide, asset) };
      }
      case 'final': {
        const snapshot = metadata(project);
        ensureReady(snapshot.final, '所有页面通过审核后即可下载定稿。');
        const html = project.store.readText(finalFile(project), 32 * 1024 * 1024);
        requireThat(html !== undefined, 'FINAL_NOT_FOUND', '找不到定稿文件。');
        return { name: snapshot.final.name, html };
      }
      default: throw new PptError('BAD_ACTION', '无法读取这个课件视图。');
    }
  }

  function beginRound(project, pages, sketches, note, scope) {
    const { deck, state } = project;
    const round = { id: newId('round'), pages, sketches, note, seen: [] };
    if (scope === 'unapproved') {
      round.scope = scope;
      round.pageRevisions = Object.fromEntries(deck.slides.filter(slide => pages.includes(slide.id))
        .map(slide => [slide.id, slide.revision]));
    }
    state.round = round;
    state.finalRevision = null;
    for (const id of pages) delete state.approvals[id];
  }

  function teacherAction(session, request) {
    const project = load(session);
    const { state, deck } = project;
    let wake;
    switch (request.action) {
      case 'skill-setting': {
        const skill = skillCatalog(state).find(skill => skill.id === request.id) ?? skillLibrary.read(request.id);
        requireThat(skill, 'SKILL_NOT_FOUND', '找不到这项设计技能。');
        requireThat(typeof request.enabled === 'boolean', 'BAD_ACTION', '技能开关选项无效。');
        if (request.enabled === skillEnabled(state, skill.id)) return { stage: phase(state, deck) };
        const settings = skill.id === mainSkill.id ? 'disabledSkills' : 'enabledSkills';
        const ids = new Set(state[settings] ?? []);
        if (request.enabled === (settings === 'enabledSkills')) ids.add(skill.id);
        else ids.delete(skill.id);
        state[settings] = [...ids];
        break;
      }
      case 'research-setting':
        requireThat(typeof request.enabled === 'boolean', 'BAD_ACTION', '搜索子 Agent 开关选项无效。');
        if (request.enabled === state.research.enabled) return { stage: phase(state, deck) };
        state.research.enabled = request.enabled;
        break;
      case 'materials-ready':
        if (state.materialsReady) return { stage: phase(state, deck) };
        ensureReady(receivedMaterials(project).length > 0, '请先提交至少一份教学资料，或发一段具体的教学要点。');
        state.materialsReady = true;
        wake = '资料已齐。请逐题向我了解制作需求。';
        break;
      case 'brief-review': {
        const brief = state.brief;
        ensureReady(brief?.status === 'pending' && brief.id === request.id, '制作简报已有变化，请打开当前版本。');
        if (request.decision === 'approve') {
          setRuleFile(project, brief.rules);
          brief.status = 'approved';
          wake = '制作简报已确认。请按简报先生成并提交 SVG 素材审核。';
        } else {
          requireThat(request.decision === 'revise', 'BAD_ACTION', '简报审核选项不正确。');
          brief.status = 'revise';
          brief.feedback = textField(request.note ?? '', 1500, '简报意见');
          wake = '我对制作简报有调整，请读取我的反馈。有不确定的地方请主动问我。';
        }
        break;
      }
      case 'asset-review': {
        const asset = state.assets.find(asset => asset.id === validId(request.id));
        ensureReady(asset && (asset.status === 'pending' || asset.status === 'revise'), '这张素材已处理。');
        requireThat(['approve', 'revise', 'discard'].includes(request.decision), 'BAD_ACTION', '素材审核选项不正确。');
        asset.status = { approve: 'approved', revise: 'revise', discard: 'discarded' }[request.decision];
        if (request.decision === 'revise') {
          asset.feedback = textField(request.note ?? '', 1000, '素材修改意见');
          wake = '有一张 SVG 素材已退回。请读取素材审核意见，有疑问先问我。';
        } else if (!deck && !state.assets.some(asset => ['pending', 'revise'].includes(asset.status))) {
          wake = '首批 SVG 已逐张审核。请用通过的素材生成课件初版。';
        }
        break;
      }
      case 'submit-review': {
        reviewable(project);
        const scope = request.scope;
        requireThat(scope === undefined || scope === 'unapproved', 'BAD_SELECTION', '请选择本轮要修改的页面范围。');
        if (request.deckRevision !== undefined) requireThat(request.deckRevision === deck.revision, 'DECK_CHANGED', '课件已更新，请在新版提交审核。');
        const ids = distinctIds(request.sketchIds ?? [], '草图编号', config.maxDeckSlides * 2, true);
        const note = textField(request.note ?? '', 2500, '整套课件备注');
        const sketches = ids.map(id => {
          const sketch = state.sketches.find(item => item.id === id);
          requireThat(sketch?.pageId, 'SKETCH_NOT_FOUND', '这张草图还未保存到相应页面。');
          requirePageRevision(project, sketch.pageId, sketch.pageRevision);
          return sketch;
        });
        const unapproved = scope === 'unapproved';
        const target = unapproved ? deck.slides.filter(slide => state.approvals[slide.id] !== slide.revision) : deck.slides;
        const pages = unapproved || note ? target.map(slide => slide.id) : [...new Set(sketches.map(sketch => sketch.pageId))];
        ensureReady(pages.length > 0, unapproved ? '当前没有未通过的页面。' : '先圈画一处，或写一条备注。');
        requireThat(sketches.every(sketch => pages.includes(sketch.pageId)), 'PAGE_CHANGED', '有批注所在页已通过，请重新核对提交范围。');
        beginRound(project, pages, ids, note, scope);
        wake = unapproved
          ? '请一起复查本轮所有未通过页。有圈画或备注的页按教师意见修改，其余页按确认的简报和规则检查。'
          : '我已提交本轮审阅。请读取实际批注图、草图和备注，在圈画范围内修改。有不清楚的地方先问我。';
        break;
      }
      case 'rule-scope': {
        reviewable(project);
        ensureReady(state.ruleChange?.id === request.id, '全局规则有更新。请核对新的修改范围。');
        const selected = distinctIds(request.pages, '页面编号', config.maxDeckSlides, true);
        selected.forEach(id => page(project, id));
        state.ruleChange = null;
        if (selected.length) {
          beginRound(project, selected, [], '教师已确认将最新 Agent.md 的全局规则应用到所选页面。');
          wake = '我确认了全局规则要修改的页面。请按 Agent.md 修改这些页面。';
        } else {
          finalizeIfReady(project);
        }
        break;
      }
      case 'approve-pages': {
        reviewable(project);
        ensureReady(Array.isArray(request.pages) && request.pages.length > 0 && request.pages.length <= config.maxDeckSlides, '请先选择审阅通过的页面。');
        for (const item of request.pages) {
          requireThat(isRecord(item), 'BAD_SELECTION', '页面选择无效。');
          const slide = requirePageRevision(project, item.id, item.revision);
          state.approvals[slide.id] = slide.revision;
        }
        finalizeIfReady(project);
        break;
      }
      default: throw new PptError('BAD_ACTION', '这个课件操作不可用。');
    }
    save(project);
    return { stage: phase(state, deck), ...(wake ? { wake } : {}) };
  }

  function commitSketch(session, request, blob, ref) {
    const project = load(session);
    const { deck, state } = project;
    const id = validId(request.sketchId, '草图编号');
    const mode = request.mode;
    requireThat(['overlay', 'board'].includes(mode), 'BAD_SKETCH', '画板类型无效。');
    requireThat(request.client === 'canvas-v1', 'BAD_SKETCH', '画板版本无效。');
    const pageId = request.pageId ?? null;
    const pageRevision = request.pageRevision ?? null;
    if (pageId) requirePageRevision(project, pageId, pageRevision);
    else requireThat(mode === 'board', 'BAD_SKETCH', '请选择要批注的页面。');
    requireThat(blob.byteLength > 24 && blob.byteLength <= IMAGE_BYTES, 'BAD_IMAGE', '画板图片大小不正确。');
    requireThat(Buffer.from(blob.subarray(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'BAD_IMAGE', '请提交 PNG 画板图片。');
    const data = validateSketch(request.sketch, config, approvedAssets(project));
    const receipt = HASH(JSON.stringify({ data, pageId, pageRevision, mode, hash: HASH(blob) }));
    const existing = state.sketches.find(item => item.id === id);
    if (existing) {
      requireThat(existing.receipt === receipt, 'DUPLICATE_SKETCH', '这张草图已提交。请使用新的草图编号。');
      return { sketchId: id, summary: existing.summary, pageId };
    }
    requireThat(state.sketches.length < 1000, 'SKETCH_LIMIT', '当前项目已保存 1000 张草图。');
    const summary = sketchSummary(data);
    const createdAt = new Date().toISOString();
    project.store.write(project.files('sketches', id + '.png'), blob);
    project.store.write(project.files('sketches', id + '.svg'), sketchSvg(data, assetId => readAsset(project, assetId)));
    project.store.writeJson(project.files('sketches', id + '.json'), {
      ...data, sketchId: id, createdAt, pageId, pageRevision, mode,
      frames: [{ id: 'f1', x: 0, y: 0, w: 1280, h: 720, label: pageId ? page(project, pageId).title : '草图' }],
    });
    state.sketches.push({ id, createdAt, pageId, pageRevision, mode, receipt, image: ref, summary });
    if (!pageId && mode === 'board') state.boardRequest = null;
    save(project);
    return { sketchId: id, summary, pageId, deckId: deck?.deckId ?? null };
  }

  function describeSketch(project, args) {
    const { state } = project;
    const item = args.sketchId === undefined ? state.sketches.at(-1) : state.sketches.find(entry => entry.id === validId(args.sketchId));
    requireThat(item, 'SKETCH_NOT_FOUND', '当前会话里没有这张草图。');
    const file = project.files('sketches', item.id + '.json');
    const data = project.store.readJson(file, config.maxSketchBytes * 8);
    requireThat(data, 'SKETCH_NOT_FOUND', '找不到已提交的草图文件。');
    const offset = args.regionOffset ?? 0;
    requireThat(Number.isSafeInteger(offset) && offset >= 0 && offset <= data.regions.length, 'BAD_OFFSET', '局部备注位置无效。');
    const result = {
      sketchId: item.id, pageId: item.pageId, pageRevision: item.pageRevision, mode: item.mode,
      summary: item.summary, note: offset === 0 ? data.note : '',
      regions: [], truncated: false, nextRegionOffset: null,
      path: project.store.path(...file), svgPath: project.store.path(...project.files('sketches', item.id + '.svg')),
      pngPath: project.store.path(...project.files('sketches', item.id + '.png')), image: item.image,
    };
    for (let i = offset; i < data.regions.length; i++) {
      const region = { marker: i + 1, note: data.regions[i].note };
      if (Buffer.byteLength(JSON.stringify(result)) + Buffer.byteLength(JSON.stringify(region)) > 7900) {
        result.truncated = true;
        result.nextRegionOffset = i;
        break;
      }
      result.regions.push(region);
    }
    return result;
  }

  function recordReference(project, args) {
    ensureReady(!project.state.materialsReady, '参考资料已经确认。');
    const excerpt = textField(args.excerpt, 600, '教学资料摘录', true);
    requireThat(excerpt.length >= 8, 'BAD_REFERENCE', '请摘录一段具体的教学内容。');
    const name = textField(args.name, 100, '资料名称', true);
    const sourced = project.projection.userTexts.findLast(entry => entry.text.includes(excerpt));
    requireThat(sourced, 'BAD_REFERENCE', '摘录必须原样来自该会话中教师发送的文字。');
    const id = 'text-' + HASH(excerpt).slice(0, 24);
    if (!project.state.references.some(item => item.id === id)) {
      requireThat(project.state.references.length < 30, 'REFERENCE_LIMIT', '最多登记 30 项粘贴资料。');
      project.state.references.push({ id, name, kind: 'text', seq: sourced.seq });
      save(project);
    }
    return { id, name };
  }

  function requestBoard(project, args) {
    const note = textField(args.note, 300, '请教师画什么', true);
    if (project.state.boardRequest?.note !== note) {
      project.state.boardRequest = { note };
      save(project);
    }
    return { requested: true, note };
  }

  function submitBrief(project, args) {
    const { state } = project;
    ensureReady(state.materialsReady, '请等待教师确认「资料已齐」。');
    ensureReady(state.brief?.status !== 'approved', '制作简报已确认。全局规则可用 ppt_rules_set 更新。');
    ensureReady(state.brief?.status !== 'pending', '请等待教师审核当前制作简报。');
    const { slideCount } = args;
    requireThat(Number.isInteger(slideCount) && slideCount >= 1 && slideCount <= config.maxDeckSlides, 'BAD_BRIEF', '预计页数需要在 1 至 ' + config.maxDeckSlides + ' 页之间。');
    state.brief = {
      id: newId('brief'), status: 'pending',
      title: textField(args.title, 120, '课件名称', true),
      goal: textField(args.goal, 600, '教学目标', true),
      scenario: textField(args.scenario, 350, '使用场景', true),
      style: textField(args.style, 350, '课件风格', true),
      design: textField(args.design ?? '', 550, '课件设计安排'),
      slideCount,
      rules: normalizeRules(args.rules),
    };
    save(project);
    return { id: state.brief.id, status: state.brief.status };
  }

  function setRules(project, args) {
    const { state, deck } = project;
    // Before approval the rules belong to the brief the teacher is reviewing.
    ensureReady(state.brief?.status === 'approved', '简报确认前，全局规则随 ppt_brief_submit 一起提交。教师确认简报后再用 ppt_rules_set 修改。');
    const rules = normalizeRules(args.rules);
    const newDoc = ruleDocument(rules);
    if (newDoc === project.rules) return { path: project.store.path(...project.files('Agent.md')), changed: false, pendingScope: state.ruleChange };
    const impact = args.affectedPages === undefined
      ? deck?.slides.map(slide => slide.id) ?? []
      : distinctIds(args.affectedPages, '受影响页面', config.maxDeckSlides, true);
    impact.forEach(id => page(project, id));
    setRuleFile(project, rules);
    if (state.brief) state.brief.rules = rules;
    if (state.publishedRevision !== null) {
      // The proposed range is advisory. The teacher sees the whole deck and confirms the actual range.
      state.ruleChange = {
        id: newId('rules'), suggested: impact,
        reason: textField(args.reason ?? '', 500, '规则更新说明'),
      };
    }
    save(project);
    return { path: project.store.path(...project.files('Agent.md')), changed: true, pendingScope: state.ruleChange };
  }

  function proposeAssets(project, args) {
    const { state } = project;
    ensureReady(state.brief?.status === 'approved', '请先等待教师确认制作简报。');
    requireThat(Array.isArray(args.assets) && args.assets.length >= 1 && args.assets.length <= 8, 'BAD_ASSETS', '一次可提交 1 至 8 张 SVG。');
    requireThat(state.assets.length + args.assets.length <= config.maxAssets, 'ASSET_LIMIT', '当前项目的素材总数已达上限。');
    const replacements = new Set();
    const proposals = args.assets.map(asset => {
      requireThat(isRecord(asset), 'BAD_ASSETS', 'SVG 素材格式不正确。');
      const replaces = asset.replaces;
      if (replaces !== undefined) {
        requireThat(!replacements.has(replaces) && state.assets.some(item => item.id === replaces && item.status === 'revise'), 'BAD_ASSETS', '请选择教师退回的素材。');
        replacements.add(replaces);
      }
      return {
        id: newId('svg'), name: validateAssetName(asset.name), svg: sanitizeSvg(asset.svg, config.maxSvgBytes),
        status: 'pending', replaces: replaces ?? null, feedback: '',
      };
    });
    for (const { svg, ...meta } of proposals) {
      project.store.write(project.files('assets', meta.id + '.svg'), svg);
      state.assets.push(meta);
    }
    for (const asset of state.assets) if (replacements.has(asset.id)) asset.status = 'discarded';
    save(project);
    return { assets: proposals.map(({ id, name, status }) => ({ id, name, status })) };
  }

  function newDeck(project, args) {
    const { state, deck } = project;
    ensureReady(state.brief?.status === 'approved' && state.assets.length
      && !state.assets.some(asset => ['pending', 'revise'].includes(asset.status)), '先完成 SVG 素材审核，再生成初版课件。');
    if (deck) return { deckId: deck.deckId, path: project.store.path(...project.files('decks', deck.deckId + '.json')), slideCount: deck.slides.length };
    project.deck = createDeck(args.title, args.theme, args.aspect);
    state.deckId = project.deck.deckId;
    const path = writeDeck(project);
    save(project);
    return { deckId: state.deckId, path, slideCount: 0 };
  }

  function readPresentationFiles(project, files) {
    requireThat(isRecord(files) && typeof files.html === 'string'
      && Object.keys(files).every(key => CODE_PARTS.includes(key)), 'BAD_HTML', '请提供项目内的 HTML 源文件路径。');
    const content = {};
    let remaining = MAX_CODE_BYTES;
    for (const part of CODE_PARTS) {
      if (files[part] === undefined) continue;
      const name = files[part];
      requireThat(typeof name === 'string' && name.length <= 400 && SOURCE_EXTENSIONS[part].test(name),
        'BAD_PATH', '请填写项目内的相对路径，扩展名要与 ' + part + ' 对应。');
      const data = project.store.read(project.files(...name.split(/[\\/]/)), remaining);
      requireThat(data !== undefined, 'SLIDE_SOURCE_NOT_FOUND', '找不到项目内的页面文件 ' + name + '。请先保存文件。');
      remaining -= data.byteLength;
      content[part] = data.toString('utf8');
    }
    return content;
  }

  function editDeck(project, args) {
    const { state } = project;
    const deck = getDeck(project, args.deckId);
    const { action, index } = args;
    const make = (existing, defaultTitle) => {
      requireThat(isRecord(args.slide), 'BAD_SLIDE', '请提供页面内容。');
      const { presentationFiles, ...slide } = args.slide;
      if (presentationFiles !== undefined) {
        requireThat(slide.layout === 'html' && slide.presentation === undefined,
          'BAD_HTML', '页面源文件需要用 html 版式，并且只提交一份页面源码。');
        slide.presentation = readPresentationFiles(project, presentationFiles);
      }
      return validateSlide(slide, {
        existing, defaultTitle, approvedAssets: approvedAssets(project), sketchIds: new Set(state.sketches.map(item => item.id)),
      });
    };
    if (args.expectedRevision !== undefined) requireThat(deck.revision === args.expectedRevision, 'DECK_CHANGED', '课件已更新。请重新读取后再修改。');
    const needsExisting = action === 'update_slide' || action === 'move_slide' || action === 'delete_slide';
    let existing;
    if (needsExisting) {
      if (args.slideId !== undefined) existing = page(project, args.slideId);
      else if (Number.isInteger(index) && index >= 0) existing = deck.slides[index];
    }
    const round = state.round;
    if (state.publishedRevision !== null) {
      ensureReady(round, '请在教师确认的本轮页面范围内修改。');
      // A round may add pages, which join the round. Existing pages must already be in it.
      if (action !== 'add_slide' && action !== 'set_title') {
        ensureReady(round.pages.includes(existing?.id), '请在教师确认的本轮页面范围内修改。');
        requireThat(args.expectedPageRevision === existing.revision, 'PAGE_CHANGED', '请先读取当前页面版本，再提交修改。');
        const sketches = state.sketches.filter(item => item.pageId === existing.id && round.sketches.includes(item.id));
        ensureReady(sketches.every(item => round.seen.includes(item.id)), '请先调用 ppt_sketch_read 读取本页的实际批注图和草图。');
      }
    }
    let written;
    switch (action) {
      case 'set_title':
        deck.title = textField(args.title, 120, '课件标题', true);
        break;
      case 'add_slide': {
        requireThat(deck.slides.length < config.maxDeckSlides, 'DECK_LIMIT', '课件页数已到上限。');
        const position = index ?? deck.slides.length;
        requireThat(Number.isInteger(position) && position >= 0 && position <= deck.slides.length, 'BAD_INDEX', '插入位置无效。');
        const slide = make(undefined, '第 ' + (position + 1) + ' 页');
        requireThat(!deck.slides.some(item => item.id === slide.id), 'BAD_SLIDE', '页面编号已被使用。');
        deck.slides.splice(position, 0, slide);
        round?.pages.push(slide.id);
        written = slide;
        break;
      }
      case 'update_slide':
        requireThat(existing, 'PAGE_NOT_FOUND', '请指定要修改的页面。');
        written = make(existing);
        deck.slides[deck.slides.indexOf(existing)] = written;
        break;
      case 'delete_slide':
        requireThat(existing, 'PAGE_NOT_FOUND', '请指定要移除的页面。');
        deck.slides.splice(deck.slides.indexOf(existing), 1);
        if (round) {
          round.pages = round.pages.filter(id => id !== existing.id);
          if (round.pageRevisions) delete round.pageRevisions[existing.id];
        }
        break;
      case 'move_slide':
        requireThat(existing && Number.isInteger(args.toIndex) && args.toIndex >= 0 && args.toIndex < deck.slides.length, 'BAD_INDEX', '移动位置无效。');
        deck.slides.splice(deck.slides.indexOf(existing), 1);
        deck.slides.splice(args.toIndex, 0, existing);
        break;
      default: throw new PptError('BAD_ACTION', '课件编辑操作无效。');
    }
    deck.revision += 1;
    writeDeck(project);
    if (round && (action === 'add_slide' || action === 'delete_slide')) save(project);
    return {
      deckId: deck.deckId, slideCount: deck.slides.length, revision: deck.revision, changed: true,
      ...(written && { slideId: written.id, pageRevision: written.revision }),
    };
  }

  function deckGet(project, args) {
    const deck = getDeck(project, args.deckId);
    if (args.slideId !== undefined) {
      const slide = page(project, args.slideId);
      if (args.sourcePart !== undefined || args.sourceOffset !== undefined) {
        requireThat(slide.presentation && CODE_PARTS.includes(args.sourcePart), 'BAD_HTML', '请选择 html、css 或 javascript 源码。');
        const code = Array.from(slide.presentation[args.sourcePart]);
        const offset = args.sourceOffset ?? 0;
        requireThat(Number.isSafeInteger(offset) && offset >= 0 && offset <= code.length, 'BAD_OFFSET', '源码位置无效。');
        const end = Math.min(code.length, offset + 1000);
        return { deckId: deck.deckId, slideId: slide.id, pageRevision: slide.revision, sourcePart: args.sourcePart,
          source: code.slice(offset, end).join(''), nextSourceOffset: end < code.length ? end : null };
      }
      const offset = args.elementOffset ?? 0;
      requireThat(Number.isSafeInteger(offset) && offset >= 0 && offset <= (slide.elements?.length ?? 0), 'BAD_OFFSET', '页面元素位置无效。');
      if (Buffer.byteLength(JSON.stringify(slide)) <= 7900 && offset === 0) return { deckId: deck.deckId, revision: deck.revision, slide };
      if (slide.presentation) {
        return { deckId: deck.deckId, revision: deck.revision, truncated: true,
          slide: { id: slide.id, revision: slide.revision, title: slide.title, layout: slide.layout },
          sourceParts: CODE_PARTS, path: project.store.path(...project.files('decks', deck.deckId + '.json')) };
      }
      const { elements = [], ...base } = slide;
      const selected = [];
      let bytes = Buffer.byteLength(JSON.stringify(base)) + 200;
      let next = offset;
      for (; next < elements.length; next++) {
        const size = Buffer.byteLength(JSON.stringify(elements[next])) + 1;
        if (bytes + size > 7950) break;
        selected.push(elements[next]);
        bytes += size;
      }
      return {
        deckId: deck.deckId, revision: deck.revision,
        slide: { ...base, elements: selected },
        ...(next < elements.length ? { truncated: true, nextElementOffset: next } : {}),
      };
    }
    const { slides, ...identity } = deck;
    return { ...identity, slideCount: slides.length, slides: slides.map(({ id, title, layout, revision }) => ({ id, title, layout, revision })) };
  }

  function renderDraft(project, args) {
    const { state } = project;
    const deck = getDeck(project, args.deckId);
    requireThat(args.format === undefined || args.format === 'html', 'BAD_FORMAT', '课件支持 HTML。');
    if (state.publishedRevision !== null && state.round === null && state.publishedRevision !== deck.revision) {
      throw new PptError('PPT_STAGE', '请先提交本轮审阅意见。');
    }
    ensureReady(!state.round || state.round.sketches.every(id => state.round.seen.includes(id)), '请先读取本轮全部实际批注图和草图。');
    if (state.round?.scope === 'unapproved') {
      const checked = distinctIds(args.checkedPageIds ?? [], '已检查页面编号', config.maxDeckSlides, true);
      requireThat(checked.every(id => state.round.pages.includes(id)), 'BAD_SELECTION', '已检查页需要在本轮修改范围内。');
      const remaining = deck.slides.filter(({ id, revision }) => state.round.pageRevisions[id] === revision && !checked.includes(id));
      ensureReady(remaining.length === 0, '请先处理本轮的 ' + remaining.map(slide => slide.id).join('、') + '。无需修改的页可放入 checkedPageIds。');
    }
    const html = renderDeckHtml(deck, id => readAsset(project, id));
    requireThat(Buffer.byteLength(html) <= 32 * 1024 * 1024, 'DECK_LIMIT', '课件 HTML 过大，请精简图形。');
    const htmlPath = project.store.write(project.files('decks', deck.deckId + '.html'), html);
    // An empty file is useful as a render check, but cannot enter teacher review.
    if (deck.slides.length > 0) {
      state.publishedRevision = deck.revision;
      state.round = null;
      save(project);
    }
    return { deckId: deck.deckId, htmlPath, bytes: Buffer.byteLength(html), slideCount: deck.slides.length, renderer: 'local' };
  }

  function status(project, assetOffset = 0) {
    const { state, deck } = project;
    requireThat(Number.isSafeInteger(assetOffset) && assetOffset >= 0, 'BAD_OFFSET', '素材列表位置无效。');
    const assets = state.assets.slice(assetOffset, assetOffset + 10);
    const { pageRevisions, ...round } = state.round ?? {};
    return {
      stage: phase(state, deck), materials: receivedMaterials(project).slice(-12),
      brief: state.brief && Object.fromEntries(Object.entries(state.brief).filter(([key]) => key !== 'rules')),
      assets: assets.map(({ feedback, ...asset }) => ({ ...asset, feedback: feedback.slice(0, 150) })),
      nextAssetOffset: assetOffset + assets.length < state.assets.length ? assetOffset + assets.length : null,
      deckId: deck?.deckId ?? null, slideCount: deck?.slides.length ?? 0,
      projectDir: project.directory,
      rulesPath: project.store.path(...project.files('Agent.md')),
      ruleChange: state.ruleChange, reviewRound: state.round && round, boardRequest: state.boardRequest ?? null,
      recentSketches: state.sketches.slice(-8).map(({ id, pageId, summary }) => ({ id, pageId, summary })),
      research: researchStatus(state), nextFixName: nextFixName(state),
    };
  }

  function recordImageRead(session, sketchId) {
    const project = load(session);
    const round = project.state.round;
    if (!round?.sketches.includes(sketchId) || round.seen.includes(sketchId)) return;
    round.seen.push(sketchId);
    save(project);
  }

  return {
    load, save, readView, teacherAction, commitSketch, describeSketch, recordReference, requestBoard, submitBrief,
    setRules, proposeAssets, newDeck, editDeck, deckGet, renderDraft, status, recordImageRead, skillLibrary,
    stage: p => phase(p.state, p.deck),
    skillsForAgent(project, { includeAvailable = false, offset = 0 } = {}) {
      requireThat(typeof includeAvailable === 'boolean' && Number.isSafeInteger(offset) && offset >= 0,
        'BAD_ARGS', '技能库的筛选或起始位置无效。');
      const skills = skillCatalog(project.state, skillLibrary.list()).filter(skill => includeAvailable || skill.enabled);
      const page = skills.slice(offset, offset + 5);
      return { skills: page, nextOffset: offset + page.length < skills.length ? offset + page.length : null };
    },
    skillForAgent(project, { skillId }) {
      requireThat(skillEnabled(project.state, skillOwner(skillId)),
        'SKILL_DISABLED', '教师未在当前课件启用这项设计技能。');
      const imported = skillLibrary.read(skillId);
      if (imported) return { id: imported.id, title: imported.title, source: imported.source, content: imported.content };
      return readSkill(skillId);
    },
    assetForAgent(project, { assetId }) {
      readAsset(project, assetId);
      const asset = project.state.assets.find(asset => asset.id === assetId);
      return { id: assetId, name: asset.name, path: project.store.path(...project.files('assets', assetId + '.svg')) };
    },
  };
}
