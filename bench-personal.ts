import { safeLocalStorage } from '$features/desktop-views/sdk/platform';
import {
  initialBenchSectionsState,
  type BenchSectionsState,
} from '$features/desktop-views/sdk/preferences';

// A missing principal means we cannot read this user's mutes yet.
export function readPersonal(key: string | null): BenchSectionsState | null {
  if (!key) return null;
  const saved = safeLocalStorage.getJSON<BenchSectionsState>(key);
  return saved && Array.isArray(saved.sections) && saved.memberships
    ? saved
    : initialBenchSectionsState;
}
