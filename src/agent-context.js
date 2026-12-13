// These are the non-plugin tools needed in each PPT role. The PPT tools have
// their own per-step admission checks in registerTools, including side tasks.
const rootTools = new Set([
  'read', 'read_image', 'glob', 'grep', 'write', 'edit', 'pwsh', 'bash',
  'ask_user_question', 'subagent', 'list_subagent_models', 'wait_agent', 'send_message',
  'web_search', 'web_fetch',
]);
const searchTools = new Set(['web_search', 'web_fetch']);
const repairTools = new Set(['read_image']);

function keepTool(name, role) {
  // DSH owns the child's response channel and reserves the PTC entry.
  // Neither name can be passed to tools.restrict().
  if (name === 'structured_output' || name === 'run_code' || name.startsWith('ppt_')) return true;
  if (role === 'research') return searchTools.has(name);
  if (name.startsWith('mcp__playwright__')) return true;
  return (role === 'fix' ? repairTools : rootTools).has(name);
}

export function scopePptContext(ctx, rootFor, isPptRoot, research) {
  const scopes = new Map();
  function roleFor(agent) {
    const root = rootFor(agent);
    if (!isPptRoot(root)) return;
    return root === agent ? 'root' : research.roleOf(agent) ?? 'helper';
  }

  function update(agent) {
    if (!agent?.ctx) return;
    const role = roleFor(agent);
    const previous = scopes.get(agent);
    if (previous?.role === role) return;
    scopes.delete(agent);
    previous?.dispose();
    if (!role) return;
    const scope = agent.ctx.inject(['tools'], scoped => {
      // Always query the agent scope, including tools inherited from its preset.
      const denied = new Set();
      function restrict() {
        const tools = scoped.tools;
        // On 0.3, included registries can enable a tool (e.g. Team) later
        // without a tools/change event. Deny those catalog names up front.
        const visible = tools.getAll ? [...tools.getAll(), ...tools.getAll(agent)] : tools.definitions(agent);
        const deny = [...new Set(visible.map(tool => tool.name))]
          .filter(name => !denied.has(name) && !keepTool(name, role));
        if (!deny.length) return;
        for (const name of deny) denied.add(name);
        scoped.tools.restrict({ deny });
      }
      scoped.on('tools/change', restrict);
      restrict();
    });
    scopes.set(agent, { role, dispose: () => scope.dispose() });
  }

  ctx.on('agent/created', ({ agent }) => update(agent));
  ctx.on('agent-preset/selected', id => update(ctx.agents.get(id)));
  // The child only becomes a named resident after agent/created.
  ctx.on('subagent/start', ({ id }) => update(ctx.agents.get(id)));
  ctx.on('agent/inbox/claimed', ({ agent }) => update(agent));
  ctx.on('agent/disposed', ({ agent }) => { scopes.delete(agent); });
  for (const agent of ctx.agents.list?.() ?? []) update(agent);
  ctx.effect(() => async () => {
    const active = [...scopes.values()];
    scopes.clear();
    await Promise.all(active.map(scope => scope.dispose()));
  });

  // Tool schemas are filtered at registration scope. Remove stale help for
  // hidden tools too, leaving host policy, identity and runtime sections intact.
  ctx.on('system-prompt/assemble', async (_assembly, { agent }, next) => {
    const value = await next();
    const role = roleFor(agent);
    if (!role) return value;
    return { ...value, sections: value.sections.filter(({ name }) => {
      if (name === 'mcp-resource-servers') return false;
      if (name.startsWith('mcp:')) return role !== 'research' && name === 'mcp:playwright';
      if (name.startsWith('tool:')) return keepTool(name.slice(5), role);
      return true;
    }) };
  });
  // Also cover preset-provided skill invocations and empty catalog refreshes
  // on resumed sessions. Never modify existing history or teacher messages.
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const decision = await next();
    if (decision.kind !== 'enter' || !roleFor(agent)) return decision;
    const messages = decision.messages.filter(({ source }) =>
      source?.kind !== 'skill-catalog' && source?.kind !== 'skill-invocation');
    return messages.length === decision.messages.length ? decision : { ...decision, messages };
  });
}
