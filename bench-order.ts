type Recency = { sent: number; created?: number };

/** Most recent user message first; workspaces without one fall back to creation time. */
export function compareByLastUserMessage(a: Recency, b: Recency) {
  return b.sent - a.sent || (b.created ?? 0) - (a.created ?? 0);
}

export function byLastUserMessage<T extends Recency>(rows: T[]): T[] {
  return [...rows].sort(compareByLastUserMessage);
}
