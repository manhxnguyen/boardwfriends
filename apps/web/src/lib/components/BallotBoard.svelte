<script lang="ts">
  import { t } from '../i18n.svelte.ts';

  /**
   * Open quick vote (Ma sói Việt): who is voting for whom, like hands raised around the table.
   * Shown on every phone and on the narrator screen.
   */
  let {
    votes,
    voters,
    names,
    you = null,
    big = false,
  }: {
    /** voter → target (null = skip). */
    votes: Record<string, string | null>;
    /** Everyone who may vote (the living). */
    voters: string[];
    names: (id: string) => string;
    you?: string | null;
    big?: boolean;
  } = $props();

  const label = (id: string) => (id === you ? `${names(id)} (${t('you')})` : names(id));

  const rows = $derived.by(() => {
    const byTarget = new Map<string, string[]>();
    for (const [voter, target] of Object.entries(votes)) {
      if (target) byTarget.set(target, [...(byTarget.get(target) ?? []), voter]);
    }
    return [...byTarget.entries()]
      .map(([target, by]) => ({ target, by }))
      .sort((a, b) => b.by.length - a.by.length);
  });
  const skips = $derived(
    Object.entries(votes)
      .filter(([, v]) => v === null)
      .map(([id]) => id),
  );
  const waiting = $derived(voters.filter((id) => !(id in votes)));
</script>

<div class="space-y-1.5 rounded-xl bg-night-900/90 p-3 {big ? 'text-2xl md:text-3xl' : 'text-sm'}">
  {#each rows as row (row.target)}
    <p>
      🎯 <span class="font-semibold">{label(row.target)}</span>
      <span class="font-mono text-moon">· {row.by.length}</span>
      <span class="text-slate-400">← {row.by.map(label).join(', ')}</span>
    </p>
  {/each}
  {#if skips.length}
    <p class="text-slate-300">
      🙅 {t('ballotSkips')} <span class="font-mono">· {skips.length}</span>
      <span class="text-slate-400">← {skips.map(label).join(', ')}</span>
    </p>
  {/if}
  {#if waiting.length}
    <p class="text-slate-500">⏳ {t('ballotWaiting')}: {waiting.map(label).join(', ')}</p>
  {/if}
</div>
