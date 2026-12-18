<script lang="ts">
  import { Button } from '$features/desktop-views/sdk/ui';
  import { formatConnectionLabel } from '$features/desktop-views/sdk/platform';
  import {
    machineUsageRequested,
    selectBackendConnections,
    store,
  } from '$features/desktop-views/sdk/state';
  import { m } from '$shared/paraglide/messages.js';
  import { untrack } from 'svelte';
  import BenchMachineIcon from './BenchMachineIcon.svelte';
  import {
    formatUsage,
    sumUsage,
    usagePeriodParams,
    usageTokens,
    type MachineUsageReading,
    type UsagePeriod,
  } from './bench-usage';

  const connections = selectBackendConnections();
  const sentenceCase = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
  const hostKey = $derived(JSON.stringify($connections.map((host) => host.id)));
  const periods: { id: UsagePeriod; label: string }[] = [
    { id: '24h', label: m.stats_period_mode24h_label() },
    { id: 'month', label: m.stats_period_modeMonth_label() },
    { id: 'year', label: m.stats_period_modeYear_label() },
  ];

  let period = $state<UsagePeriod>('month');
  let cached = $state(false);
  // undefined is still loading; null could not be read.
  let readings = $state.raw<Record<string, MachineUsageReading | null>>({});

  $effect(() => {
    const ids = JSON.parse(hostKey) as string[];
    const params = usagePeriodParams(period);
    let live = true;
    readings = {};
    for (const id of ids) {
      untrack(() => store.dispatch(machineUsageRequested(id, params)))
        .catch(() => null)
        .then((reading: MachineUsageReading | null) => {
          if (live) readings = { ...readings, [id]: reading };
        });
    }
    return () => {
      live = false;
    };
  });

  const machines = $derived.by(() => {
    const seen = new Set<string>();
    return [...$connections]
      .sort((a, b) => Number(b.isLocal) - Number(a.isLocal))
      .flatMap((host) => {
        const reading = readings[host.id];
        // One computer can be saved twice; count it once.
        if (reading?.fingerprint) {
          if (seen.has(reading.fingerprint)) return [];
          seen.add(reading.fingerprint);
        }
        return {
          host,
          label: host.isLocal
            ? (host.machineName ?? m.bench_local())
            : formatConnectionLabel(host),
          reading,
          tokens: reading ? usageTokens(reading.usage.totals, cached) : -1,
        };
      })
      .sort((a, b) => b.tokens - a.tokens || a.label.localeCompare(b.label));
  });
  const read = $derived(machines.flatMap(({ reading }) => (reading ? [reading.usage] : [])));
  const loading = $derived(machines.some(({ reading }) => reading === undefined));
  const total = $derived(sumUsage(read));
  const totalTokens = $derived(usageTokens(total.totals, cached));
  const parts = $derived([
    { label: m.stats_card_legendInput_label(), value: total.totals.inputTokens },
    { label: m.stats_card_legendOutput_label(), value: total.totals.outputTokens },
    ...(total.totals.thoughtTokens
      ? [{ label: m.stats_card_legendThoughts_label(), value: total.totals.thoughtTokens }]
      : []),
    ...(cached
      ? [
          {
            label: m.stats_card_legendCache_label(),
            value: total.totals.cacheReadTokens + total.totals.cacheCreationTokens,
          },
        ]
      : []),
  ]);
</script>

<section
  class="@container h-full overflow-y-auto rounded-xl bg-background text-sm text-foreground"
  aria-label={m.stats_overlay_dialog_ariaLabel()}
  aria-busy={loading}
>
  <div class="mx-auto flex max-w-3xl flex-col gap-8 px-8 py-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-lg font-medium">{m.machineUsage_title_label()}</h1>
      <div class="flex flex-wrap items-center gap-1">
        <div class="flex gap-1" role="group" aria-label={m.stats_overlay_period_ariaLabel()}>
          {#each periods as entry (entry.id)}
            <Button
              variant={period === entry.id ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={period === entry.id}
              onclick={() => (period = entry.id)}>{entry.label}</Button
            >
          {/each}
        </div>
        <Button
          variant={cached ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={cached}
          onclick={() => (cached = !cached)}>{m.stats_overlay_cachedTokens_label()}</Button
        >
      </div>
    </div>

    <div class="flex flex-col gap-4">
      <div>
        <p class="text-5xl font-medium">{read.length ? formatUsage(totalTokens) : '—'}</p>
        <p class="mt-1 text-muted-foreground">{m.stats_passportCard_tokensProcessed_label()}</p>
      </div>
      {#if read.length}
        <dl class="flex flex-wrap gap-x-8 gap-y-3">
          {#each parts as part (part.label)}
            <div class="flex flex-col-reverse">
              <dt class="text-muted-foreground">{sentenceCase(part.label)}</dt>
              <dd>{formatUsage(part.value)}</dd>
            </div>
          {/each}
          <div class="flex flex-col-reverse">
            <dt class="text-muted-foreground">{m.stats_passportCard_agentRuns_label()}</dt>
            <dd>{formatUsage(total.runs)}</dd>
          </div>
          <div class="flex flex-col-reverse">
            <dt class="text-muted-foreground">{m.stats_passportCard_sessions_label()}</dt>
            <dd>{formatUsage(total.sessions)}</dd>
          </div>
        </dl>
      {/if}
      <p class="text-muted-foreground" role="status">
        {#if loading}
          {m.stats_overlay_loading_label()}
        {:else if read.length < machines.length}
          {m.machineUsage_partial_label({ count: read.length, total: machines.length })}
        {/if}
      </p>
    </div>

    <table class="w-full border-collapse text-left">
      <thead class="text-muted-foreground">
        <tr>
          <th class="pb-2 font-normal" scope="col">{m.devConsole_links_machine_label()}</th>
          <th class="pb-2 text-right font-normal whitespace-nowrap" scope="col"
            >{m.stats_passportCard_tokensProcessed_label()}</th
          >
          <th class="hidden pb-2 pl-6 text-right font-normal whitespace-nowrap @lg:table-cell" scope="col"
            >{m.stats_passportCard_agentRuns_label()}</th
          >
          <th class="hidden pb-2 pl-6 text-right font-normal whitespace-nowrap @lg:table-cell" scope="col"
            >{m.stats_passportCard_sessions_label()}</th
          >
        </tr>
      </thead>
      <tbody>
        {#each machines as { host, label, reading, tokens } (host.id)}
          <tr class="tabular-nums" class:text-muted-foreground={!reading}>
            <th class="w-full max-w-0 py-2 pr-6 font-normal" scope="row">
              <span class="flex min-w-0 items-center gap-2">
                <BenchMachineIcon {label} device={host} />
                <span class="truncate" title={label}>{label}</span>
              </span>
              {#if reading}
                <span class="mt-1.5 block h-1 rounded-full bg-muted" aria-hidden="true">
                  <span
                    class="block h-full rounded-full bg-primary-ink"
                    style:width="{totalTokens ? (tokens / totalTokens) * 100 : 0}%"
                  ></span>
                </span>
              {/if}
            </th>
            {#if reading}
              <td class="text-right">{formatUsage(tokens)}</td>
              <td class="hidden pl-6 text-right @lg:table-cell">{formatUsage(reading.usage.runs)}</td>
              <td class="hidden pl-6 text-right @lg:table-cell"
                >{formatUsage(reading.usage.sessions)}</td
              >
            {:else}
              <td class="text-right whitespace-nowrap"
                >{reading === null ? m.machineUsage_unavailable_label() : '…'}</td
              >
              <td class="hidden @lg:table-cell"></td>
              <td class="hidden @lg:table-cell"></td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>
