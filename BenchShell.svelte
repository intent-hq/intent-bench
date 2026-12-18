<script module lang="ts">
  // Retained workspace shells share one poller per renderer. The derived
  // store releases its listeners and timer when the last subscriber leaves.
  let sharedRemote: ReturnType<typeof import('./bench-remote').remoteBenchRows> | undefined;
</script>

<script lang="ts">
  import { muteStorageKey, readPersonal, savePersonal } from './bench-personal';
  import { conversationPanelId, renameWorkspaceTitle } from '$features/desktop-views/sdk/workspace';
  import { ChiefCard, HomeAssistantPanels } from '$features/desktop-views/sdk/assistant';
  import { setContext, untrack, type Snippet } from 'svelte';
  import {
    IntentMarkLoader,
    getPanelKeyboardShortcuts,
    prompt,
    notify,
  } from '$features/desktop-views/sdk/ui';
  import { m } from '$shared/paraglide/messages.js';
  import {
    type BenchRendererReport,
    type BenchSidebarRow,
    type BenchViewMode,
  } from '$features/desktop-views/sdk/contracts';
  import {
    claimNavigation,
    openAndShowWorkspace,
    listenForBenchCommands,
    navigateToSettings,
  } from '$features/desktop-views/sdk/navigation';
  import { hasCapability, formatConnectionLabel } from '$features/desktop-views/sdk/platform';
  import {
    benchMarkReadRequested,
    benchReportRequested,
    benchLabelRequested,
    benchRenameRequested,
    selectWorkspaceById,
    selectCanUseWorkspaceBrowser,
    selectIsCollaboratorOnlyClient,
    selectIsWorkspaceCollaborator,
    selectWorkspaceListLoadedForBackend,
    selectBenchView,
    selectIsRailMachineShown,
    selectDaemonHealth,
    selectPrincipalSnapshot,
    selectHiddenSidebarTabIds,
    selectOnboardingActive,
    setShowCreateModal,
    setWorkspaceLabel,
    togglePinWorkspace,
    selectPanelIds,
    createPanelTerminalRequested,
    openWorkspaceBrowser,
    store,
    selectBackendConnections,
    selectCurrentConnection,
    selectCurrentConnectionId,
  } from '$features/desktop-views/sdk/state';
  import BenchNavigation from './BenchNavigation.svelte';
  import BenchUsage from './BenchUsage.svelte';
  import { hasUsageView } from './bench-usage';
  import BenchVoice from './BenchVoice.svelte';
  import { selectHomePersistenceScope } from '$features/desktop-views/sdk/home';
  import {
    benchMembershipKey,
    initialBenchSectionsState,
    setBenchSections,
    type BenchSectionsState,
    toggleBenchPreference,
  } from '$features/desktop-views/sdk/preferences';
  import { remoteUnreadKeys } from './bench-remote-unread';
  import { selectBenchRows } from './bench-selectors';
  import { announceBenchRead, remoteBenchRows } from './bench-remote';

  let {
    workspaceId = '',
    active = true,
    loading = false,
    children,
    showingWorkspace = $bindable(true),
  }: {
    workspaceId?: string;
    active?: boolean;
    loading?: boolean;
    children?: Snippet;
    showingWorkspace?: boolean;
  } = $props();

  const id = untrack(() => workspaceId);
  const collaboratorOnly = selectIsCollaboratorOnlyClient();
  const benchWindow = selectBenchView();
  const frameHosted = $derived(hasCapability('windowChrome') && $benchWindow === true);
  const rows = selectBenchRows();
  const listReady = store.createSelector((state) =>
    selectWorkspaceListLoadedForBackend.select(state, state.connections.windowBackendId),
  )();
  const scope = selectHomePersistenceScope();
  const personal = store.createSelector((state) => state.benchSections)();
  const principal = selectPrincipalSnapshot();
  const health = selectDaemonHealth();
  const onboarding = selectOnboardingActive();
  const panels = selectPanelIds(id);
  const hidden = selectHiddenSidebarTabIds();
  const browser = selectCanUseWorkspaceBrowser(id);
  const guest = selectIsWorkspaceCollaborator(id);
  const connectionId = selectCurrentConnectionId();
  const currentHost = selectCurrentConnection();
  const machineShown = selectIsRailMachineShown();
  const pendingMachine = store.createSelector((state) => state.machineRail.pendingId)();
  const currentLabel = $derived(
    $currentHost && !$currentHost.isLocal ? formatConnectionLabel($currentHost) : m.bench_local(),
  );

  const storageKey = $derived($principal ? 'bench.sections:' + $principal.principal.id : null);

  $effect.pre(() => {
    const key = storageKey;
    if (!frameHosted || !active) return;
    function load() {
      store.dispatch(setBenchSections(readPersonal(key) ?? initialBenchSectionsState));
    }
    load();
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === muteStorageKey) load();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  });

  const { rows: remote } = (sharedRemote ??= remoteBenchRows(
    selectBackendConnections(),
    connectionId,
    scope,
  ));
  let voiceHost = $state<HTMLDivElement>();

  let destination = $state<'assistant' | 'usage' | null>(null);
  let pending = $state<symbol | null>(null);
  let failed = $state('');

  function beginSwitch() {
    const token = Symbol();
    pending = token;
    failed = '';
    return () => {
      if (pending === token) pending = null;
    };
  }

  function selectDestination(next: typeof destination) {
    claimNavigation();
    pending = null;
    failed = '';
    destination = next;
  }

  async function openWorkspace(targetId: string, agent?: string) {
    if (targetId === workspaceId && !agent) return selectDestination(null);
    const finish = beginSwitch();
    const token = pending;
    try {
      const opened = await openAndShowWorkspace(targetId, {
        query: agent ? { bench: '1', agent } : { bench: '1' },
      });
      if (pending === token && opened) destination = null;
    } catch {
      if (pending === token) failed = m.workspace_loader_errorLoading_title();
    } finally {
      finish();
    }
  }

  const view = $derived<'loading' | BenchViewMode>(
    pending || ($pendingMachine && !destination)
      ? 'loading'
      : (destination ?? (workspaceId || $collaboratorOnly ? 'workspace' : 'assistant')),
  );

  $effect(() => {
    if (!active || !$machineShown) {
      pending = null;
      failed = '';
      destination = null;
    }
  });

  // A visit is an edge, not a subscription to future assistant replies.
  $effect(() => {
    if (!active || !$machineShown || !$listReady || view !== 'workspace' || !workspaceId ||
        !$connectionId || $collaboratorOnly || $guest || $pendingMachine) return;
    const connection = $connectionId;
    const target = workspaceId;
    let visited = false;
    function visit() {
      if (visited || document.hidden || !document.hasFocus()) return;
      visited = true;
      void store.dispatch(benchMarkReadRequested({ workspaceId: target }))
        .then((saved) => {
          if (saved) announceBenchRead(connection, target);
          else visited = false;
        })
        .catch(() => { visited = false; });
    }
    untrack(visit);
    document.addEventListener('visibilitychange', visit);
    window.addEventListener('focus', visit);
    return () => {
      document.removeEventListener('visibilitychange', visit);
      window.removeEventListener('focus', visit);
    };
  });

  function saveSections(value: BenchSectionsState) {
    if (storageKey) savePersonal(storageKey, $personal, value);
    store.dispatch(setBenchSections(value));
  }

  function changeSections(next: BenchSectionsState) {
    const previous = $personal;
    const key = storageKey;
    saveSections(next);
    notify.undoable(m.bench_section_changed(), {
      undoLabel: m.bench_section_undo(),
      onUndo: () => {
        if (key === storageKey && $personal === next) saveSections(previous);
      },
    });
  }

  async function editWorkspace(
    connection: string,
    workspaceId: string,
    action: string,
    currentTitle?: string,
  ) {
    const owner = storageKey;
    const source = $connectionId;
    if (!owner || !source) return;
    if (action === 'rename') {
      const title = (
        await prompt({
          title: m.chat_toolClassifier_renameWorkspace_label(),
          field: { required: true, initialValue: currentTitle ?? '' },
        })
      )?.trim();
      if (!title || title === currentTitle || owner !== storageKey || source !== $connectionId)
        return;
      if (!connection || connection === source) {
        const workspace = selectWorkspaceById.select(store.state, workspaceId);
        if (!workspace) return notify.error(m.workspace_client_updateFailed_error());
        await renameWorkspaceTitle(workspace, title);
        return;
      }
      store.dispatch(benchRenameRequested(connection, workspaceId, title, source));
      return;
    }
    let label: string | null;
    if (action === 'label-clear') label = null;
    else if (action === 'label-new') {
      const value = await prompt({
        title: m.home_workspaceLabel_dialog_title(),
        field: { required: true, initialValue: '' },
      });
      if (!value?.trim() || owner !== storageKey || source !== $connectionId) return;
      label = value.trim();
      if (label.toLowerCase() === 'pinned')
        return notify.error(m.home_workspaceLabel_error_reserved());
      if ([...label].length > 64)
        return notify.error(m.home_workspaceLabel_error_tooLong({ max: '64' }));
    } else if (action.startsWith('label:')) label = action.slice(6);
    else return;
    if (!connection || connection === source) {
      store.dispatch(setWorkspaceLabel(workspaceId, label));
      return;
    }
    store.dispatch(benchLabelRequested(connection, workspaceId, label));
  }

  function handleWorkspaceMenuAction(
    connection: string,
    wsId: string,
    action: string,
    title?: string,
  ) {
    const key = benchMembershipKey(connection || $connectionId, wsId);
    if (action === 'follow' || action === 'mute') {
      const field = action === 'follow' ? 'following' : 'muted';
      changeSections(toggleBenchPreference($personal, field, [key]));
      return;
    }
    void editWorkspace(connection, wsId, action, title);
  }

  const reportPayload = $derived.by<BenchRendererReport | null>(() => {
    // An empty list is authoritative only after this machine's first workspace load.
    if (!frameHosted || !active || !$listReady) return null;
    const mappedRows: BenchSidebarRow[] = $rows.map((row) => ({
      id: row.id,
      connection: $connectionId,
      host: currentLabel,
      isShownMachine: true,
      title: row.title,
      label: row.label ?? null,
      repository: row.repository,
      pinned: row.pinned,
      waiting: row.waiting,
      sent: row.sent,
      created: row.created,
      status: {
        displayStatus: row.status.displayStatus,
        activity: row.status.activity,
        attention: row.status.attention,
        waiting: row.status.waiting,
      },
      agents: row.agents,
      directAgents: row.directAgents,
    }));
    return {
      connectionId: $connectionId,
      hostLabel: currentLabel,
      isLocalHost: $currentHost?.isLocal ?? true,
      principalId: $principal?.principal.id ?? null,
      workspaceId,
      view: view === 'loading' ? 'workspace' : view,
      inboxCount: 0,
      remoteUnreadKeys: active ? remoteUnreadKeys($remote, storageKey ? $personal : null) : [],
      collaboratorOnly: $collaboratorOnly,
      onboarding: $onboarding,
      health: $health,
      canZoomToggle: Boolean(id && $panels.length > 1),
      canNewBrowser: Boolean(
        id && $browser && hasCapability('browserPanel') && !$hidden.includes('browser'),
      ),
      canNewTerminal: Boolean(id && !$guest && !$hidden.includes('shell')),
      rows: mappedRows,
    };
  });

  $effect(() => {
    const payload = reportPayload;
    if (!payload) return;
    store.dispatch(benchReportRequested(payload));
  });

  $effect(() => {
    if (!frameHosted || !active) return;
    return listenForBenchCommands((command) => {
      if (!command || typeof command !== 'object' || !('type' in command)) return;
      switch (command.type) {
        case 'openWorkspace':
          void openWorkspace(command.workspaceId, command.agentId);
          break;
        case 'setView':
          if (command.view === 'assistant') selectDestination('assistant');
          else if (command.view === 'workspace') selectDestination(null);
          else if (command.view === 'usage' && hasUsageView) selectDestination('usage');
          break;
        case 'newWorkspace':
          store.dispatch(setShowCreateModal(true));
          break;
        case 'openSettings':
          void navigateToSettings();
          break;
        case 'zoomToggle':
          if (id) getPanelKeyboardShortcuts(id)?.executeAction('zoom-toggle');
          break;
        case 'newBrowser':
          if (id) store.dispatch(openWorkspaceBrowser(id, 'about:blank', conversationPanelId(id)));
          break;
        case 'newTerminal':
          if (id) {
            const source = conversationPanelId(id);
            store.dispatch(
              source
                ? createPanelTerminalRequested(id, source, 'adjacent')
                : createPanelTerminalRequested(id),
            );
          }
          break;
        case 'toggleVoice':
          voiceHost?.querySelector('button')?.click();
          break;
        case 'togglePin':
          store.dispatch(togglePinWorkspace(command.workspaceId));
          break;
        case 'workspaceMenuAction':
          handleWorkspaceMenuAction(
            command.connection,
            command.workspaceId,
            command.action,
            command.title,
          );
          break;
      }
    });
  });

  setContext('bench-workspace-created', () => {
    if (!active || view !== 'assistant' || $collaboratorOnly || !$scope) return;
    const owner = $scope;
    const connection = $connectionId;
    const ownsNavigation = claimNavigation();
    return (createdId: string) => {
      if (
        !active ||
        view !== 'assistant' ||
        $collaboratorOnly ||
        owner !== $scope ||
        connection !== $connectionId ||
        !ownsNavigation()
      )
        return;
      void openWorkspace(createdId);
    };
  });

  $effect(() => {
    showingWorkspace = view === 'workspace' && !loading && $machineShown;
    if (!active || ($collaboratorOnly && destination)) destination = null;
  });
</script>

<div class="flex h-full min-w-0 bg-sidebar" data-bench>
  {#if !frameHosted && active}
    <BenchNavigation
      remote={$remote}
      {active}
      {workspaceId}
      {view}
      onAssistant={$collaboratorOnly ? undefined : () => selectDestination('assistant')}
      onUsage={hasUsageView && !$collaboratorOnly ? () => selectDestination('usage') : undefined}
      onWorkspace={openWorkspace}
      onWorkspaceAction={editWorkspace}
      onRemoteStart={beginSwitch}
    />
  {:else if frameHosted && active && !$collaboratorOnly}
    <div bind:this={voiceHost} class="sr-only">
      <BenchVoice
        workspaceId={view === 'workspace' ? id : ''}
        onAssistant={() => selectDestination('assistant')}
      />
    </div>
  {/if}

  {#if failed}<p role="alert">{failed}</p>{/if}

  {#if view === 'loading' || (view === 'workspace' && loading)}
    <div
      role="status"
      aria-label={m.hud_system_workspacesLoading_label()}
      class="flex min-w-0 flex-1 items-center justify-center rounded-xl bg-background"
      data-bench-loading
    >
      <IntentMarkLoader size={32} />
    </div>
  {:else if active && view === 'assistant' && !$collaboratorOnly}
    <div class="min-w-0 flex-1 py-2 pr-2" class:pl-2={frameHosted}>
      <HomeAssistantPanels><ChiefCard /></HomeAssistantPanels>
    </div>
  {:else if active && view === 'usage' && !$collaboratorOnly}
    <div class="min-w-0 flex-1 py-2 pr-2" class:pl-2={frameHosted}>
      <BenchUsage />
    </div>
  {/if}

  {#if children}
    <div
      class="relative min-w-0 flex-1"
      hidden={view !== 'workspace' || loading}
      inert={view !== 'workspace' || loading}
    >
      {@render children()}
    </div>
  {/if}
</div>
