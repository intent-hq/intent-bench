import { expect, it, vi } from 'vitest';
import { safeLocalStorage } from '$features/desktop-views/sdk/platform';
import { benchActivity, benchMembershipKey } from '$features/desktop-views/sdk/preferences';
import { readPersonal } from './bench-personal';

vi.mock('$features/desktop-views/sdk/platform', () => ({
  safeLocalStorage: { getJSON: vi.fn() },
}));

it('distinguishes pending identity from an empty profile and restores mutes on first read', () => {
  const key = benchMembershipKey('remote', 'workspace');
  expect(readPersonal(null)).toBeNull();
  expect(safeLocalStorage.getJSON).not.toHaveBeenCalled();
  vi.mocked(safeLocalStorage.getJSON).mockReturnValueOnce({
    sections: [],
    memberships: {},
    muted: { [key]: true },
  });
  expect(benchActivity(readPersonal('bench.sections:a')!, key, true).waiting).toBe(false);
  expect(benchActivity(readPersonal('bench.sections:b')!, key, true).waiting).toBe(true);
});
