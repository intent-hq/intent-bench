import { expect, it } from 'vitest';
import { showBenchUnread } from './bench-unread';

it('suppresses unread while waiting on hooks without consuming it', () => {
  const row = { waiting: true, status: { waiting: true } };
  expect(showBenchUnread(row)).toBe(false);
  row.status.waiting = false;
  expect(showBenchUnread(row)).toBe(true);
});

it('preserves normal unread and read rows when the daemon omits waiting', () => {
  expect(showBenchUnread({ waiting: true, status: {} })).toBe(true);
  expect(showBenchUnread({ waiting: false, status: {} })).toBe(false);
});
