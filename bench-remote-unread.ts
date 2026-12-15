import {
  benchActivity,
  benchMembershipKey,
  type BenchSectionsState,
} from '$features/desktop-views/sdk/preferences';
import type { RemoteRow } from './bench-remote';

/** Keys of remote workspaces that have unread work and need no other attention. */
export function remoteUnreadKeys(
  rows: RemoteRow[],
  preferences: BenchSectionsState | null,
): string[] {
  if (!preferences) return [];
  return rows
    .filter((row) => {
      const key = benchMembershipKey(row.connection, row.id);
      const activity = benchActivity(preferences, key, row.waiting);
      const status = row.status.displayStatus;
      return (
        !activity.muted &&
        activity.waiting &&
        status !== 'failed' &&
        status !== 'blocked' &&
        status !== 'needs_attention'
      );
    })
    .map((row) => benchMembershipKey(row.connection, row.id));
}
