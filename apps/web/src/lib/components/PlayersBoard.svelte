<script lang="ts">
  import type { ClassicRoleId, Team } from '@bwf/protocol';
  import { ROLE_ICON, TEAM_TEXT } from '../content/roles.ts';
  import { i18n, t } from '../i18n.svelte.ts';
  import { roleText } from '../role-text.svelte.ts';

  /**
   * Narrator screen: everyone at the table, alive or out, sized for a TV seen from the sofa.
   * Used for the lobby, the manual game (marks from the moderator) and the app-run game.
   */
  interface Seat {
    id: string;
    alive: boolean;
    role?: ClassicRoleId | null;
    team?: Team | null;
    turned?: boolean;
    connected?: boolean;
  }
  let {
    seats,
    names,
    counts = true,
  }: { seats: Seat[]; names: (id: string) => string; counts?: boolean } = $props();

  const alive = $derived(seats.filter((s) => s.alive).length);
</script>

{#if counts}
  <p class="mb-2 text-lg text-slate-200 md:text-xl">
    🙂 {t('aliveCount', { n: String(alive) })}
    {#if seats.length - alive}
      <span class="ml-3 text-wolf">💀 {t('deadCount', { n: String(seats.length - alive) })}</span>
    {/if}
  </p>
{/if}
<ul class="grid grid-cols-3 gap-2 md:grid-cols-4 xl:grid-cols-5 2xl:gap-3">
  {#each seats as seat (seat.id)}
    <li
      class="min-w-0 rounded-xl px-3 py-1.5 2xl:py-3 {seat.alive
        ? 'bg-night-800/85'
        : 'bg-night-950/70 opacity-60'} {seat.connected === false ? 'opacity-50' : ''}"
    >
      <p
        class="truncate text-lg font-semibold md:text-xl 2xl:text-3xl {seat.alive
          ? ''
          : 'line-through'}"
      >
        {seat.alive ? '🙂' : '💀'}
        {names(seat.id)}
      </p>
      {#if seat.role}
        <p class="truncate text-sm text-slate-300 md:text-base 2xl:text-xl">
          {ROLE_ICON[seat.role]}
          {roleText(seat.role).name}{seat.turned
            ? ` → ${ROLE_ICON.werewolf} ${roleText('werewolf').name}`
            : ''}
        </p>
      {:else if seat.team}
        <p class="truncate text-sm text-slate-300 md:text-base 2xl:text-xl">
          {TEAM_TEXT[i18n.lang][seat.team]}
        </p>
      {/if}
    </li>
  {/each}
</ul>
