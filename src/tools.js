import { isRecord, PptError, requireThat } from './store.js';
import { LAYOUTS, THEMES } from './deck.js';
import { CODE_PARTS } from './html-slide.js';
import { admitSubagent, roleOf } from './research.js';

const MAX_OUTPUT = 8192;
const str = description => ({ type: 'string', description });
const integer = description => ({ type: 'integer', description });
const choice = (values, description) => ({ type: 'string', enum: values, description });
const list = (items, description) => ({ type: 'array', items, description });
const object = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });

const deckKey = str('当前会话的课件编号');
const slideKey = str('当前课件的页面编号');
const element = object({
  kind: choice(['asset', 'text', 'shape'], '元素类型'),
  x: integer('左边位置，1280×720 坐标'),
  y: integer('顶部位置，1280×720 坐标'),
  w: integer('宽度'),
  h: integer('高度'),
  text: str('文字元素的内容'),
  size: integer('文字字号，16 至 112'),
  color: str('ink、accent、muted、warn 或六位十六进制色'),
  align: choice(['start', 'middle', 'end'], '文字对齐'),
  bold: { type: 'boolean' },
  shape: choice(['rect', 'ellipse', 'line', 'arrow'], '图形类型'),
  fill: str('图形填充色或 none'),
  assetId: str('已通过审核的 SVG 编号'),
}, ['kind', 'x', 'y', 'w', 'h']);

const slide = object({
  id: str('新增时可选。省略后由宿主分配新页面编号。'),
  layout: choice(LAYOUTS, '基础版式'),
  title: str('页面标题'),
  subtitle: str('页面副标题'),
  bullets: list(str('一个教学要点'), '页面教学要点'),
  notes: str('教师放映时的讲课备注'),
  sourceSketch: str('当前会话中的草图编号，未引用时用空字符串'),
  assetId: str('image-text 版式使用的已通过 SVG 编号'),
  elements: list(element, '按叠放顺序填写自由布局元素。填写后用元素渲染页面。'),
  presentation: object({
    html: str('html 版式的正文片段。画面为 1280×720。用 {{asset:素材编号}} 替换已通过 SVG 的图片地址。'),
    css: str('可选的原生 CSS，包含布局和动效。'),
    javascript: str('可选的离线原生 JavaScript，可访问本页 DOM，负责本页交互及播放。'),
  }, ['html']),
  presentationFiles: object({
    html: str('正文片段 .html 的项目内相对路径，例如 source/slide-01.html。'),
    css: str('可选 .css 文件的项目内相对路径。'),
    javascript: str('可选 .js 或 .mjs 文件的项目内相对路径。'),
  }, ['html']),
}, ['layout']);

function bounded(value) {
  if (Buffer.byteLength(JSON.stringify(value)) <= MAX_OUTPUT) return value;
  return { ok: true, truncated: true, path: value.path ?? null, deckId: value.deckId ?? null,
    note: '结果超过 8 KiB。请使用分页参数、按页读取，或读取同项目文件。',
    ...(value.image ? { image: value.image, sketchId: value.sketchId, nextRegionOffset: value.nextRegionOffset } : {}) };
}

export function failure(error) {
  if (error instanceof PptError) return { code: error.code, message: error.message };
  if (error?.code === 'EACCES' || error?.code === 'EPERM' || error?.code === 'EROFS') {
    return { code: 'PPT_IO', message: '课件目录无法读写。请检查目录权限后重试。' };
  }
  if (error?.code === 'ENOSPC') return { code: 'PPT_IO', message: '磁盘空间不足，课件无法保存。' };
  if (error instanceof SyntaxError) return { code: 'BAD_JSON', message: '课件数据无法解析。' };
  return { code: 'PPT_FAILED', message: '课件操作失败。请重试或查看 DSH 诊断。' };
}

async function requireVision(ctx, exec) {
  const route = exec.agent.session.requestHeader()?.config ?? exec.agent.options;
  requireThat(route?.provider && route?.model, 'PPT_VISION', '无法确认当前模型。请选择支持图片输入的模型。');
  const model = await ctx.llm.resolveModelInfo(route.provider, route.model, exec.signal);
  requireThat(model.inputModalities?.includes('image'), 'PPT_VISION', '当前模型无法读图。请在输入框右下角选支持图片输入的模型，再继续修改。');
}

function resultContent(_args, value) {
  const { image, ...data } = value;
  return [
    { type: 'text', text: JSON.stringify(data) },
    ...(image ? [{ type: 'image', attachment: image }] : []),
  ];
}

export function registerTools(ctx, project, rootFor, isPptRoot, skillSearch, extraction, materials, research) {
  const duringSkillSearch = agent => agent === rootFor(agent) && Boolean(skillSearch?.phase(agent.session));
  const definitions = [
    ['ppt_workflow_status', '查看课件阶段、参考资料、素材审核进度、课件编号和本轮审阅意见。',
      object({ assetOffset: integer('素材列表起始位置，默认 0') }),
      (p, args) => project.status(p, args.assetOffset)],
    ['ppt_skills_list', '浏览当前课件启用的设计技能，或查找 PPT 共用库里的已有技能。', object({
      includeAvailable: { type: 'boolean', description: '同时列出老师尚未在当前课件启用的设计技能，默认 false' },
      offset: integer('从返回的 nextOffset 继续读取，默认 0'),
    }), project.skillsForAgent],
    ['ppt_skill_read', '读取老师启用的设计技能，或主技能列出的专项子技能。',
      object({ skillId: str('ppt_skills_list 返回的技能编号，或主技能列出的子技能编号') }, ['skillId']), project.skillForAgent],
    ['ppt_skill_find', '从 Skills 目录查找与课件设计有关的 GitHub 技能。',
      object({ query: str('简短的公开设计关键词') }, ['query']),
      (_p, args, { agent, signal }) => skillSearch.find(agent, args, signal), duringSkillSearch],
    ['ppt_skill_source', '核对并分页读取公开 GitHub 的 SKILL.md，或找到同一来源的已封装技能。',
      object({ url: str('公开 GitHub 技能目录或 SKILL.md 链接'), offset: integer('从返回的 nextOffset 继续读取，默认 0') }, ['url']),
      (_p, args, { agent, signal }) => skillSearch.readSource(agent, args, signal), duringSkillSearch],
    ['ppt_skill_propose', '把一项封装技能交给老师确认。确认后加入 PPT 库并在当前课件启用。',
      object({
        sourceId: str('ppt_skill_source 返回的 sourceId，或 PPT 库中已有的 imported 技能编号'),
        title: str('老师能看懂的技能名称，最多 60 字。复用现有技能时省略。'),
        summary: str('一句话说明如何改善课件，最多 180 字。复用现有技能时省略。'),
        content: str('结合高中 HTML 课件重写的 Markdown 设计指南和可独立使用的示例，最多 6,000 字节。复用现有技能时省略。'),
      }, ['sourceId']), (_p, args, { agent, signal }) => skillSearch.propose(agent, args, signal), duringSkillSearch],
    ['ppt_reference_add', '登记教师从当前会话发来的具体教学资料，并把资料名称显示在清单里。',
      object({ name: str('资料名称，例如「摩擦力课堂提纲」'), excerpt: str('从教师原文复制的一段具体教学内容') }, ['name', 'excerpt']),
      project.recordReference],
    ['ppt_brief_submit', '提交制作简报给教师确认。',
      object({
        title: str('课件名称'), goal: str('教学目标'), scenario: str('使用场景和授课安排'),
        style: str('课件风格'), slideCount: integer('预计总页数'),
        design: str('与老师确认的具体版式、交互或动效安排，使用老师能直接理解的话。'),
        rules: list(str('一条全局规则'), '教师的全局规则。教师明确说没有时用空数组。'),
      }, ['title', 'goal', 'scenario', 'style', 'slideCount', 'rules']),
      project.submitBrief],
    ['ppt_rules_set', '保存当前会话的全局规则，并把可能受影响的页面交给教师确认。',
      object({
        rules: list(str('一条全局规则'), '更新后的完整规则列表'),
        affectedPages: list(slideKey, '可能受影响的页面编号。省略时列出整套课件。'),
        reason: str('给教师看的修改原因'),
      }, ['rules']),
      project.setRules],
    ['ppt_assets_propose', '提交一批 SVG 图给教师逐张审核。',
      object({
        assets: list(object({
          name: str('教师能看懂的素材名称'),
          svg: str('本地 SVG，带 viewBox，由图形、路径和文字组成。可用本地图形渐变和裁剪。'),
          replaces: str('返工时填写教师退回的素材编号'),
        }, ['name', 'svg']), '本轮 SVG 素材'),
      }, ['assets']),
      project.proposeAssets],
    ['ppt_asset_get', '找到已通过的会话素材文件。',
      object({ assetId: str('已通过的素材编号') }, ['assetId']),
      project.assetForAgent],
    ['ppt_board_request', '请老师打开画板画一张草图，并高亮画板入口。',
      object({ note: str('用一句老师听得懂的话说明希望老师画什么。') }, ['note']), project.requestBoard],
    ['ppt_sketch_read', '读取教师实际提交的批注图或草图，并返回页码、备注和文件路径。',
      object({ sketchId: str('草图编号。省略时读取此会话最新一张。'), regionOffset: integer('局部备注起始位置，默认 0') }),
      async (p, args, exec) => {
        await requireVision(ctx, exec);
        const data = project.describeSketch(p, args);
        const { image, ...meta } = data;
        await ctx.attachments.readImage(image, exec.signal);
        exec.signal?.throwIfAborted();
        project.recordImageRead(p.session, data.sketchId);
        return { ...meta, image };
      }],
    ['ppt_deck_create', '创建一套课件，返回文件路径和页数。',
      object({ title: str('课件标题'), theme: choice(Object.keys(THEMES), '色彩主题'), aspect: choice(['16:9'], '宽高比') }, ['title']),
      project.newDeck],
    ['ppt_deck_edit', '编辑课件。复杂的代码页可先写入项目目录，再用 slide.presentationFiles 提交文件路径。',
      object({
        deckId: deckKey,
        action: choice(['set_title', 'add_slide', 'update_slide', 'delete_slide', 'move_slide'], '编辑动作'),
        title: str('set_title 使用的标题'), slide,
        slideId: str('修改、删除或移动现有页时使用的页面编号。新增无需填写。'),
        index: integer('从 0 开始的页面位置，新增时省略即追加到末尾'), toIndex: integer('移动后的页面位置'),
        expectedRevision: integer('可选的整套课件版本，用于并行修改'),
        expectedPageRevision: integer('修改审阅稿时必填，取当前页版本'),
      }, ['deckId', 'action']),
      project.editDeck],
    ['ppt_deck_get', '读取课件目录、指定页面或分页的页面源码。',
      object({ deckId: deckKey, slideId: slideKey, elementOffset: integer('自由布局元素的起始位置'),
        sourcePart: choice(CODE_PARTS, '代码页的源码类型'), sourceOffset: integer('该源码的字符起始位置，默认 0') }, ['deckId']),
      project.deckGet],
    ['ppt_deck_render', '生成自包含的 HTML 审阅稿，并发布本轮课件给教师。',
      object({ deckId: deckKey, format: choice(['html'], '课件格式'),
        checkedPageIds: list(slideKey, '批量修改未通过页时，列出已经检查且无需改动的页面。已保存修改的页无需列入。') }, ['deckId']),
      project.renderDraft],
    ['ppt_research_fetch', '把一张公开图片、一个 HTML 网页或一份 PDF 保存到本次搜索目录，供主 Agent 参考。',
      object({ url: str('公开网站上的图片、网页或 PDF 链接') }, ['url']),
      (p, args, exec) => research.fetchFile(p, args, exec)],
    ['ppt_research_report', '保存本次联网搜索的报告。',
      object({
        cases: list(object({
          kind: choice(['courseware', 'design'], 'courseware 为同主题课件、教案或教学设计，design 为视觉设计参考'),
          title: str('案例标题'),
          url: str('来源链接'),
          takeaway: str('可借鉴的具体内容，最多 600 字'),
          localFiles: list(str('ppt_research_fetch 返回的 name'), '与这个案例有关的已保存文件'),
        }, ['kind', 'title', 'url', 'takeaway']), '1 至 12 个案例'),
        takeaways: list(str('一条总体借鉴要点'), '最多 10 条'),
        notes: str('补充说明，例如没有找到的内容'),
      }, ['cases']),
      (p, args, exec) => research.writeReport(p, args, exec)],
  ];
  function register([name, description, parameters, handle], available) {
    ctx.effect(() => ctx.tools.register({
      name, description, parameters,
      output: { schema: { type: 'object' }, render: resultContent },
      async execute(args, exec) {
        try {
          const root = rootFor(exec.agent);
          requireThat(root && isPptRoot(root) && available(exec.agent, root), 'PPT_MODE', '这个工具不适用于当前会话或任务。');
          requireThat(isRecord(args), 'BAD_ARGS', '请提供正确的工具参数。');
          exec.signal?.throwIfAborted();
          return bounded({ ok: true, ...await handle(root, args, exec) });
        } catch (error) {
          if (exec.signal?.aborted) throw error;
          if (!(error instanceof PptError)) ctx.logger.warn('dsh-ppt ' + name + ': ' + String(error.message ?? error));
          return { ok: false, error: failure(error) };
        }
      },
    }, { when: ({ agent }) => {
      const root = rootFor(agent);
      return isPptRoot(root) && available(agent, root);
    } }));
  }

  const pptWorkflow = root => !extraction?.phase(root.session);
  // A skill search reads outside text, so that turn only sees read-only and search tools.
  const searchTools = new Set(['ppt_workflow_status', 'ppt_skills_list', 'ppt_skill_read', 'ppt_skill_find', 'ppt_skill_source', 'ppt_skill_propose']);
  // Named PPT sub-agents see only their part of the workflow. Other sub-agents keep the full set.
  const roleTools = {
    research: new Set(['ppt_workflow_status', 'ppt_skills_list', 'ppt_skill_read', 'ppt_research_fetch', 'ppt_research_report']),
    fix: new Set(['ppt_workflow_status', 'ppt_skills_list', 'ppt_skill_read', 'ppt_deck_get', 'ppt_deck_edit',
      'ppt_sketch_read', 'ppt_asset_get', 'ppt_material_list', 'ppt_material_read']),
  };
  const researchOnly = new Set(['ppt_research_fetch', 'ppt_research_report']);
  // A role's tools do not depend on the root's side tasks, such as a skill search turn.
  const available = (name, agent, root, general) => {
    const role = agent === root ? undefined : research?.roleOf(agent);
    if (role) return pptWorkflow(root) && roleTools[role].has(name);
    return !researchOnly.has(name) && general();
  };
  for (const [name, description, parameters, handle, visible] of definitions) {
    register([name, description, parameters, (root, args, exec) => handle(project.load(root.session), args, exec)],
      (agent, root) => available(name, agent, root, () => pptWorkflow(root)
        && (searchTools.has(name) || !skillSearch?.phase(root.session)) && (!visible || visible(agent))));
  }
  if (materials) {
    for (const definition of materials.extract) {
      register(definition, (agent, root) => agent === root && extraction.phase(root.session) === 'extracting');
    }
    for (const definition of materials.reuse) {
      const needsRoot = definition[0] === 'ppt_material_recommend';
      register(definition, (agent, root) => available(definition[0], agent, root, () => pptWorkflow(root)
        && !skillSearch?.phase(root.session) && (!needsRoot || agent === root)));
    }
  }
}

// Only the root starts the named search and fix sub-agents, one of each at a time.
export function guardSubagents(ctx, project, rootFor, isPptRoot) {
  ctx.effect(() => ctx.tools.guard(call => {
    if (call.name !== 'subagent' && call.name !== 'subagent_fork') return;
    const role = roleOf(call.arguments?.name);
    if (!role) return;
    const root = rootFor(call.agent);
    if (!isPptRoot(root)) return;
    if (call.name === 'subagent_fork') return '搜索和修改子 Agent 需要独立上下文，请用 subagent 工具启动。';
    if (call.agent !== root) return '只有主 Agent 可以启动 PPT 搜索或修改子 Agent。';
    const current = project.load(root.session, { initialize: false });
    return admitSubagent(current.state, project.stage(current), role);
  }));
}

// One blocking question at a time. The native question renderer handles the reply.
export function guardQuestions(ctx, project, rootFor, isPptRoot, skillSearch, extraction) {
  ctx.effect(() => ctx.tools.guard(call => {
    if (call.name !== 'ask_user_question') return;
    const root = rootFor(call.agent);
    if (!isPptRoot(root)) return;
    const sideTask = call.agent === root
      && Boolean(skillSearch?.phase(root.session) || extraction?.phase(root.session));
    if (!sideTask && project.stage(project.load(root.session)) === 'materials') {
      return '请先在对话中核对参考资料，并提示教师点击「资料已齐」。教师确认后再发原生提问卡。';
    }
    if (call.arguments?.questions?.length > 1) return 'PPT 模式请一次问教师一个简单、具体的问题。';
  }));
}

export function scopePlaywright(ctx, rootFor, isPptRoot) {
  const scopes = new Map();

  function restrict(agent) {
    return agent.ctx.inject(['tools'], scoped => {
      const denied = new Set();
      function restrictNewTools() {
        const names = scoped.tools.definitions().map(tool => tool.name)
          .filter(name => name.startsWith('mcp__playwright__') && !denied.has(name));
        if (!names.length) return;
        for (const name of names) denied.add(name);
        scoped.tools.restrict({ deny: names });
      }
      // A restriction survives a reconnect under the same tool name.
      scoped.on('tools/change', restrictNewTools);
      restrictNewTools();
    }).dispose;
  }

  function update(agent) {
    if (!agent) return;
    if (isPptRoot(rootFor(agent))) {
      if (!scopes.has(agent)) scopes.set(agent, restrict(agent));
    } else {
      const dispose = scopes.get(agent);
      scopes.delete(agent);
      return dispose?.();
    }
  }

  ctx.on('agent/created', ({ agent }) => update(agent));
  ctx.on('agent-preset/selected', sessionId => update(ctx.agents.get(sessionId)));
  ctx.on('agent/disposed', ({ agent }) => { scopes.delete(agent); });
  ctx.effect(() => async () => {
    const disposers = [...scopes.values()];
    scopes.clear();
    await Promise.all(disposers.map(dispose => dispose()));
  });
}
