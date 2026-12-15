<script lang="ts" module>
  import * as icons from '$features/desktop-views/sdk/icons';
  import type { Component } from 'svelte';

  export interface BenchDevice {
    deviceIcon?: string;
    detectedDeviceKind?: string | null;
    os?: string | null;
  }

  // Older hosts do not export DeviceIcon; those fall back to the machine name.
  const DeviceIcon = (icons as Record<string, unknown>).DeviceIcon as
    | Component<{ record: BenchDevice; size?: number; class?: string; label?: string }>
    | undefined;
</script>

<script lang="ts">
  let { label, device, class: className = '' }: {
    label: string;
    device?: BenchDevice | null;
    class?: string;
  } = $props();
</script>

{#if DeviceIcon && device}
  <span class="flex shrink-0 items-center text-muted-foreground {className}" title={label}>
    <DeviceIcon record={device} size={14} {label} />
  </span>
{:else}
  <span class="max-w-[36%] shrink-0 truncate text-xs font-normal text-muted-foreground {className}"
    >{label}</span
  >
{/if}
