// The wire row calls unread "waiting". The daemon's separate status.waiting
// means work is paused on external events. Keep the unread bit for when it resumes.
export function showBenchUnread(row: { waiting: boolean; status: { waiting?: boolean } }): boolean {
  return row.waiting && !row.status.waiting;
}
