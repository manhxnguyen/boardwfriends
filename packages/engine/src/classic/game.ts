import type {
  ClassicPhaseView,
  ClassicRoleId,
  ClassicRules,
  ClassicView,
  Cue,
  CueEntry,
  Death,
  DeathCause,
  ErrorCode,
  Knowledge,
  Prompt,
  RevealMode,
  RoleCounts,
  Team,
  TimelineEvent,
  VoteRecord,
  Winner,
} from '@bwf/protocol';
import { clone } from '../clone.ts';
import { PACK_ROLES, roleDef } from './roles.ts';
import { nightScript, type NightCall } from './script.ts';

/**
 * Classic mode with the app as moderator (M2). Rules: docs/rules/classic.md. Where the rulebook
 * relies on a human moderator's judgement, the choice made here is tagged [AD] (app decision).
 *
 * The same engine runs Ma sói Việt (`rules: 'viet'`, docs/rules/viet.md): the night is still
 * called role by role, with Vietnamese house rules for the Witch, Bodyguard, Mute Mage, Tanner,
 * Hunter, the extra roles (Cupid, Elder, Cursed Wolf, Half-wolf) and an optional quick vote.
 *
 * The reducer is pure: it deep-copies the state, mutates the copy and returns it.
 */

export interface ClassicTimings {
  firstDayMs: number;
  dayMs: number;
  /** Every night call lasts a fixed time so nobody is revealed by how fast it ends [AD]. */
  nightStepMs: number;
  /** [RR p.3] wolves get 30 seconds to agree. */
  wolvesStepMs: number;
  witchStepMs: number;
  secondMs: number;
  defenseMs: number;
  voteMs: number;
  hunterMs: number;
  /** Quick vote (VIET-DAY-01). */
  ballotMs: number;
  dawnMs: number;
  duskMs: number;
  /** "Be sure to inform the village when time is almost up" [GS p.3]. */
  warningMs: number;
  /** Minimum discussion left after a failed nomination [AD]. */
  minResumeMs: number;
}

export const DEFAULT_TIMINGS: ClassicTimings = {
  firstDayMs: 5 * 60_000,
  dayMs: 5 * 60_000,
  nightStepMs: 15_000,
  wolvesStepMs: 30_000,
  witchStepMs: 20_000,
  secondMs: 15_000,
  defenseMs: 60_000,
  voteMs: 20_000,
  hunterMs: 30_000,
  ballotMs: 45_000,
  dawnMs: 12_000,
  duskMs: 10_000,
  warningMs: 30_000,
  minResumeMs: 20_000,
};

type DaySub =
  | { kind: 'nominated'; by: string | null; nominee: string; endsAt: number }
  /** `warned`: the 10-second warning has been given (or the defense is too short for one). */
  | { kind: 'defense'; nominee: string; endsAt: number; warned?: boolean }
  | {
      kind: 'voting';
      nominee: string;
      endsAt: number;
      votes: Record<string, 'keep' | 'eliminate'>;
    }
  /** Quick vote: target per voter, null = skip. */
  | { kind: 'ballot'; endsAt: number; votes: Record<string, string | null> };

type Phase =
  | { kind: 'reveal' }
  | { kind: 'night'; step: number; endsAt: number }
  | { kind: 'dawn'; endsAt: number; deaths: Death[]; silenced: string | null }
  | { kind: 'hunter'; hunter: string; endsAt: number; then: 'day' | 'night' }
  | {
      kind: 'day';
      endsAt: number | null;
      remainingMs: number;
      warned: boolean;
      sub: DaySub | null;
      /** Quick vote: who asked to vote now (saved games: missing). */
      ready?: string[];
    }
  | { kind: 'dusk'; endsAt: number; death: Death }
  | { kind: 'over'; winners: Winner[] };

interface NightActs {
  wolves: Record<string, string[]>;
  wolfVictims: string[];
  bodyguard: string | null;
  witch: { action: 'save' | 'kill' | 'pass'; target: string | null } | null;
  seer: string | null;
  sorceress: string | null;
  spellcaster: string | null;
  /** Cupid's two picks (night 1). */
  cupid: string[] | null;
  /** Cursed Wolf: the victim to curse instead of kill. */
  curse: string | null;
  /** Night suspicions of players with nothing else to do (anti-tell, end-of-game stats). */
  suspects: Record<string, string>;
  /** Choices that have no effect (first-night Bodyguard); kept only so the phone shows them. */
  dummy: Record<string, string>;
}

export interface ClassicGame {
  /** Rule set; saved games without it are 'uw'. */
  rules: ClassicRules;
  /** Ma sói Việt: everyone votes for a player or skips, instead of UW nominations. */
  quickVote: boolean;
  /** Players who became werewolves (cursed, or a bitten Half-wolf). */
  turned: string[];
  /** Cupid's pair. */
  lovers: string[] | null;
  /** Set when the game ends. */
  winningPlayers: string[];
  /** The story of the game, revealed when it is over. */
  timeline: TimelineEvent[];
  /** Seating order (Insomniac neighbours). */
  seats: string[];
  roles: Record<string, ClassicRoleId>;
  /** Roles in the deck; drives the night script even after a role is eliminated. */
  deck: RoleCounts;
  alive: Record<string, boolean>;
  seen: string[];
  reveal: RevealMode;
  /**
   * Variant: wolves already eliminate on night 1 (and the Bodyguard/Witch work that night).
   * Off = official rule, night 1 is quiet [GS p.2]. See docs/rules/classic.md AD-AUTO-12.
   */
  firstNightKill: boolean;
  /**
   * Variant: the wolves' victim is the most picked player instead of a unanimous pick; a tie is
   * broken at random. Off = official rule (UW-NIGHT-01/02). See AD-AUTO-14.
   */
  wolfMajority: boolean;
  /** Fixed at deal time; breaks wolf-vote ties so the engine stays a pure function. */
  seed: number;
  timings: ClassicTimings;
  night: number;
  day: number;
  phase: Phase;
  paused: { at: number } | null;
  calls: NightCall[];
  acts: NightActs;
  memory: {
    lastProtected: string | null;
    witchUsed: boolean;
    /** Ma sói Việt: the Witch has one healing and one poison potion. */
    witchSaveUsed: boolean;
    witchKillUsed: boolean;
    curseUsed: boolean;
    /** Elders who already used their spare life. */
    elderHit: string[];
    /** Ma sói Việt: the Mute Mage cannot pick the same player two nights running. */
    lastSilenced: string | null;
    spellcasterUsed: string[];
    /** Wolf Cub died: the next night the wolves take two [RR p.4]. */
    cubDiedPending: boolean;
    cubDouble: boolean;
    silenced: string | null;
    tannerWon: boolean;
  };
  pendingHunters: string[];
  knowledge: Record<string, Knowledge[]>;
  deaths: (Death & { day: number })[];
  votes: VoteRecord[];
  suspected: Record<string, number>;
  cues: CueEntry[];
  cueSeq: number;
}

export type ClassicAction =
  | { type: 'seen'; playerId: string }
  | { type: 'start' }
  | {
      type: 'act';
      playerId: string;
      players: string[];
      witch?: 'save' | 'kill' | 'pass' | undefined;
    }
  | { type: 'nominate'; by: string | null; target: string }
  | { type: 'second'; by: string | null }
  | { type: 'start-vote' }
  | { type: 'vote'; playerId: string; choice: 'keep' | 'eliminate' }
  | { type: 'ballot'; playerId: string; target: string | null }
  | { type: 'ready'; playerId: string }
  | { type: 'pause'; paused: boolean }
  | { type: 'skip' }
  | { type: 'tick' };

export type ClassicResult = { ok: true; game: ClassicGame } | { ok: false; error: ErrorCode };

const CUE_HISTORY = 12;

export function startClassic(input: {
  seats: string[];
  roles: Record<string, ClassicRoleId>;
  deck: RoleCounts;
  reveal: RevealMode;
  dayMinutes: number;
  firstNightKill?: boolean;
  wolfMajority?: boolean;
  seed?: number;
  /** Room setting, 1–5 minutes; default 1 minute (AD-AUTO-06). */
  defenseMinutes?: number;
  rules?: ClassicRules;
  quickVote?: boolean;
  timings?: Partial<ClassicTimings>;
}): ClassicGame {
  const dayMs = input.dayMinutes * 60_000;
  const viet = input.rules === 'viet';
  return {
    rules: viet ? 'viet' : 'uw',
    quickVote: viet && (input.quickVote ?? true),
    turned: [],
    lovers: null,
    winningPlayers: [],
    timeline: [],
    seats: [...input.seats],
    roles: { ...input.roles },
    deck: { ...input.deck },
    alive: Object.fromEntries(input.seats.map((id) => [id, true])),
    seen: [],
    reveal: input.reveal,
    // Ma sói Việt: wolves hunt from night 1 and the most picked player is bitten (VIET-NIGHT-02).
    firstNightKill: viet || (input.firstNightKill ?? false),
    wolfMajority: viet || (input.wolfMajority ?? false),
    seed: input.seed ?? 0,
    timings: {
      ...DEFAULT_TIMINGS,
      firstDayMs: dayMs,
      dayMs,
      ...(input.defenseMinutes ? { defenseMs: input.defenseMinutes * 60_000 } : {}),
      ...input.timings,
    },
    night: 0,
    day: 0,
    phase: { kind: 'reveal' },
    paused: null,
    calls: [],
    acts: emptyActs(),
    memory: {
      lastProtected: null,
      witchUsed: false,
      witchSaveUsed: false,
      witchKillUsed: false,
      curseUsed: false,
      elderHit: [],
      lastSilenced: null,
      spellcasterUsed: [],
      cubDiedPending: false,
      cubDouble: false,
      silenced: null,
      tannerWon: false,
    },
    pendingHunters: [],
    knowledge: Object.fromEntries(input.seats.map((id) => [id, []])),
    deaths: [],
    votes: [],
    suspected: {},
    cues: [],
    cueSeq: 0,
  };
}

export function applyClassic(prev: ClassicGame, action: ClassicAction, now: number): ClassicResult {
  const g = withDefaults(clone(prev));

  if (action.type === 'pause') return pause(g, action.paused, now);
  if (action.type === 'seen') {
    if (!(action.playerId in g.roles)) return fail('no_card');
    if (!g.seen.includes(action.playerId)) g.seen.push(action.playerId);
    return ok(g);
  }
  if (g.paused) return action.type === 'tick' ? ok(g) : fail('wrong_phase');

  advance(g, now);

  switch (action.type) {
    case 'tick':
      return ok(g);
    case 'start':
      if (g.phase.kind !== 'reveal') return fail('wrong_phase');
      cue(g, { k: 'game-start' });
      startNight(g, now);
      return ok(g);
    case 'act':
      return act(g, action.playerId, action.players, action.witch, now);
    case 'nominate':
      return nominate(g, action.by, action.target, now);
    case 'second':
      return second(g, action.by, now);
    case 'start-vote':
      if (g.phase.kind !== 'day' || g.phase.sub?.kind !== 'defense') return fail('wrong_phase');
      startVoting(g, now);
      return ok(g);
    case 'vote':
      return vote(g, action.playerId, action.choice, now);
    case 'ballot':
      return ballot(g, action.playerId, action.target, now);
    case 'ready':
      return ready(g, action.playerId, now);
    case 'skip':
      return skip(g, now);
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

/** Next moment the game must be ticked, or null if nothing is scheduled. */
export function classicDeadline(g: ClassicGame): number | null {
  if (g.paused) return null;
  const p = g.phase;
  switch (p.kind) {
    case 'reveal':
    case 'over':
      return null;
    case 'night':
    case 'dawn':
    case 'hunter':
    case 'dusk':
      return p.endsAt;
    case 'day':
      if (p.sub?.kind === 'defense' && !p.sub.warned) return p.sub.endsAt - DEFENSE_WARNING_MS;
      if (p.sub) return p.sub.endsAt;
      if (p.endsAt === null) return null;
      return p.warned ? p.endsAt : p.endsAt - g.timings.warningMs;
  }
}

// ---------------------------------------------------------------------------
// Time

/** "10 seconds left" during a defense: spoken, and a big countdown on every screen. */
export const DEFENSE_WARNING_MS = 10_000;

function advance(g: ClassicGame, now: number) {
  for (let guard = 0; guard < 200; guard++) {
    const at = classicDeadline(g);
    if (at === null || at > now) return;
    onDeadline(g, at);
  }
}

function onDeadline(g: ClassicGame, at: number) {
  const p = g.phase;
  switch (p.kind) {
    case 'night': {
      closeStep(g);
      if (p.step + 1 < g.calls.length) openStep(g, p.step + 1, at);
      else resolveNight(g, at);
      return;
    }
    case 'dawn':
      return afterDeaths(g, at, 'day');
    case 'dusk':
      return afterDeaths(g, at, 'night');
    case 'hunter':
      // Timed out: the Hunter fires into the air [S1, AD].
      return afterDeaths(g, at, p.then);
    case 'day': {
      const sub = p.sub;
      if (sub?.kind === 'nominated') {
        cue(g, { k: 'no-second', nominee: sub.nominee });
        return resumeDiscussion(g, at);
      }
      if (sub?.kind === 'defense' && !sub.warned) {
        sub.warned = true;
        cue(g, { k: 'time-warning', seconds: DEFENSE_WARNING_MS / 1000 });
        return;
      }
      if (sub?.kind === 'defense') return startVoting(g, at);
      if (sub?.kind === 'voting') return resolveVote(g, at);
      if (sub?.kind === 'ballot') return resolveBallot(g, at);
      if (!p.warned) {
        p.warned = true;
        cue(g, { k: 'time-warning', seconds: Math.round(g.timings.warningMs / 1000) });
        return;
      }
      // Quick vote: the discussion ends with the vote (VIET-DAY-01).
      if (g.quickVote) return startBallot(g, at);
      cue(g, { k: 'day-end' });
      return startNight(g, at);
    }
    default:
      return;
  }
}

function pause(g: ClassicGame, paused: boolean, now: number): ClassicResult {
  if (g.phase.kind === 'reveal' || g.phase.kind === 'over') return fail('wrong_phase');
  if (paused && !g.paused) {
    advance(g, now);
    g.paused = { at: now };
    cue(g, { k: 'paused' });
  } else if (!paused && g.paused) {
    shiftDeadlines(g, now - g.paused.at);
    g.paused = null;
    cue(g, { k: 'resumed' });
  }
  return ok(g);
}

function shiftDeadlines(g: ClassicGame, delta: number) {
  const p = g.phase;
  if ('endsAt' in p && typeof p.endsAt === 'number') p.endsAt += delta;
  if (p.kind === 'day' && p.sub) p.sub.endsAt += delta;
}

// ---------------------------------------------------------------------------
// Night

function startNight(g: ClassicGame, at: number) {
  g.night += 1;
  g.memory.lastSilenced = g.memory.silenced;
  g.memory.silenced = null;
  g.memory.cubDouble = g.memory.cubDiedPending;
  g.memory.cubDiedPending = false;
  g.calls = nightScript(g.deck, g.night === 1 ? 'first' : 'later', g.firstNightKill, g.rules).map(
    (s) => s.call,
  );
  g.acts = emptyActs();
  log(g, { k: 'night', n: g.night });
  cue(g, { k: 'night', n: g.night });
  openStep(g, 0, at);
}

function openStep(g: ClassicGame, step: number, at: number) {
  const call = g.calls[step]!;
  const duration =
    call === 'wolves'
      ? g.timings.wolvesStepMs
      : call === 'witch'
        ? g.timings.witchStepMs
        : g.timings.nightStepMs;
  g.phase = { kind: 'night', step, endsAt: at + duration };
  cue(g, { k: 'call-open', call, note: stepNote(g, call) });

  // Information handed out when a role wakes up.
  if (call === 'wolves' && g.night === 1) {
    const pack = alivePack(g);
    for (const id of pack) learn(g, id, { k: 'wolves', ids: pack });
  }
  if (call === 'mason') {
    const masons = aliveWith(g, 'mason');
    for (const id of masons) learn(g, id, { k: 'masons', ids: masons });
  }
  if (call === 'witch' && !quietNight(g) && witchHasPotion(g)) {
    for (const id of aliveWith(g, 'witch')) {
      learn(g, id, { k: 'witch', night: g.night, targets: [...g.acts.wolfVictims] });
    }
  }
  if (call === 'insomniac') {
    for (const id of aliveWith(g, 'insomniac')) {
      learn(g, id, { k: 'insomniac', night: g.night, woke: neighbourWoke(g, id) });
    }
  }
}

/**
 * Public note on a night call (spoken aloud and shown on every phone): only what everyone knows.
 * Secrets go in the private prompt instead: the Wolf Cub double kill only to the wolves
 * (AD-AUTO-13), "potions used" only to the Witch.
 */
function stepNote(g: ClassicGame, call: NightCall): string | null {
  if (!quietNight(g)) return null;
  if (call === 'wolves') return 'meet-only'; // [GS p.2]
  if (call === 'bodyguard' || call === 'witch') return 'no-effect'; // UW-N1-05
  return null;
}

function closeStep(g: ClassicGame) {
  if (g.phase.kind !== 'night') return;
  const call = g.calls[g.phase.step]!;
  if (call === 'wolves') g.acts.wolfVictims = wolfConsensus(g);
  cue(g, { k: 'call-close', call });
}

/** All living wolves must pick the same target(s) [GS p.3, RR p.3]; otherwise nobody dies. */
function wolfConsensus(g: ClassicGame): string[] {
  if (quietNight(g)) return [];
  const pack = alivePack(g);
  if (pack.length === 0) return [];
  const needed = wolfTargetCount(g);
  if (g.wolfMajority) return wolfPlurality(g, pack, needed);
  const first = [...(g.acts.wolves[pack[0]!] ?? [])].sort();
  if (first.length !== needed) return [];
  const same = pack.every((id) => {
    const picks = [...(g.acts.wolves[id] ?? [])].sort();
    return picks.length === first.length && picks.every((p, i) => p === first[i]);
  });
  return same ? first : [];
}

/**
 * AD-AUTO-14: the most picked players win; ties are broken by a hash of the game seed, the night
 * and the player, so the result is random for the table but reproducible from the state.
 */
function wolfPlurality(g: ClassicGame, pack: string[], needed: number): string[] {
  const votes = new Map<string, number>();
  for (const wolf of pack) {
    for (const target of new Set(g.acts.wolves[wolf] ?? [])) {
      votes.set(target, (votes.get(target) ?? 0) + 1);
    }
  }
  const tieBreak = (id: string) => hash(`${g.seed}|${g.night}|${id}`);
  return [...votes.entries()]
    .sort(([a, x], [b, y]) => y - x || tieBreak(a) - tieBreak(b))
    .slice(0, needed)
    .map(([id]) => id);
}

/** FNV-1a, 32 bit. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function wolfTargetCount(g: ClassicGame): number {
  const wanted = g.memory.cubDouble ? 2 : 1;
  return Math.min(wanted, aliveIds(g).length);
}

function resolveNight(g: ClassicGame, at: number) {
  const { acts, memory } = g;
  const killed: { id: string; cause: DeathCause }[] = [];

  const quiet = quietNight(g);
  log(
    g,
    quiet ? { k: 'wolves', targets: [], meet: true } : { k: 'wolves', targets: acts.wolfVictims },
  );
  if (!quiet && acts.bodyguard) log(g, { k: 'protect', target: acts.bodyguard });
  if (!quiet && acts.witch?.target && acts.witch.action !== 'pass') {
    log(g, { k: 'witch', action: acts.witch.action, target: acts.witch.target });
  }
  if (acts.seer) {
    log(g, { k: 'seer', target: acts.seer, isWolf: seenAsWolf(g, acts.seer) });
  }
  if (acts.sorceress) {
    log(g, { k: 'sorceress', target: acts.sorceress, isSeer: g.roles[acts.sorceress] === 'seer' });
  }
  if (acts.spellcaster) log(g, { k: 'silence', target: acts.spellcaster });

  // Cupid pairs the lovers before anyone dies, so a night-1 death already breaks a heart.
  if (acts.cupid?.length === 2 && !g.lovers) {
    const pair = [...acts.cupid];
    g.lovers = pair;
    log(g, { k: 'lovers', ids: pair });
    // VIET-R-CUPID-02: each lover learns the other and both roles.
    for (const id of pair)
      learn(g, id, { k: 'lovers', ids: pair, roles: pair.map((l) => g.roles[l]!) });
  }

  if (!quiet) {
    const protectedId = acts.bodyguard; // UW-R-BG-01
    const saved = acts.witch?.action === 'save' ? acts.witch.target : null;
    for (const victim of acts.wolfVictims) {
      if (victim === protectedId) log(g, { k: 'saved', target: victim, by: 'bodyguard' });
      else if (victim === saved) log(g, { k: 'saved', target: victim, by: 'witch' });
      else if (isViet(g) && g.roles[victim] === 'elder' && !memory.elderHit.includes(victim)) {
        // VIET-R-ELDER-01: the first bite only costs the spare life (also against a curse).
        memory.elderHit.push(victim);
        log(g, { k: 'saved', target: victim, by: 'elder' });
        learn(g, victim, { k: 'elder', night: g.night });
      } else if (isViet(g) && acts.curse === victim && !memory.curseUsed && !isTurned(g, victim)) {
        memory.curseUsed = true; // VIET-R-CURSED-WOLF-01
        turn(g, victim, 'curse');
      } else if (isViet(g) && g.roles[victim] === 'half-wolf' && !isTurned(g, victim)) {
        turn(g, victim, 'half-wolf'); // VIET-R-HALF-WOLF-01
      } else killed.push({ id: victim, cause: 'wolves' });
    }
    if (acts.witch?.action === 'kill' && acts.witch.target) {
      const target = acts.witch.target;
      // [AD] the Bodyguard's protection also stops the Witch ("cannot be eliminated that night").
      if (target !== protectedId && !killed.some((k) => k.id === target)) {
        killed.push({ id: target, cause: 'witch' });
      }
    }
    if (acts.witch && acts.witch.action !== 'pass') memory.witchUsed = true; // UW-R-WIT-02
    if (acts.witch?.action === 'save') memory.witchSaveUsed = true; // VIET-R-WITCH-01
    if (acts.witch?.action === 'kill') memory.witchKillUsed = true;
    memory.lastProtected = acts.bodyguard; // UW-R-BG-02
  }

  if (acts.spellcaster) {
    memory.silenced = acts.spellcaster;
    memory.spellcasterUsed.push(acts.spellcaster);
  }
  for (const target of Object.values(acts.suspects)) {
    g.suspected[target] = (g.suspected[target] ?? 0) + 1;
  }

  const deaths = killed.flatMap((k) => kill(g, k.id, k.cause));
  g.phase = { kind: 'dawn', endsAt: at + g.timings.dawnMs, deaths, silenced: memory.silenced };
  cue(g, { k: 'dawn', deaths, silenced: memory.silenced });
}

function neighbourWoke(g: ClassicGame, id: string): boolean {
  const living = g.seats.filter((s) => g.alive[s]);
  const i = living.indexOf(id);
  if (i < 0 || living.length < 2) return false;
  const neighbours = new Set([
    living[(i - 1 + living.length) % living.length]!,
    living[(i + 1) % living.length]!,
  ]);
  neighbours.delete(id);
  const woke = new Set<ClassicRoleId>();
  for (const call of g.calls) {
    if (call === 'wolves') for (const r of PACK_ROLES) woke.add(r);
    else if (call === 'curse') woke.add('cursed-wolf');
    else woke.add(call);
  }
  return [...neighbours].some((n) => woke.has(g.roles[n]!) || isTurned(g, n));
}

/** Becomes a werewolf instead of dying; learns it, and meets the pack, at dawn (VIET-R-TURN-01). */
function turn(g: ClassicGame, id: string, by: 'curse' | 'half-wolf') {
  g.turned.push(id);
  log(g, { k: 'turned', target: id, by });
  learn(g, id, { k: 'turned', night: g.night });
  const pack = alivePack(g);
  for (const w of pack) learn(g, w, { k: 'wolves', ids: pack });
}

// ---------------------------------------------------------------------------
// Actions

function act(
  g: ClassicGame,
  playerId: string,
  players: string[],
  witch: 'save' | 'kill' | 'pass' | undefined,
  now: number,
): ClassicResult {
  if (!(playerId in g.roles)) return fail('no_card');
  const prompt = promptFor(g, playerId);

  if (prompt.kind === 'witch') {
    if (!witch) return fail('invalid_action');
    if (witch === 'save' && prompt.canSave === false) return fail('not_allowed');
    if (witch === 'kill' && prompt.canKill === false) return fail('not_allowed');
    const target = players[0] ?? null;
    if (witch === 'save' && (!target || !prompt.targets.includes(target)))
      return fail('invalid_action');
    if (witch === 'kill' && (!target || !prompt.options.includes(target)))
      return fail('invalid_action');
    g.acts.witch = { action: witch, target: witch === 'pass' ? null : target };
    return ok(g);
  }
  if (prompt.kind !== 'pick') return fail('wrong_phase');
  if (prompt.locked) return fail('not_allowed');
  if (new Set(players).size !== players.length) return fail('invalid_action');
  if (!players.every((p) => prompt.options.includes(p))) return fail('invalid_action');

  const target = players[0];
  switch (prompt.purpose) {
    case 'hunter': {
      if (players.length > 1) return fail('invalid_action');
      if (g.phase.kind !== 'hunter') return fail('wrong_phase');
      const then = g.phase.then;
      log(g, { k: 'shot', hunter: g.phase.hunter, target: target ?? null });
      if (target) {
        for (const death of kill(g, target, 'hunter')) cue(g, { k: 'eliminated', death });
      }
      afterDeaths(g, now, then);
      return ok(g);
    }
    case 'wolves':
      if (players.length !== prompt.count) return fail('invalid_action');
      g.acts.wolves[playerId] = players;
      return ok(g);
    case 'cupid':
      if (players.length !== 2) return fail('invalid_action');
      g.acts.cupid = players;
      return ok(g);
    case 'curse':
      // An empty pick takes the curse back: the victim is simply bitten.
      if (players.length > 1) return fail('invalid_action');
      g.acts.curse = target ?? null;
      return ok(g);
    default:
      if (players.length !== 1 || !target) return fail('invalid_action');
  }

  switch (prompt.purpose) {
    case 'bodyguard':
      if (quietNight(g)) g.acts.dummy[playerId] = target;
      else g.acts.bodyguard = target;
      break;
    case 'seer':
      g.acts.seer = target;
      learn(g, playerId, { k: 'seer', night: g.night, target, isWolf: seenAsWolf(g, target) });
      break;
    case 'sorceress':
      g.acts.sorceress = target;
      learn(g, playerId, {
        k: 'sorceress',
        night: g.night,
        target,
        isSeer: g.roles[target] === 'seer',
      });
      break;
    case 'spellcaster':
      g.acts.spellcaster = target;
      break;
    case 'suspect':
      g.acts.suspects[playerId] = target;
      break;
    default:
      return fail('invalid_action');
  }
  return ok(g);
}

function nominate(g: ClassicGame, by: string | null, target: string, now: number): ClassicResult {
  const p = g.phase;
  if (g.quickVote) return fail('wrong_phase');
  if (p.kind !== 'day' || p.sub || p.endsAt === null) return fail('wrong_phase');
  if (!g.alive[target]) return fail('invalid_action');
  if (by !== null) {
    if (!g.alive[by] || by === target) return fail('not_allowed');
    if (g.memory.silenced === by) return fail('not_allowed'); // Silenced players cannot speak.
  }
  p.remainingMs = Math.max(0, p.endsAt - now);
  p.endsAt = null;
  p.sub = { kind: 'nominated', by, nominee: target, endsAt: now + g.timings.secondMs };
  p.ready = [];
  cue(g, { k: 'nominated', by, nominee: target });
  return ok(g);
}

function second(g: ClassicGame, by: string | null, now: number): ClassicResult {
  const p = g.phase;
  if (p.kind !== 'day' || p.sub?.kind !== 'nominated') return fail('wrong_phase');
  const sub = p.sub;
  if (by !== null) {
    // UW-VOTE-02: a different player must second.
    if (!g.alive[by] || by === sub.by || by === sub.nominee) return fail('not_allowed');
    if (g.memory.silenced === by) return fail('not_allowed');
  }
  p.sub = {
    kind: 'defense',
    nominee: sub.nominee,
    endsAt: now + g.timings.defenseMs,
    warned: g.timings.defenseMs <= DEFENSE_WARNING_MS,
  };
  cue(g, { k: 'defense', nominee: sub.nominee, seconds: Math.round(g.timings.defenseMs / 1000) });
  return ok(g);
}

function startVoting(g: ClassicGame, at: number) {
  const p = g.phase;
  if (p.kind !== 'day' || !p.sub || p.sub.kind === 'ballot') return;
  const votes: Record<string, 'keep' | 'eliminate'> = {};
  // The Village Idiot always votes to eliminate [RR p.1].
  for (const id of aliveWith(g, 'village-idiot')) votes[id] = 'eliminate';
  p.sub = { kind: 'voting', nominee: p.sub.nominee, endsAt: at + g.timings.voteMs, votes };
  p.ready = [];
  cue(g, { k: 'voting', nominee: p.sub.nominee });
}

function vote(
  g: ClassicGame,
  playerId: string,
  choice: 'keep' | 'eliminate',
  now: number,
): ClassicResult {
  const p = g.phase;
  if (p.kind !== 'day' || p.sub?.kind !== 'voting') return fail('wrong_phase');
  if (!g.alive[playerId]) return fail('not_allowed');
  if (g.roles[playerId] === 'village-idiot') return fail('not_allowed');
  p.sub.votes[playerId] = choice;
  if (aliveIds(g).every((id) => id in (p.sub as { votes: object }).votes)) resolveVote(g, now);
  return ok(g);
}

/** UW-VOTE-04: more than half of the living players must vote to eliminate. */
function resolveVote(g: ClassicGame, at: number) {
  const p = g.phase;
  if (p.kind !== 'day' || p.sub?.kind !== 'voting') return;
  const { nominee, votes } = p.sub;
  const eliminateCount = Object.values(votes).filter((v) => v === 'eliminate').length;
  const keepCount = Object.values(votes).filter((v) => v === 'keep').length;
  const eliminated = eliminateCount > aliveIds(g).length / 2;
  g.votes.push({ day: g.day, nominee, votes: { ...votes }, eliminated });
  const by = (choice: 'eliminate' | 'keep') =>
    Object.entries(votes)
      .filter(([, v]) => v === choice)
      .map(([id]) => id);
  log(g, { k: 'vote', nominee, eliminate: by('eliminate'), keep: by('keep'), eliminated });
  cue(g, { k: 'vote-result', nominee, eliminate: eliminateCount, keep: keepCount, eliminated });

  if (!eliminated) return resumeDiscussion(g, at);
  hang(g, nominee, at);
}

/** The village's choice dies (with a lover, if any) and the village falls asleep (UW-VOTE-05). */
function hang(g: ClassicGame, id: string, at: number) {
  const [death, ...more] = kill(g, id, 'vote');
  if (!death) return;
  g.phase = { kind: 'dusk', endsAt: at + g.timings.duskMs, death };
  cue(g, { k: 'eliminated', death });
  for (const d of more) cue(g, { k: 'eliminated', death: d });
}

// Quick vote (VIET-DAY-01) ---------------------------------------------------

function startBallot(g: ClassicGame, at: number) {
  const p = g.phase;
  if (p.kind !== 'day' || p.sub) return;
  p.remainingMs = p.endsAt === null ? p.remainingMs : Math.max(0, p.endsAt - at);
  p.endsAt = null;
  p.sub = { kind: 'ballot', endsAt: at + g.timings.ballotMs, votes: {} };
  p.ready = [];
  cue(g, { k: 'ballot' });
}

/**
 * AD-AUTO-17: what only the host could do, the living can do together. More than half of them
 * asking moves the day on: quick vote → open the vote; UW discussion → end the day; UW defense →
 * vote now. The list starts over at every step of the day.
 */
function ready(g: ClassicGame, playerId: string, now: number): ClassicResult {
  const p = g.phase;
  if (p.kind !== 'day') return fail('wrong_phase');
  if (!g.alive[playerId]) return fail('not_allowed');
  // Several phones tap at once: a tap that lands just after the day moved on is not an error.
  if (p.sub && (g.quickVote || p.sub.kind !== 'defense')) return ok(g);
  const list = (p.ready ??= []);
  if (!list.includes(playerId)) list.push(playerId);
  if (list.filter((id) => g.alive[id]).length <= aliveIds(g).length / 2) return ok(g);
  if (g.quickVote) startBallot(g, now);
  else if (p.sub?.kind === 'defense') startVoting(g, now);
  else {
    cue(g, { k: 'day-end' });
    startNight(g, now);
  }
  return ok(g);
}

function ballot(
  g: ClassicGame,
  playerId: string,
  target: string | null,
  now: number,
): ClassicResult {
  const p = g.phase;
  if (p.kind !== 'day' || p.sub?.kind !== 'ballot') return fail('wrong_phase');
  if (!g.alive[playerId]) return fail('not_allowed');
  if (target !== null && (!g.alive[target] || target === playerId)) return fail('invalid_action');
  const votes = p.sub.votes;
  votes[playerId] = target;
  if (aliveIds(g).every((id) => id in votes)) resolveBallot(g, now);
  return ok(g);
}

/**
 * Most votes is hanged. A tie at the top, or at least as many skips (no vote counts as a skip),
 * saves everyone. Either way the night follows: one vote per day.
 */
function resolveBallot(g: ClassicGame, at: number) {
  const p = g.phase;
  if (p.kind !== 'day' || p.sub?.kind !== 'ballot') return;
  const votes: Record<string, string | null> = {};
  for (const id of aliveIds(g)) votes[id] = p.sub.votes[id] ?? null;
  const tally = new Map<string, number>();
  for (const target of Object.values(votes)) {
    if (target) tally.set(target, (tally.get(target) ?? 0) + 1);
  }
  const skips = Object.values(votes).filter((v) => v === null).length;
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  const [top, second] = ranked;
  const target = top && top[1] > skips && (!second || second[1] < top[1]) ? top[0] : null;
  log(g, { k: 'ballot', votes, target });
  cue(g, { k: 'ballot-result', target, votes: target ? top![1] : 0, skips });
  if (target) return hang(g, target, at);
  cue(g, { k: 'day-end' });
  startNight(g, at);
}

function resumeDiscussion(g: ClassicGame, at: number) {
  const p = g.phase;
  if (p.kind !== 'day') return;
  const remaining = Math.max(p.remainingMs, g.timings.minResumeMs);
  p.sub = null;
  p.ready = [];
  p.endsAt = at + remaining;
  p.warned = p.warned || remaining <= g.timings.warningMs;
}

function skip(g: ClassicGame, now: number): ClassicResult {
  const p = g.phase;
  if (p.kind !== 'day') return fail('wrong_phase');
  if (g.quickVote) {
    // Host: open the vote now, or close it now.
    if (!p.sub) startBallot(g, now);
    else if (p.sub.kind === 'ballot') resolveBallot(g, now);
    return ok(g);
  }
  if (p.sub?.kind === 'defense') {
    startVoting(g, now);
    return ok(g);
  }
  if (p.sub) return fail('wrong_phase');
  cue(g, { k: 'day-end' });
  startNight(g, now);
  return ok(g);
}

// ---------------------------------------------------------------------------
// Deaths, hunters, winners

/** Eliminates a player, then their lover (heartbreak). Returns every death, the player first. */
function kill(g: ClassicGame, id: string, cause: DeathCause): Death[] {
  if (!g.alive[id]) return [];
  g.alive[id] = false;
  const role = g.roles[id]!;
  const viet = isViet(g);
  // VIET-R-HUNTER-01: a poisoned Hunter cannot shoot; a turned Hunter lost the gun (VIET-R-TURN-01).
  if (role === 'hunter' && !(viet && cause === 'witch') && !isTurned(g, id)) {
    g.pendingHunters.push(id);
  }
  if (role === 'wolf-cub') g.memory.cubDiedPending = true;
  // VIET-R-TANNER-01: the Tanner only wins when the village hangs them.
  if (role === 'tanner' && (!viet || cause === 'vote')) g.memory.tannerWon = true;
  const death: Death = {
    playerId: id,
    cause,
    role: g.reveal === 'role' ? role : null,
    team: g.reveal === 'none' ? null : teamOf(g, id),
  };
  g.deaths.push({ ...death, day: Math.max(g.day, g.night) });
  log(g, { k: 'death', playerId: id, cause });
  const partner = g.lovers?.includes(id) ? g.lovers.find((l) => l !== id) : undefined;
  return partner ? [death, ...kill(g, partner, 'heartbreak')] : [death];
}

function afterDeaths(g: ClassicGame, at: number, then: 'day' | 'night') {
  // A Tanner win ends the game at once [RR p.3].
  if (g.memory.tannerWon) return gameOver(g, ['tanner']);
  const hunter = g.pendingHunters.shift();
  if (hunter) {
    g.phase = { kind: 'hunter', hunter, endsAt: at + g.timings.hunterMs, then };
    cue(g, { k: 'hunter', hunter });
    return;
  }
  const winners = computeWinners(g);
  if (winners) return gameOver(g, winners);
  if (then === 'day') startDay(g, at);
  else startNight(g, at);
}

/**
 * UW-END-01/02. Ma sói Việt lovers from different teams (VIET-R-CUPID-03) play for themselves:
 * they win when only the two of them are left; the wolves need to outnumber them as well.
 */
export function computeWinners(g: ClassicGame): Winner[] | null {
  if (g.memory.tannerWon) return ['tanner'];
  const alive = aliveIds(g);
  const mixed = mixedLovers(g);
  if (mixed && alive.length === 2) return ['lovers'];
  const wolves = alive.filter((id) => seenAsWolf(g, id));
  if (wolves.length === 0) return ['village'];
  if (mixed) {
    const pack = wolves.filter((id) => !mixed.includes(id));
    if (pack.length && pack.length >= alive.length - pack.length) return ['wolf'];
    return null;
  }
  const village = alive.filter((id) => teamOf(g, id) === 'village').length;
  if (wolves.length >= village) return ['wolf'];
  return null;
}

/** Both lovers alive and on different teams: their own side. */
function mixedLovers(g: ClassicGame): string[] | null {
  const pair = g.lovers;
  if (!pair || pair.length !== 2 || !pair.every((id) => g.alive[id])) return null;
  return teamOf(g, pair[0]!) !== teamOf(g, pair[1]!) ? pair : null;
}

function gameOver(g: ClassicGame, winners: Winner[]) {
  const mixed = mixedLovers(g);
  g.winningPlayers = g.seats.filter((id) => {
    if (winners.includes('lovers')) return mixed?.includes(id) ?? false;
    if (winners.includes('tanner')) return g.roles[id] === 'tanner' && !g.alive[id];
    if (mixed?.includes(id)) return false;
    const team = teamOf(g, id);
    return (
      (team === 'village' && winners.includes('village')) ||
      (team === 'wolf' && winners.includes('wolf'))
    );
  });
  g.phase = { kind: 'over', winners };
  cue(g, { k: 'game-over', winners });
}

function startDay(g: ClassicGame, at: number) {
  g.day = g.night;
  log(g, { k: 'day', n: g.day });
  const ms = g.day === 1 ? g.timings.firstDayMs : g.timings.dayMs;
  g.phase = {
    kind: 'day',
    endsAt: at + ms,
    remainingMs: ms,
    warned: ms <= g.timings.warningMs * 2,
    sub: null,
    ready: [],
  };
  cue(g, {
    k: 'day',
    n: g.day,
    minutes: Math.round(ms / 60_000),
    ...(g.quickVote ? { quick: true } : {}),
  });
}

// ---------------------------------------------------------------------------
// Prompts and views

function promptFor(g: ClassicGame, id: string): Prompt {
  const sleep: Prompt = { kind: 'sleep' };
  const role = g.roles[id];
  if (!role || g.paused) return sleep;
  const p = g.phase;

  if (p.kind === 'hunter') {
    return p.hunter === id ? pick(g, 'hunter', others(g, id), 1, []) : sleep;
  }
  if (!g.alive[id]) return sleep;

  if (p.kind === 'day') {
    const sub = p.sub;
    if (
      sub?.kind === 'nominated' &&
      id !== sub.by &&
      id !== sub.nominee &&
      g.memory.silenced !== id
    ) {
      return { kind: 'second', nominee: sub.nominee, by: sub.by };
    }
    if (sub?.kind === 'voting') {
      return {
        kind: 'vote',
        nominee: sub.nominee,
        yours: sub.votes[id] ?? null,
        forced: role === 'village-idiot',
      };
    }
    if (sub?.kind === 'ballot') {
      // The Mute Mage's victim cannot talk but still votes.
      return {
        kind: 'ballot',
        options: others(g, id),
        yours: sub.votes[id] ?? null,
        voted: id in sub.votes,
      };
    }
    return sleep;
  }
  if (p.kind !== 'night') return sleep;

  const call = g.calls[p.step]!;
  const acts = g.acts;
  const suspect = (note: string | null) =>
    pick(g, 'suspect', others(g, id), 1, acts.suspects[id] ? [acts.suspects[id]] : [], note);
  const isWolf = inPack(g, id);

  if (call === 'wolves' && isWolf) {
    const pack = alivePack(g).map((w) => ({ id: w, picks: acts.wolves[w] ?? [] }));
    if (quietNight(g)) {
      // Wolves only meet on night 1, but still get something to tap so they look as busy as
      // everyone else [AD, anti-tell]. Their tap counts as a suspicion for the stats.
      return { ...suspect('meet-only'), pack };
    }
    const count = wolfTargetCount(g);
    return {
      ...pick(g, 'wolves', aliveIds(g), count, acts.wolves[id] ?? [], count > 1 ? 'double' : null),
      pack,
    };
  }
  // A turned player lost their old power (VIET-R-TURN-01).
  const acting = isTurned(g, id) ? null : role;
  if (call === 'curse' && acting === 'cursed-wolf') {
    if (g.memory.curseUsed) return suspect('used');
    const victim = acts.wolfVictims[0];
    if (!victim) return suspect('no-victim');
    return pick(g, 'curse', [victim], 1, acts.curse ? [acts.curse] : [], 'curse');
  }
  if (call === 'cupid' && acting === 'cupid') {
    // Cupid may pair themselves (VIET-R-CUPID-01).
    return pick(g, 'cupid', aliveIds(g), 2, acts.cupid ?? []);
  }
  if (call !== acting) return suspect(null);

  switch (call) {
    case 'bodyguard': {
      const quiet = quietNight(g);
      // Ma sói Việt: the Bodyguard may protect themselves (VIET-R-BG-01).
      const pool = isViet(g) ? aliveIds(g) : others(g, id);
      const options = pool.filter((o) => quiet || o !== g.memory.lastProtected);
      const chosen = quiet ? acts.dummy[id] : acts.bodyguard;
      const selected = chosen ? [chosen] : [];
      return pick(g, 'bodyguard', options, 1, selected, quiet ? 'no-effect' : null);
    }
    case 'witch':
      if (quietNight(g)) return suspect('no-effect');
      if (!witchHasPotion(g)) return suspect('used');
      return {
        kind: 'witch',
        targets: [...acts.wolfVictims],
        options: others(g, id),
        choice: acts.witch,
        canSave: !isViet(g) || !g.memory.witchSaveUsed,
        canKill: !isViet(g) || !g.memory.witchKillUsed,
      };
    case 'seer':
      return {
        ...pick(g, 'seer', others(g, id), 1, acts.seer ? [acts.seer] : []),
        locked: !!acts.seer,
      };
    case 'sorceress':
      return {
        ...pick(g, 'sorceress', others(g, id), 1, acts.sorceress ? [acts.sorceress] : []),
        locked: !!acts.sorceress,
      };
    case 'spellcaster': {
      // UW: never the same player twice; Ma sói Việt: not two nights running (VIET-R-MUTE-01).
      const options = others(g, id).filter((o) =>
        isViet(g) ? o !== g.memory.lastSilenced : !g.memory.spellcasterUsed.includes(o),
      );
      return pick(g, 'spellcaster', options, 1, acts.spellcaster ? [acts.spellcaster] : []);
    }
    case 'mason':
      return suspect('masons');
    case 'insomniac':
      return suspect('insomniac');
    default:
      return suspect(null);
  }
}

function pick(
  _g: ClassicGame,
  purpose: Extract<Prompt, { kind: 'pick' }>['purpose'],
  options: string[],
  count: number,
  selected: string[],
  note: string | null = null,
): Extract<Prompt, { kind: 'pick' }> {
  return {
    kind: 'pick',
    purpose,
    options,
    count,
    centerCount: 0,
    selected,
    selectedCenter: [],
    locked: false,
    pack: null,
    note,
  };
}

function phaseView(g: ClassicGame): ClassicPhaseView {
  const p = g.phase;
  switch (p.kind) {
    case 'reveal':
      return { kind: 'reveal', seen: g.seen.length, total: g.seats.length };
    case 'night':
      return { kind: 'night', night: g.night, call: g.calls[p.step]!, endsAt: p.endsAt };
    case 'dawn':
      return { kind: 'dawn', endsAt: p.endsAt, deaths: p.deaths, silenced: p.silenced };
    case 'hunter':
      return { kind: 'hunter', hunter: p.hunter, endsAt: p.endsAt };
    case 'dusk':
      return { kind: 'dusk', endsAt: p.endsAt, death: p.death };
    case 'over':
      return { kind: 'over', winners: p.winners };
    case 'day': {
      const sub = p.sub;
      const total = aliveIds(g).length;
      return {
        kind: 'day',
        day: g.day,
        silenced: g.memory.silenced,
        endsAt: p.endsAt,
        remainingMs: p.remainingMs,
        ready: (p.ready ?? []).filter((id) => g.alive[id]),
        readyNeeded: Math.floor(total / 2) + 1,
        sub:
          sub === null
            ? null
            : sub.kind === 'voting'
              ? {
                  kind: 'voting',
                  nominee: sub.nominee,
                  endsAt: sub.endsAt,
                  voted: Object.keys(sub.votes).length,
                  total,
                }
              : sub.kind === 'ballot'
                ? { kind: 'ballot', endsAt: sub.endsAt, votes: { ...sub.votes }, total }
                : sub,
      };
    }
  }
}

/** Projection for one player, or for the narrator display when `viewer` is null. */
export function classicView(game: ClassicGame, viewer: string | null, now: number): ClassicView {
  const g = withDefaults({ ...game, memory: { ...game.memory } });
  const over = g.phase.kind === 'over';
  return {
    kind: 'classic',
    now,
    paused: g.paused !== null,
    seats: g.seats.map((id) => {
      const dead = !g.alive[id];
      const role = g.roles[id]!;
      const showRole = over || (dead && g.reveal === 'role');
      const showTeam = over || (dead && g.reveal !== 'none');
      return {
        id,
        alive: !dead,
        role: showRole ? role : null,
        team: showTeam ? teamOf(g, id) : null,
        ...(showRole && isTurned(g, id) ? { turned: true } : {}),
      };
    }),
    phase: over ? phaseView(g) : hideNightCauses(phaseView(g)),
    cues: over ? g.cues : g.cues.map(hideCueCause),
    wolfMajority: g.wolfMajority,
    rules: g.rules,
    quickVote: g.quickVote,
    clock: clockOf(g),
    you:
      viewer !== null && viewer in g.roles
        ? {
            role: g.roles[viewer]!,
            alive: !!g.alive[viewer],
            seen: g.seen.includes(viewer),
            silenced: g.phase.kind === 'day' && g.memory.silenced === viewer,
            turned: isTurned(g, viewer),
            knowledge: g.knowledge[viewer] ?? [],
            prompt: promptFor(g, viewer),
          }
        : null,
    stats: over
      ? {
          roles: { ...g.roles },
          timeline: g.timeline ?? [],
          deaths: g.deaths,
          votes: g.votes,
          suspected: g.suspected,
          winningPlayers: g.winningPlayers,
          turned: g.turned,
          lovers: g.lovers,
        }
      : null,
  };
}

/** Night n, or day n (dawn after night n is already day n; dusk still belongs to the day). */
function clockOf(g: ClassicGame): ClassicView['clock'] {
  switch (g.phase.kind) {
    case 'reveal':
    case 'over':
      return null;
    case 'night':
      return { kind: 'night', n: g.night };
    default:
      return { kind: 'day', n: Math.max(g.day, g.night) };
  }
}

/** During the game nobody may learn whether a night death came from the wolves or the Witch. */
function publicDeath(d: Death): Death {
  return d.cause === 'wolves' || d.cause === 'witch' ? { ...d, cause: 'night' } : d;
}

function hideNightCauses(p: ClassicPhaseView): ClassicPhaseView {
  if (p.kind === 'dawn') return { ...p, deaths: p.deaths.map(publicDeath) };
  if (p.kind === 'dusk') return { ...p, death: publicDeath(p.death) };
  return p;
}

function hideCueCause(entry: CueEntry): CueEntry {
  const c = entry.cue;
  if (c.k === 'dawn') return { ...entry, cue: { ...c, deaths: c.deaths.map(publicDeath) } };
  if (c.k === 'eliminated') return { ...entry, cue: { ...c, death: publicDeath(c.death) } };
  return entry;
}

// ---------------------------------------------------------------------------
// Helpers

/** Night 1 under the official rule: wolves only meet, protections have no effect. */
function quietNight(g: ClassicGame): boolean {
  return g.night === 1 && !g.firstNightKill;
}

/** Adds to the story (games saved before the timeline existed start an empty one). */
function log(g: ClassicGame, event: TimelineEvent) {
  (g.timeline ??= []).push(event);
}

function emptyActs(): NightActs {
  return {
    wolves: {},
    wolfVictims: [],
    bodyguard: null,
    witch: null,
    seer: null,
    sorceress: null,
    spellcaster: null,
    cupid: null,
    curse: null,
    suspects: {},
    dummy: {},
  };
}

function aliveIds(g: ClassicGame): string[] {
  return g.seats.filter((id) => g.alive[id]);
}

function others(g: ClassicGame, id: string): string[] {
  return aliveIds(g).filter((o) => o !== id);
}

function aliveWith(g: ClassicGame, role: ClassicRoleId): string[] {
  return aliveIds(g).filter((id) => g.roles[id] === role);
}

function alivePack(g: ClassicGame): string[] {
  return aliveIds(g).filter((id) => inPack(g, id));
}

function isViet(g: ClassicGame): boolean {
  return g.rules === 'viet';
}

function isTurned(g: ClassicGame, id: string): boolean {
  return g.turned.includes(id);
}

/** Wakes and hunts with the wolves. */
function inPack(g: ClassicGame, id: string): boolean {
  return PACK_ROLES.includes(g.roles[id]!) || isTurned(g, id);
}

/** What the Seer sees, and who counts as a wolf for the win. */
function seenAsWolf(g: ClassicGame, id: string): boolean {
  return isTurned(g, id) || roleDef(g.roles[id]!).seenAsWolf;
}

function teamOf(g: ClassicGame, id: string): Team {
  return isTurned(g, id) ? 'wolf' : roleDef(g.roles[id]!).team;
}

function witchHasPotion(g: ClassicGame): boolean {
  return isViet(g) ? !(g.memory.witchSaveUsed && g.memory.witchKillUsed) : !g.memory.witchUsed;
}

/** Games saved before Ma sói Việt existed lack its fields. */
function withDefaults(g: ClassicGame): ClassicGame {
  g.rules ??= 'uw';
  g.quickVote ??= false;
  g.turned ??= [];
  g.lovers ??= null;
  g.winningPlayers ??= [];
  g.timings = { ...DEFAULT_TIMINGS, ...g.timings };
  const m = g.memory;
  m.witchSaveUsed ??= false;
  m.witchKillUsed ??= false;
  m.curseUsed ??= false;
  m.elderHit ??= [];
  m.lastSilenced ??= null;
  g.acts.cupid ??= null;
  g.acts.curse ??= null;
  return g;
}

function learn(g: ClassicGame, id: string, item: Knowledge) {
  (g.knowledge[id] ??= []).push(item);
}

function cue(g: ClassicGame, c: Cue) {
  g.cueSeq += 1;
  g.cues.push({ seq: g.cueSeq, cue: c });
  if (g.cues.length > CUE_HISTORY) g.cues.splice(0, g.cues.length - CUE_HISTORY);
}

function ok(game: ClassicGame): ClassicResult {
  return { ok: true, game };
}

function fail(error: ErrorCode): ClassicResult {
  return { ok: false, error };
}
