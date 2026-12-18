import { m } from '$shared/paraglide/messages.js';

export type UsagePeriod = '24h' | 'month' | 'year';

interface UsageTokens {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  thoughtTokens?: number;
}

interface UsageSummary {
  totals: UsageTokens;
  runs: number;
  sessions: number;
}

export interface MachineUsageReading {
  fingerprint: string | null;
  usage: UsageSummary;
}

// Hosts without the usage view do not provide its messages.
export const hasUsageView = typeof (m as Record<string, unknown>).machineUsage_title_label === 'function';

export function usagePeriodParams(period: UsagePeriod, now = new Date()) {
  const year = String(now.getFullYear());
  const month = `${year}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return {
    period,
    ...(period === '24h' ? {} : { key: period === 'month' ? month : year }),
    tzOffsetMinutes: -now.getTimezoneOffset(),
  };
}

export function usageTokens(totals: UsageTokens, cached: boolean): number {
  return (
    totals.inputTokens +
    totals.outputTokens +
    (totals.thoughtTokens ?? 0) +
    (cached ? totals.cacheReadTokens + totals.cacheCreationTokens : 0)
  );
}

export function sumUsage(items: UsageSummary[]) {
  const sum = (pick: (item: UsageSummary) => number) =>
    items.reduce((total, item) => total + pick(item), 0);
  return {
    totals: {
      inputTokens: sum((item) => item.totals.inputTokens),
      outputTokens: sum((item) => item.totals.outputTokens),
      cacheReadTokens: sum((item) => item.totals.cacheReadTokens),
      cacheCreationTokens: sum((item) => item.totals.cacheCreationTokens),
      thoughtTokens: sum((item) => item.totals.thoughtTokens ?? 0),
    },
    runs: sum((item) => item.runs),
    sessions: sum((item) => item.sessions),
  };
}

export function formatUsage(value: number): string {
  return new Intl.NumberFormat(undefined, {
    notation: value >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(value);
}
