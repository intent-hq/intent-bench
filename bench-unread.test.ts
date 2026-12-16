import { expect, it } from 'vitest';
import type { BenchWorkspace } from '$shared/types/bench';
import { showBenchUnread } from './bench-unread';

it('tracks a reply during work and shows it on idle even with a pending hook', () => {
  const row: Pick<BenchWorkspace, 'waiting' | 'status'> = {
    waiting: false,
    status: { activity: 'agent_running', waiting: true },
  };
  row.waiting = true;
  expect(showBenchUnread(row)).toBe(false);
  row.status.activity = 'idle';
  expect(showBenchUnread(row)).toBe(true);
  row.waiting = false;
  expect(showBenchUnread(row)).toBe(false);
});

it('does not resurrect a reply read during a turn', () => {
  expect(showBenchUnread({ waiting: false, status: { activity: 'idle' } })).toBe(false);
});

it('requires idle evidence and preserves higher priority indicators', () => {
  expect(showBenchUnread({ waiting: true, status: {} })).toBe(false);
  expect(showBenchUnread({ waiting: true, status: { displayStatus: 'idle' } })).toBe(true);
  expect(
    showBenchUnread({ waiting: true, status: { activity: 'idle', displayStatus: 'pr_open' } }),
  ).toBe(true);
  for (const displayStatus of ['in_progress', 'blocked', 'failed', 'needs_attention'] as const) {
    expect(showBenchUnread({ waiting: true, status: { activity: 'idle', displayStatus } })).toBe(
      false,
    );
  }
});
