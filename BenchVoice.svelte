<script lang="ts">
  import { AssistantVoice } from '$features/desktop-views/sdk/assistant';
  import { validVoiceTarget } from './bench-voice-target';
  import { conversationPanelId } from '$features/desktop-views/sdk/workspace';
  import { m } from '$shared/paraglide/messages.js';
  import { CHIEF_WORKSPACE_ID } from '$features/desktop-views/sdk/contracts';
  import {
    assistantBackendId,
    formatConnectionLabel,
    hasCapability,
  } from '$features/desktop-views/sdk/platform';
  import {
    localAssistantMessageRequested,
    selectAgentSession,
    store,
    selectActiveTab,
    selectFocusedPanelId,
    selectPanels,
    selectPrincipalActionContext,
    selectWorkspaceById,
    selectCurrentConnection,
    selectCurrentConnectionId,
    selectChiefActiveAgentId,
    selectChiefThreads,
    sendMessage,
    selectHasResolvableProvider,
  } from '$features/desktop-views/sdk/state';
  import { type AssistantVoiceContext } from '$features/desktop-views/sdk/ui';

  let {
    workspaceId,
    onAssistant,
    shortcutOnly = false,
  }: { workspaceId: string; onAssistant: () => void; shortcutOnly?: boolean } = $props();
  const provider = selectHasResolvableProvider();
  // Older hosts and Intent Web can only reach the Assistant of the machine in view.
  const reachesLocal = Boolean(localAssistantMessageRequested) && hasCapability('windowChrome');
  let voice = $state<ReturnType<typeof AssistantVoice>>();
  export function start() {
    voice?.start();
  }
  let identity: string | null = null;
  let target: string | undefined;
  let connection: string | null = null;
  function currentThread() {
    const threads = selectChiefThreads.select(store.state);
    const selected = selectChiefActiveAgentId.select(store.state);
    return (
      threads.find((t) => t.agentId === selected) ??
      threads.find((t) => t.isActive) ??
      threads.find((t) => t.messageCount > 0) ??
      threads[0]
    )?.agentId;
  }
  function captureContext(): AssistantVoiceContext | null {
    identity = selectPrincipalActionContext.select(store.state);
    target = currentThread();
    connection = selectCurrentConnectionId.select(store.state);
    return currentContext();
  }
  // A browser, spec or file beside the chat can hold focus; the chat still names the agent in use.
  function visibleChat() {
    const panelId = conversationPanelId(workspaceId);
    const panel = panelId ? selectPanels.select(store.state, workspaceId)[panelId] : undefined;
    const tab = panel?.tabs.find((item) => item.id === panel.activeTabId);
    return panelId && tab?.agentId && selectAgentSession.select(store.state, tab.agentId)
      ? { panelId, tab }
      : undefined;
  }
  function currentContext(): AssistantVoiceContext | null {
    if (!workspaceId || !valid(null)) return null;
    const workspace = selectWorkspaceById.select(store.state, workspaceId);
    if (!workspace) return null;
    const focused = selectActiveTab.select(store.state, workspaceId);
    const chat = focused?.agentId ? undefined : visibleChat();
    const tab = chat?.tab ?? focused;
    const host = selectCurrentConnection.select(store.state);
    const machine = host?.isLocal ? m.bench_local() : host && formatConnectionLabel(host);
    const agent = tab?.agentId ? selectAgentSession.select(store.state, tab.agentId) : undefined;
    const context = {
      connectionId: selectCurrentConnectionId.select(store.state),
      workspaceId,
      panelId:
        chat?.panelId ?? selectFocusedPanelId.select(store.state, workspaceId) ?? undefined,
      tabId: tab?.id,
      agentId: tab?.agentId,
      label: [machine, workspace.title, agent?.name || tab?.type].filter(Boolean).join(' · '),
      ...(chat && focused ? { focusedTab: { id: focused.id, type: focused.type } } : {}),
    };
    return context;
  }
  function valid(context: AssistantVoiceContext | null) {
    if (
      !identity ||
      identity !== selectPrincipalActionContext.select(store.state) ||
      connection !== selectCurrentConnectionId.select(store.state)
    )
      return false;
    if (!context) return true;
    const { workspaceId: id, panelId, agentId } = context;
    if (!id || context.connectionId !== connection) return false;
    return validVoiceTarget(
      context,
      selectWorkspaceById.select(store.state, id)?.status,
      selectAgentSession.select(store.state, agentId),
      panelId ? selectPanels.select(store.state, id)[panelId]?.tabs : undefined,
    );
  }
  function withContext(
    text: string,
    context: (AssistantVoiceContext & { backendId?: string }) | null,
  ) {
    return context
      ? text + '\n\nIntent context: ' + JSON.stringify({ ...context, label: undefined })
      : text;
  }
  async function send(text: string, context: AssistantVoiceContext | null) {
    if (!valid(context)) throw new Error('Assistant context changed');
    if (reachesLocal) {
      const host = selectCurrentConnection.select(store.state);
      const backendId = host ? assistantBackendId(host) : null;
      const { ok } = await store.dispatch(
        localAssistantMessageRequested({
          text: withContext(text, context && backendId ? { ...context, backendId } : context),
        }),
      );
      if (!ok) throw new Error('Assistant unavailable');
      return;
    }
    // Reject a stale destination before navigating away from the source chat.
    if (target && currentThread() !== target) throw new Error('Assistant thread changed');
    onAssistant();
    for (let i = 0; i < 50 && !currentThread() && valid(context); i++)
      await new Promise((resolve) => setTimeout(resolve, 100));
    const thread = currentThread();
    if (!thread || (target && target !== thread) || !valid(context))
      throw new Error('Assistant unavailable');
    store.dispatch(
      sendMessage(thread, {
        wsId: CHIEF_WORKSPACE_ID,
        text: withContext(text, context),
        agentName: 'Assistant',
      }),
    );
  }
</script>

<div class="bench-voice contents">
  <AssistantVoice
    bind:this={voice}
    {shortcutOnly}
    {captureContext}
    currentContext={workspaceId ? currentContext : undefined}
    validateContext={async (context) => valid(context)}
    {send}
    available={$provider}
  />
</div>

<style>
  /* Older hosts use raw color channels, which leave the panel transparent. */
  .bench-voice :global(.assistant-voice) {
    background: hsl(var(--background));
    color: hsl(var(--foreground));
    border: 1px solid hsl(var(--border));
  }
</style>
