import path from 'node:path';
import { createProjects } from './src/project.js';
import { createPptxJobs } from './src/pptx/jobs.js';
import { isAssetMessage, notifyAssetReview } from './src/asset-review.js';
import { pptProjection } from './src/projection.js';
import { materialExtractionPrompt, pptPrompt, subagentPrompt } from './src/prompt.js';
import { createMaterialExtraction, EXTRACT_MATERIAL, isMaterialExtractionMessage } from './src/material-extraction.js';
import { createMaterialLibrary } from './src/material-library.js';
import { materialTools } from './src/material-tools.js';
import { createResearch } from './src/research.js';
import { createPageFixQueue, isPageFixMessage } from './src/page-fixes.js';
import { createSkillSearch, isSkillSearchMessage } from './src/skill-search.js';
import { failure, guardQuestions, guardSubagents, registerTools } from './src/tools.js';
import { scopePptContext } from './src/agent-context.js';
import { isRecord, PptError, requireThat, validId } from './src/store.js';
import { topicFromMessage } from './src/workspace.js';

const PRESET = 'dsh-ppt';
const VIEW_ENDPOINT = 'dsh-ppt/view';
const DEFAULTS = {
  outputDir: 'D:\\Deepseek工作区\\.dsh-ppt',
  maxStrokes: 400,
  maxSketchBytes: 64 * 1024,
  maxSvgBytes: 48 * 1024,
  maxDeckSlides: 30,
  maxAssets: 100,
};

export const inject = [
  'agents', 'agentPresets', 'agentTeams', 'subagents', 'sessionProjections', 'systemPrompt',
  'tools', 'commands', 'connection', 'attachments', 'llm', 'userQuestions',
];

function configValue(raw) {
  if (raw !== undefined && !isRecord(raw)) throw new Error('PPT configuration must be an object.');
  const config = { ...DEFAULTS, ...raw };
  if (typeof config.outputDir !== 'string' || !path.isAbsolute(config.outputDir)) throw new Error('outputDir must be an absolute path.');
  const limits = { maxStrokes: [1, 400], maxSketchBytes: [1024, 65536], maxSvgBytes: [1024, 65536], maxDeckSlides: [1, 40], maxAssets: [1, 100] };
  for (const [key, [low, high]] of Object.entries(limits)) {
    if (!Number.isInteger(config[key]) || config[key] < low || config[key] > high) throw new Error(key + ' must be between ' + low + ' and ' + high + '.');
  }
  return config;
}

export const Config = {
  '~standard': {
    version: 1,
    vendor: 'dsh-ppt',
    validate(raw) {
      try {
        return { value: configValue(raw) };
      } catch (error) {
        return { issues: [{ message: error.message }] };
      }
    },
  },
};

function readCommandInput(rawInput, maxBytes) {
  const input = rawInput.trim();
  requireThat(Buffer.byteLength(input) <= maxBytes, 'REQUEST_LIMIT', '画板资料过大。请减少笔画再提交。');
  const value = JSON.parse(input);
  requireThat(isRecord(value), 'BAD_REQUEST', '课件操作参数不正确。');
  return value;
}

function commandText(value) {
  return { kind: 'success', text: JSON.stringify({ ok: true, ...value }) };
}

export async function apply(ctx, rawConfig) {
  const config = configValue(rawConfig);
  const projection = await ctx.sessionProjections.register(pptProjection);
  const project = createProjects(config, session => projection.stateOf(session));
  const pptx = createPptxJobs(project);
  ctx.effect(() => () => pptx.dispose());
  const isPptRoot = agent => Boolean(agent && agent.session.header.origin !== 'subagent'
    && ctx.agentPresets.presetForSession(agent.session) === PRESET);
  const rootFor = agent => {
    if (!agent) return undefined;
    if (agent.session.header.origin !== 'subagent') return agent;
    try {
      return ctx.subagents.rootOf(agent);
    } catch {
      return undefined;
    }
  };
  const ask = request => ctx.userQuestions.ask(request);
  const skillSearch = createSkillSearch(project, ask, isPptRoot);
  const profile = ctx.get('profileContext');
  const libraryDir = profile ? path.join(profile.dir, 'dsh-ppt', 'material-library') : path.join(config.outputDir, 'material-library');
  const library = createMaterialLibrary(libraryDir);
  const extraction = createMaterialExtraction(library, ctx.attachments);
  const materials = materialTools({ library, extraction, project, ask, isPptRoot });
  const pageFixes = createPageFixQueue({ project, ctx, isPptRoot,
    sideTask: session => skillSearch.phase(session) || extraction.phase(session) });
  const research = createResearch({ ctx, project, rootFor, isPptRoot, pageFixes });
  ctx.effect(() => () => research.dispose());
  registerTools(ctx, project, rootFor, isPptRoot, skillSearch, extraction, materials, research);
  guardQuestions(ctx, project, rootFor, isPptRoot, skillSearch, extraction);
  guardSubagents(ctx, project, rootFor, isPptRoot);
  scopePptContext(ctx, rootFor, isPptRoot, research);

  // The driver claims the first message before assembling the prompt and logging user/message.
  const firstTopics = new WeakMap();
  ctx.on('agent/inbox/claimed', ({ agent, message, turn }) => {
    if (message.source.kind !== 'user' || agent !== rootFor(agent) || !isPptRoot(agent)) return;
    if (isPageFixMessage(message)) pageFixes.claim(agent.session, message.id, turn);
    else if (isMaterialExtractionMessage(message)) extraction.claim(agent.session, message.id, turn);
    else if (isSkillSearchMessage(message)) skillSearch.claim(agent.session, message.id, turn);
    else if (!isAssetMessage(message) && !firstTopics.has(agent)) firstTopics.set(agent, topicFromMessage(message));
  });
  ctx.on('agent/inbox/discarded', ({ agent, message }) => {
    if (isPageFixMessage(message)) pageFixes.discard(agent.session, message.id);
    else if (isMaterialExtractionMessage(message)) extraction.discard(agent.session, message.id);
    else if (isSkillSearchMessage(message)) skillSearch.discard(agent.session, message.id);
  });
  ctx.on('session/event', (session, event) => {
    if (event.type === 'user/message' && event.data.source?.kind === 'subagent-settled') {
      research.notified(session, event.data.source);
      return;
    }
    if (event.type !== 'turn/end') return;
    pageFixes.end(session, event.data.turn);
    skillSearch.end(session, event.data.turn);
    extraction.end(session, event.data.turn);
  });
  ctx.on('subagent/start', info => research.started(info));
  ctx.on('subagent/end', info => research.ended(info));
  ctx.effect(() => ctx.systemPrompt.section({
    name: 'dsh-ppt:teacher-workflow',
    order: 9200,
    interpolate: false,
    text: ({ agent }) => {
      const root = rootFor(agent);
      if (!isPptRoot(root)) return '';
      // The search and fix sub-agents get their own task instead of the root's stage.
      const role = agent === root ? undefined : research.roleOf(agent);
      if (role) return subagentPrompt(project.load(root.session, { initialize: false }), role, agent.id);
      // Read this exact project's Agent.md on every step, including teammate steps.
      const materialPhase = extraction.phase(root.session);
      const current = project.load(root.session, { initialize: !materialPhase, firstTopic: firstTopics.get(root) });
      if (materialPhase) return materialExtractionPrompt(materialPhase, current.initialized ? current.rules : '');
      return pptPrompt(current, project.stage(current), agent === root ? skillSearch.phase(root.session) : undefined);
    },
  }));

  // This exact route runs through Connection's authenticated owner channel on
  // Desktop and Web. Reads do not add chat messages, and full drawings are kept
  // in project files. Mutations still use the existing Session command surface.
  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/' + VIEW_ENDPOINT,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const input = await request.text().catch(() => '');
      if (!input || Buffer.byteLength(input) > 8192) return new Response(null, { status: 400 });
      let envelope;
      try {
        envelope = JSON.parse(input);
      } catch {
        return new Response(null, { status: 400 });
      }
      if (!isRecord(envelope) || envelope.type !== 'client-request' || envelope.method !== VIEW_ENDPOINT
        || typeof envelope.rpcId !== 'string' || envelope.rpcId.length > 120) return new Response(null, { status: 400 });
      let result;
      try {
        const payload = envelope.payload;
        requireThat(isRecord(payload), 'BAD_REQUEST', '课件请求格式不正确。');
        const agent = ctx.agents.get(validId(payload.sessionId, '会话编号'));
        requireThat(agent === rootFor(agent) && isPptRoot(agent), 'PPT_MODE', '请在 PPT 模式的会话中打开课件。');
        request.signal.throwIfAborted();
        const { session } = agent;
        const materialView = ['material-library', 'material-library-detail', 'material-library-snippet'].includes(payload.kind);
        const value = ['pptx-status', 'pptx-chunk'].includes(payload.kind) ? pptx.view(session, payload)
          : materialView ? library.view(session, payload)
          : payload.kind === 'research-report' ? research.readReport(project.load(session, { initialize: false }), payload.id)
            : project.readView(session, payload);
        if (payload.kind === 'snapshot') value.materialDraft = library.draft(session);
        result = { ok: true, value };
      } catch (error) {
        if (!(error instanceof PptError)) ctx.logger.warn('dsh-ppt view: ' + String(error.message ?? error));
        result = { ok: false, error: { ...failure(error), details: {} } };
      }
      return Response.json({ type: 'server-response', rpcId: envelope.rpcId, result }, {
        headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
      });
    },
  }));

  const commands = new Map();
  ctx.effect(() => async () => {
    await Promise.all([...commands.values()].map(dispose => dispose()));
    commands.clear();
  });

  async function activate(agent, signal) {
    if (!agent || agent !== rootFor(agent)) return;
    if (!isPptRoot(agent)) {
      skillSearch.clear(agent.session);
      extraction.clear(agent.session);
      const dispose = commands.get(agent);
      if (dispose) {
        commands.delete(agent);
        await dispose();
      }
      return;
    }
    if (!commands.has(agent)) {
      const guard = (handler, render = commandText) => async invocation => {
        try {
          requireThat(invocation.agent === agent && isPptRoot(agent), 'PPT_MODE', '请在当前课件会话中操作。');
          invocation.signal.throwIfAborted();
          return render(await handler(invocation));
        } catch (error) {
          if (!(error instanceof PptError)) ctx.logger.warn('dsh-ppt command: ' + String(error.message ?? error));
          return { kind: 'error', text: failure(error).message };
        }
      };
      const { dispose } = agent.ctx.inject(['commands'], scoped => {
        scoped.effect(() => scoped.commands.register({
          name: 'create-skill',
          description: '查找适合 HTML 课件的设计技能，确认后加入 PPT 技能库。',
          input: { hint: '描述想要的设计效果，或粘贴 GitHub 技能链接' },
          recordInput: false,
          handler: guard(({ rawInput }) => skillSearch.queue(agent, rawInput), text => ({ kind: 'success', text })),
        }));
        scoped.effect(() => scoped.commands.register({
          name: EXTRACT_MATERIAL,
          description: '提取 HTML 素材。添加或用 @ 选择一份 HTML，可同时选择它的依赖。',
          input: { hint: '选择一份 HTML，也可以写下最想保留的效果', attachments: true },
          recordInput: false,
          handler: guard(extraction.queue, text => ({ kind: 'success', text })),
        }));
        scoped.effect(() => scoped.commands.register({
          name: 'ppt-action',
          description: '确认资料、素材和逐页课件审核。',
          recordInput: false,
          handler: guard(({ rawInput }) => {
            const value = readCommandInput(rawInput, 64 * 1024);
            if (value.action === 'export-pptx') return pptx.start(agent.session, value);
            if (typeof value.action === 'string' && value.action.startsWith('material-library-')) {
              return library.action(agent.session, value);
            }
            const result = project.teacherAction(agent.session, value);
            if (value.action === 'asset-review' && result.wake && ['revise', 'answer'].includes(value.decision)) {
              try {
                notifyAssetReview(agent, result.wake);
                return { stage: result.stage };
              } catch (error) {
                // If the inbox is closing, keep the existing client-side Continue fallback.
                ctx.logger.warn('dsh-ppt asset followup: ' + String(error?.message ?? error));
              }
            }
            if (value.scope === 'page' || ['retry-page-fix', 'discard-page-fix'].includes(value.action)) pageFixes.dispatch(agent);
            return result;
          }),
        }));
        scoped.effect(() => scoped.commands.register({
          name: 'ppt-sketch-commit',
          description: '保存当前课件会话的画板草图或逐页批注。',
          recordInput: false,
          input: { hint: '画板', attachments: true },
          handler: guard(async ({ rawInput, attachments, signal }) => {
            const value = readCommandInput(rawInput, config.maxSketchBytes);
            requireThat(attachments.length === 1 && attachments[0].type === 'image'
              && attachments[0].attachment.mediaType === 'image/png', 'BAD_IMAGE', '请提交一张画板 PNG 图片。');
            const reference = attachments[0].attachment;
            const image = await ctx.attachments.readImage(reference, signal);
            signal.throwIfAborted();
            return project.commitSketch(agent.session, value, image.data, image.ref);
          }),
        }));
      });
      commands.set(agent, dispose);
    }

    const current = project.load(agent.session, { initialize: false });
    if (!current.state.teamInitialized) {
      if (current.projection.teamChoice === null) await ctx.agentTeams.setEnabled(agent, true, signal);
      const latest = project.load(agent.session, { initialize: false });
      if (latest.initialized && !latest.state.teamInitialized) {
        latest.state.teamInitialized = true;
        project.save(latest);
      }
    }
    research.reconcile(agent);
  }

  const start = (agent, signal) => activate(agent, signal).catch(error => {
    if (!signal?.aborted) ctx.logger.warn('dsh-ppt session setup: ' + String(error.message ?? error));
  });
  ctx.on('agent/created', ({ agent, signal }) => start(agent, signal));
  ctx.on('agent-preset/selected', (sessionId) => { void start(ctx.agents.get(sessionId)); });
  ctx.on('agent/disposed', ({ agent }) => {
    skillSearch.clear(agent.session);
    extraction.clear(agent.session);
    commands.delete(agent);
  });
}
