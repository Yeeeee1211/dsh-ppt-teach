import { newId, requireThat, textField } from './store.js';

export const PAGE_FIX_LIMIT = 3;
export const isPageFixMessage = message => /^dsh-ppt-page-fix-[a-f0-9]{32}$/.test(message.id ?? '');
export const isPageFixName = name => typeof name === 'string' && name.split('/').at(-1).startsWith('ppt-fix-page-');
export const pageJobFor = (state, childId) => state.pageFixes.find(job => job.status === 'running' && job.childId === childId);
export const pendingPageJobs = state => state.pageFixes.filter(job => job.status === 'requested');
export const hasPageFix = (state, id) => state.pageFixes.some(job => job.pageId === id);

export function pageFixView(state, id) {
  const jobs = state.pageFixes.filter(job => job.pageId === id);
  const first = jobs[0];
  return first && { id: first.id, status: first.status, more: jobs.length > 1 };
}

// Keep the original queue position until a child actually starts. Further feedback during
// execution gets a separate job, whose base revision is resolved after its predecessor.
export function enqueuePageFix(state, page, sketches, note) {
  requireThat(sketches.length || note, 'PPT_STAGE', '请先填写本页备注、圈画或重画草图。');
  let job = state.pageFixes.find(item => item.pageId === page.id && item.status !== 'running');
  if (!job) {
    job = { id: newId('fix'), pageId: page.id, status: 'queued', sketches: [], note: '' };
    state.pageFixes.push(job);
  }
  requireThat(job.status !== 'failed', 'PPT_STAGE', '请先重试或撤回未完成的修复。');
  job.note = textField([job.note, note].filter(Boolean).join('\n'), 2000, '合并后的本页备注');
  job.sketches = [...new Set([...job.sketches, ...sketches])];
  requireThat(job.sketches.length <= 16, 'SKETCH_LIMIT', '本页已有 16 张待处理的批注图，请在本次修复完成后再提交。');
  delete state.approvals[page.id];
  state.finalRevision = null;
}

export function bindPageFix(state, child) {
  const job = pendingPageJobs(state).find(item => item.name === child.name.split('/').at(-1));
  if (!job) return;
  job.childId = child.id;
  job.status = 'running';
  job.seen = [];
  return job;
}

export function failPageFix(job) {
  job.status = 'failed';
  delete job.childId;
  delete job.messageId;
  delete job.name;
  delete job.seen;
}

// Only the host owns the queue. Reserve a slot before sending a message, including when
// the root is still busy or the UI has switched to a different conversation.
export function createPageFixQueue({ project, ctx, isPptRoot, sideTask = () => false }) {
  const sent = new WeakMap();
  function dispatch(root) {
    if (!isPptRoot(root)) return;
    const { session } = root;
    const messages = sent.get(session) ?? new Map();
    sent.set(session, messages);
    for (;;) {
      const p = project.load(session, { initialize: false });
      const { state, deck } = p;
      const busy = state.fixRuns.filter(run => run.status === 'running').length + pendingPageJobs(state).length;
      if (!deck || state.round || busy >= PAGE_FIX_LIMIT) return;
      const job = state.pageFixes.find((item, index, all) => item.status === 'queued'
        && all.findIndex(other => other.pageId === item.pageId) === index);
      if (!job) return;
      const index = deck.slides.findIndex(slide => slide.id === job.pageId);
      if (index < 0 || state.publishedRevision !== deck.revision) {
        failPageFix(job);
        project.save(p);
        continue;
      }
      job.status = 'requested';
      job.pageRevision = deck.slides[index].revision;
      job.messageId = newId('dsh-ppt-page-fix');
      job.name = 'ppt-fix-page-' + job.messageId.slice(-12);
      project.save(p);
      messages.set(job.messageId, null);
      const message = {
        id: job.messageId, role: 'user', source: { kind: 'user' },
        content: [{ type: 'text', text: '请修复第 ' + (index + 1) + ' 页。用 subagent 启动 ' + job.name
          + '，只负责该页。请让它用 ppt_page_context({}) 获取最新意见和源码，修复后调用 ppt_page_verify，完成后由系统交回审核。'
          + (job.note ? '\n本页备注：' + job.note : '') }],
      };
      try {
        if (root.status === 'running' && root.steer && !sideTask(session)) root.steer(message);
        else root.followup(message);
      } catch (error) {
        ctx.logger.warn('dsh-ppt page fix: ' + String(error?.message ?? error));
        messages.delete(message.id);
        const current = project.load(session, { initialize: false });
        const unsent = pendingPageJobs(current.state).find(item => item.messageId === message.id);
        if (unsent) {
          failPageFix(unsent);
          project.save(current);
        }
      }
    }
  }

  function release(session, id) {
    sent.get(session)?.delete(id);
    const root = ctx.agents.get(session.id);
    if (!isPptRoot(root)) return;
    const p = project.load(session, { initialize: false });
    const job = pendingPageJobs(p.state).find(item => item.messageId === id);
    if (!job) return;
    failPageFix(job);
    project.save(p);
    dispatch(root);
  }

  return {
    dispatch,
    claim(session, id, turn) {
      const messages = sent.get(session);
      if (messages?.has(id)) messages.set(id, turn);
    },
    discard: release,
    end(session, turn) {
      for (const [id, claimed] of sent.get(session) ?? []) {
        if (claimed === turn) release(session, id);
      }
    },
    started(session, job) { sent.get(session)?.delete(job.messageId); },
    reconcile(p) {
      let changed = false;
      for (const job of p.state.pageFixes) {
        if ((job.status === 'requested' && !sent.get(p.session)?.has(job.messageId))
          || (job.status === 'running' && !p.state.fixRuns.some(run => run.childId === job.childId && run.status === 'running'))) {
          if (job.status === 'running') project.settlePageFix(p, job, false);
          failPageFix(job);
          changed = true;
        }
      }
      return changed;
    },
  };
}
