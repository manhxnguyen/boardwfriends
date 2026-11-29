import type { ClassicRoleId, ClassicRules, RoleCounts } from '@bwf/protocol';

/**
 * Night script for a human moderator: which roles to call, in which order.
 * Text lives in the client (i18n); this module only decides the steps.
 *
 * Order (🔍 UW-NIGHT-05): the 2021 docs do not print a full order, so it follows the older
 * Ultimate Edition list [S1]: Bodyguard → Wolves → Witch → Seer → Sorceress → Spellcaster,
 * with Masons after the wolves on the first night and the Insomniac last (it needs to know who
 * woke up). First night: everyone with a night action is still called (UW-N1-05, decided
 * 2026-11-21) so nobody is revealed by who moves; wolves only meet, nobody is eliminated.
 */

/** Everything the moderator calls at night; the wolf pack (Werewolves + Wolf Cub) is one call. */
export type NightCall =
  | 'cupid'
  | 'bodyguard'
  | 'wolves'
  | 'curse'
  | 'mason'
  | 'witch'
  | 'seer'
  | 'sorceress'
  | 'spellcaster'
  | 'insomniac';

export interface ScriptStep {
  call: NightCall;
  /** Extra instruction for this step on this night. */
  note: 'meet-only' | 'no-effect' | 'wolf-cub-double' | null;
}

const ORDER: readonly { call: NightCall; roles: readonly ClassicRoleId[] }[] = [
  { call: 'bodyguard', roles: ['bodyguard'] },
  { call: 'wolves', roles: ['werewolf', 'wolf-cub', 'cursed-wolf'] },
  { call: 'mason', roles: ['mason'] },
  { call: 'witch', roles: ['witch'] },
  { call: 'seer', roles: ['seer'] },
  { call: 'sorceress', roles: ['sorceress'] },
  { call: 'spellcaster', roles: ['spellcaster'] },
  { call: 'insomniac', roles: ['insomniac'] },
];

/**
 * Ma sói Việt (VIET-NIGHT-01): Cupid pairs the lovers on night 1, then Bodyguard → Wolves →
 * Cursed Wolf (curse the victim or not) → Witch (knows the victim) → Seer → Mute Mage.
 * The Elder and the Half-wolf never wake.
 */
const VIET_ORDER: readonly { call: NightCall; roles: readonly ClassicRoleId[] }[] = [
  { call: 'cupid', roles: ['cupid'] },
  { call: 'bodyguard', roles: ['bodyguard'] },
  { call: 'wolves', roles: ['werewolf', 'cursed-wolf'] },
  { call: 'curse', roles: ['cursed-wolf'] },
  { call: 'witch', roles: ['witch'] },
  { call: 'seer', roles: ['seer'] },
  { call: 'spellcaster', roles: ['spellcaster'] },
];

/** `firstNightKill`: room variant where wolves already eliminate on night 1 (AD-AUTO-12). */
export function nightScript(
  roles: RoleCounts,
  night: 'first' | 'later',
  firstNightKill = false,
  rules: ClassicRules = 'uw',
): ScriptStep[] {
  const steps: ScriptStep[] = [];
  for (const { call, roles: members } of rules === 'viet' ? VIET_ORDER : ORDER) {
    if (!members.some((id) => (roles[id] ?? 0) > 0)) continue;
    if (call === 'mason' && night === 'later') continue; // Masons only meet once.
    if (call === 'cupid' && night === 'later') continue; // Cupid only acts on night 1.
    steps.push({ call, note: noteFor(call, night, roles, firstNightKill) });
  }
  return steps;
}

function noteFor(
  call: NightCall,
  night: 'first' | 'later',
  roles: RoleCounts,
  firstNightKill: boolean,
): ScriptStep['note'] {
  if (night === 'first' && firstNightKill) return null; // a normal night (wolves also meet)
  if (night === 'first') {
    if (call === 'wolves') return 'meet-only'; // [GS p.2] wolves only look for each other.
    if (call === 'bodyguard' || call === 'witch') return 'no-effect'; // UW-N1-05
    return null;
  }
  if (call === 'wolves' && (roles['wolf-cub'] ?? 0) > 0) return 'wolf-cub-double'; // [RR p.4]
  return null;
}
