/**
 * Role ids shared by client and server. Rules, points and teams live in @bwf/engine.
 */

/**
 * Classic mode (Ultimate Werewolf, 2021 role set; docs/rules/classic.md).
 * Chupacabra is left out until its card text is known.
 */
export const CLASSIC_ROLE_IDS = [
  'villager',
  'werewolf',
  'seer',
  'bodyguard',
  'hunter',
  'witch',
  'wolf-cub',
  'sorceress',
  'tanner',
  'village-idiot',
  'spellcaster',
  'insomniac',
  'mason',
  // Ma sói Việt only (docs/rules/viet.md).
  'cupid',
  'elder',
  'cursed-wolf',
  'half-wolf',
] as const;
export type ClassicRoleId = (typeof CLASSIC_ROLE_IDS)[number];

/** Roles of the Ultimate Werewolf deck (game 'classic'). */
export const UW_ROLE_IDS: readonly ClassicRoleId[] = CLASSIC_ROLE_IDS.slice(0, 13);

/** Roles of Ma sói Việt (game 'viet'), in deck-builder order. */
export const VIET_ROLE_IDS: readonly ClassicRoleId[] = [
  'villager',
  'werewolf',
  'cursed-wolf',
  'seer',
  'bodyguard',
  'witch',
  'hunter',
  'elder',
  'cupid',
  'half-wolf',
  'spellcaster',
  'tanner',
];

/** One Night mode (One Night Ultimate Werewolf base set; docs/rules/one-night.md). */
export const ONE_NIGHT_ROLE_IDS = [
  'doppelganger',
  'villager',
  'werewolf',
  'minion',
  'mason',
  'seer',
  'robber',
  'troublemaker',
  'drunk',
  'insomniac',
  'hunter',
  'tanner',
] as const;
export type OneNightRoleId = (typeof ONE_NIGHT_ROLE_IDS)[number];

export function isClassicRoleId(value: string): value is ClassicRoleId {
  return (CLASSIC_ROLE_IDS as readonly string[]).includes(value);
}

/** Role id → number of cards. Missing ids mean 0. */
export type RoleCounts = Partial<Record<ClassicRoleId, number>>;
export type OneNightRoleCounts = Partial<Record<OneNightRoleId, number>>;

export type Team = 'village' | 'wolf' | 'independent';

/** 'viet' = Ma sói Việt: the Classic engine with Vietnamese house rules (docs/rules/viet.md). */
export type GameKind = 'viet' | 'classic' | 'one-night';
/** Which rule set an app-moderated Classic-engine game follows. */
export type ClassicRules = 'uw' | 'viet';
/** manual = a human moderator runs the game (M1); auto = the app narrates and resolves (M2+). */
export type PlayMode = 'manual' | 'auto';
/** What the village learns about an eliminated player (UW variants, docs/rules/classic.md §5). */
export type RevealMode = 'role' | 'team' | 'none';
