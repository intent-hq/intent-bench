import type { BenchWorkspace } from '$shared/types/bench';

// Keep tracking unread replies during a turn. An outstanding hook is independent
// of agent activity and should never create or suppress a reply notification.
export function showBenchUnread({
  waiting,
  status,
}: Pick<BenchWorkspace, 'waiting' | 'status'>): boolean {
  if (!waiting || status.activity === 'agent_running') return false;
  switch (status.displayStatus) {
    case 'in_progress':
    case 'failed':
    case 'blocked':
    case 'needs_attention':
      return false;
    default:
      return status.activity === 'idle' || status.displayStatus === 'idle';
  }
}
