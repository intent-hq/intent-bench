// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { writable } from 'svelte/store';
import type { ConnectionRecord } from '$shared/types/connections';
import type { BenchWorkspace } from '$shared/types/bench';
import type { benchWorkspacesRequested } from '$store/renderer/slices/connections/connections-slice';
import { remoteBenchRows } from './bench-remote';

const dispatch = vi.hoisted(() => vi.fn());
vi.mock('$store/renderer/store', async () =>
  (await import('$store/renderer/utils/test-helpers/store-mock')).createAppStoreMockModule({
    dispatch,
  }),
);
vi.mock('$lib/utils/connection-label', () => ({
  formatConnectionLabel: (host: ConnectionRecord) => host.id,
}));

it('keeps healthy hosts visible, coalesces slow reads and drops results from an old account', async () => {
  vi.useFakeTimers();
  const requests: ReturnType<typeof benchWorkspacesRequested>[] = [];
  dispatch.mockImplementation((action) => requests.push(action));
  const hosts = writable(['a', 'b'].map((id) => ({ id }) as ConnectionRecord));
  const scope = writable<string | null>('one');
  const remote = remoteBenchRows(hosts, writable('local'), scope);
  const snapshots: string[][] = [];
  const stop = remote.rows.subscribe((rows) => snapshots.push(rows.map((row) => row.id)));
  const result = (id: string) => [{ id } as BenchWorkspace];
  try {
    expect(requests[0].payload).toEqual(['a', true]);
    requests[0].success(result('healthy'));
    requests[1].failure(new Error('offline'));
    await vi.advanceTimersByTimeAsync(0);
    const count = snapshots.length;
    remote.reconnect();
    remote.reconnect();
    expect(snapshots).toHaveLength(count);
    expect(requests.map((action) => action.payload[0])).toEqual(['a', 'b', 'b']);
    requests[2].success(result('back'));
    await vi.advanceTimersByTimeAsync(120000);
    expect(requests).toHaveLength(5);
    expect(requests[3].payload).toEqual(['a', false]);
    expect(snapshots.at(-1)).toEqual(['healthy', 'back']);
    scope.set('two');
    expect(snapshots.at(-1)).toEqual([]);
    requests[3].success(result('private'));
    requests[4].failure(new Error('expired'));
    requests[5].success(result('new'));
    await vi.advanceTimersByTimeAsync(0);
    expect(snapshots.at(-1)).toEqual(['new']);
  } finally {
    stop();
    vi.useRealTimers();
  }
});

it('refreshes missed polls on return without repeating healthy requests on every focus', async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const requests: ReturnType<typeof benchWorkspacesRequested>[] = [];
  dispatch.mockImplementation((action) => requests.push(action));
  const hosts = writable([{ id: 'mac' } as ConnectionRecord]);
  const remote = remoteBenchRows(hosts, writable('local'), writable('account'));
  const stop = remote.rows.subscribe(() => {});
  try {
    requests[0].success([]);
    await vi.advanceTimersByTimeAsync(120000);
    expect(requests).toHaveLength(1);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(requests).toHaveLength(2);
    requests[1].success([]);
    await vi.advanceTimersByTimeAsync(0);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(requests).toHaveLength(2);
  } finally {
    stop();
    hidden.mockRestore();
    vi.useRealTimers();
  }
});

it('keeps groups during connection updates and shares reads between retained shells', async () => {
  const requests: ReturnType<typeof benchWorkspacesRequested>[] = [];
  dispatch.mockImplementation((action) => requests.push(action));
  const hosts = writable([{ id: 'mac' } as ConnectionRecord]);
  const scope = writable('account');
  const remote = remoteBenchRows(hosts, writable('local'), scope);
  const snapshots: string[][] = [];
  const stop = remote.rows.subscribe((rows) => snapshots.push(rows.map((row) => row.id)));
  const second = remote.rows.subscribe(() => {});
  try {
    requests[0].success([{ id: 'work' } as BenchWorkspace]);
    await vi.waitFor(() => expect(snapshots.at(-1)).toEqual(['work']));
    hosts.set([{ id: 'mac' } as ConnectionRecord]);
    expect(snapshots.at(-1)).toEqual(['work']);
    expect(requests).toHaveLength(1);
    scope.set('another');
    expect(snapshots.at(-1)).toEqual([]);
    requests[1].success([]);
  } finally {
    second();
    stop();
  }
});

it('invalidates only the visited host and rejects an older unread response', async () => {
  let receive!: (event: { data: unknown }) => void;
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      set onmessage(fn: typeof receive) {
        receive = fn;
      }
      close() {}
    },
  );
  vi.useFakeTimers();
  const requests: ReturnType<typeof benchWorkspacesRequested>[] = [];
  dispatch.mockImplementation((action) => requests.push(action));
  const hosts = writable(['a', 'b'].map((id) => ({ id }) as ConnectionRecord));
  const remote = remoteBenchRows(hosts, writable('local'), writable('account'));
  const snapshots: boolean[][] = [];
  const stop = remote.rows.subscribe((rows) => snapshots.push(rows.map((row) => row.waiting)));
  const result = (waiting: boolean) => [{ id: 'same', waiting } as BenchWorkspace];
  try {
    requests[0].success(result(true));
    requests[1].success(result(true));
    await vi.advanceTimersByTimeAsync(60000);
    receive({ data: { connection: 'a', workspaceId: 'same' } });
    expect(snapshots.at(-1)).toEqual([false, true]);
    expect(requests).toHaveLength(5);
    expect(requests[4].payload).toEqual(['a', true]);
    requests[4].success(result(false));
    requests[2].success(result(true));
    requests[3].success(result(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(snapshots.at(-1)).toEqual([false, true]);
    await vi.advanceTimersByTimeAsync(60000);
    requests[5].success(result(true));
    requests[6].success(result(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(snapshots.at(-1)).toEqual([true, true]);
  } finally {
    stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it('supersedes a pre-switch request even on a brief visit to another machine', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const requests: ReturnType<typeof benchWorkspacesRequested>[] = [];
  dispatch.mockImplementation((action) => requests.push(action));
  const hosts = writable([{ id: 'remote' } as ConnectionRecord]);
  const remote = remoteBenchRows(hosts, writable('local'), writable('account'));
  const seen: string[] = [];
  const stop = remote.rows.subscribe((rows) => seen.push(...rows.map((row) => row.id)));
  try {
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(requests[1].payload).toEqual(['remote', true]);
    requests[1].success([{ id: 'fresh' } as BenchWorkspace]);
    requests[0].success([{ id: 'old' } as BenchWorkspace]);
    await vi.waitFor(() => expect(seen).toEqual(['fresh']));
  } finally {
    stop();
    hidden.mockRestore();
  }
});
