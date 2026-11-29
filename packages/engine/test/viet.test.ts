import type { ClassicRoleId, Prompt } from '@bwf/protocol';
import { describe, expect, it } from 'vitest';
import {
  applyClassic,
  classicDeadline,
  classicView,
  deckRoles,
  nightScript,
  startClassic,
  validateSetup,
  vietDeck,
  type ClassicAction,
  type ClassicGame,
  type ClassicTimings,
} from '../src/index.ts';

/** Ma sói Việt rules (docs/rules/viet.md). */

const FAST: ClassicTimings = {
  firstDayMs: 60_000,
  dayMs: 60_000,
  nightStepMs: 1_000,
  wolvesStepMs: 1_000,
  witchStepMs: 1_000,
  secondMs: 1_000,
  defenseMs: 1_000,
  voteMs: 1_000,
  hunterMs: 1_000,
  ballotMs: 1_000,
  dawnMs: 1_000,
  duskMs: 1_000,
  warningMs: 10_000,
  minResumeMs: 5_000,
};

class Sim {
  game: ClassicGame;
  now = 0;

  constructor(roles: ClassicRoleId[], quickVote = true) {
    const seats = roles.map((_, i) => `p${i + 1}`);
    this.game = startClassic({
      seats,
      roles: Object.fromEntries(seats.map((id, i) => [id, roles[i]!])),
      deck: roles.reduce<Record<string, number>>((d, r) => ({ ...d, [r]: (d[r] ?? 0) + 1 }), {}),
      reveal: 'role',
      dayMinutes: 1,
      rules: 'viet',
      quickVote,
      timings: FAST,
    });
    this.do({ type: 'start' });
  }

  do(action: ClassicAction) {
    const r = applyClassic(this.game, action, this.now);
    if (!r.ok) throw new Error(`${action.type} rejected: ${r.error}`);
    this.game = r.game;
    return this;
  }

  error(action: ClassicAction) {
    const r = applyClassic(this.game, action, this.now);
    return r.ok ? null : r.error;
  }

  next() {
    const at = classicDeadline(this.game);
    if (at === null) throw new Error(`no deadline in ${this.game.phase.kind}`);
    this.now = at;
    return this.do({ type: 'tick' });
  }

  until(predicate: (g: ClassicGame) => boolean, label: string) {
    for (let i = 0; i < 100; i++) {
      if (predicate(this.game)) return this;
      this.next();
    }
    throw new Error(`never reached ${label}`);
  }

  untilCall(call: string, night = this.game.night) {
    return this.until((g) => {
      const p = g.phase;
      return p.kind === 'night' && g.calls[p.step] === call && g.night === night;
    }, `call ${call}`);
  }

  untilDay() {
    return this.until((g) => g.phase.kind === 'day', 'day');
  }

  prompt(id: string): Prompt {
    return classicView(this.game, id, this.now).you!.prompt;
  }

  act(id: string, players: string[], witch?: 'save' | 'kill' | 'pass') {
    return this.do({ type: 'act', playerId: id, players, witch });
  }

  /** Night: the wolves (`wolves`) bite `victim`. */
  bite(wolves: string[], victim: string) {
    this.untilCall('wolves');
    for (const w of wolves) this.act(w, [victim]);
    return this;
  }

  dead(id: string) {
    return !this.game.alive[id];
  }
}

describe('Ma sói Việt setup', () => {
  it('builds the deck from the player count', () => {
    expect(vietDeck(5)).toEqual({ werewolf: 1, seer: 1, bodyguard: 1, villager: 2 });
    expect(vietDeck(8)).toEqual({
      werewolf: 2,
      seer: 1,
      bodyguard: 1,
      witch: 1,
      hunter: 1,
      villager: 2,
    });
    expect(vietDeck(12)).toEqual({
      werewolf: 3,
      seer: 1,
      bodyguard: 1,
      witch: 1,
      hunter: 1,
      tanner: 1,
      spellcaster: 1,
      villager: 3,
    });
    expect(vietDeck(14).werewolf).toBe(4);
    for (let n = 3; n <= 20; n++) {
      const roles = vietDeck(n);
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      const errors = validateSetup({ roles, moderatorId: null, game: 'viet' }, ids).filter(
        (i) => i.level === 'error',
      );
      expect(errors).toEqual([]);
    }
  });

  it('uses the automatic deck only when it is on', () => {
    const setup = { game: 'viet' as const, roles: {}, vietRoles: { werewolf: 1 }, autoRoles: true };
    expect(deckRoles(setup, 6)).toEqual(vietDeck(6));
    expect(deckRoles({ ...setup, autoRoles: false }, 6)).toEqual({ werewolf: 1 });
  });

  it('refuses too many wolves and roles from another game', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const issues = validateSetup(
      { roles: { werewolf: 2, 'wolf-cub': 0, mason: 1, seer: 1 }, moderatorId: null, game: 'viet' },
      ids,
    ).map((i) => i.code);
    expect(issues).toContain('too_many_wolves');
    expect(issues).toContain('not_in_game');
  });

  it('calls Cupid on night 1 and the Cursed Wolf right after the pack', () => {
    const deck = { cupid: 1, bodyguard: 1, werewolf: 1, 'cursed-wolf': 1, witch: 1, seer: 1 };
    expect(nightScript(deck, 'first', true, 'viet').map((s) => s.call)).toEqual([
      'cupid',
      'bodyguard',
      'wolves',
      'curse',
      'witch',
      'seer',
    ]);
    expect(nightScript(deck, 'later', true, 'viet').map((s) => s.call)).not.toContain('cupid');
  });
});

describe('Ma sói Việt night', () => {
  it('wolves bite on night 1 and the most picked player dies', () => {
    const s = new Sim([
      'werewolf',
      'werewolf',
      'werewolf',
      'villager',
      'villager',
      'seer',
      'villager',
      'villager',
    ]);
    s.untilCall('wolves');
    s.act('p1', ['p4']).act('p2', ['p4']).act('p3', ['p5']);
    s.untilDay();
    expect(s.dead('p4')).toBe(true);
    expect(s.dead('p5')).toBe(false);
  });

  it('the Bodyguard may protect themselves', () => {
    const s = new Sim(['werewolf', 'bodyguard', 'villager', 'villager']);
    s.untilCall('bodyguard');
    const prompt = s.prompt('p2');
    expect(prompt.kind === 'pick' && prompt.options).toContain('p2');
    s.act('p2', ['p2']);
    s.bite(['p1'], 'p2').untilDay();
    expect(s.dead('p2')).toBe(false);
  });

  it('the Witch has one healing and one poison potion, and may heal herself', () => {
    const s = new Sim(['werewolf', 'witch', 'villager', 'villager', 'villager', 'villager']);
    s.bite(['p1'], 'p2').untilCall('witch');
    let prompt = s.prompt('p2');
    expect(prompt).toMatchObject({ kind: 'witch', targets: ['p2'], canSave: true, canKill: true });
    s.act('p2', ['p2'], 'save').untilDay();
    expect(s.dead('p2')).toBe(false);

    s.do({ type: 'skip' }).do({ type: 'skip' }); // open and close an empty vote → night 2
    s.bite(['p1'], 'p3').untilCall('witch', 2);
    prompt = s.prompt('p2');
    expect(prompt).toMatchObject({ kind: 'witch', canSave: false, canKill: true });
    expect(s.error({ type: 'act', playerId: 'p2', players: ['p3'], witch: 'save' })).toBe(
      'not_allowed',
    );
    s.act('p2', ['p1'], 'kill').until((g) => g.phase.kind === 'over', 'game over');
    expect(s.dead('p1')).toBe(true); // wolves gone → village wins
    expect(s.game.phase.kind).toBe('over');
  });

  it('the Witch still sees a victim the Bodyguard protected', () => {
    const s = new Sim(['werewolf', 'bodyguard', 'witch', 'villager', 'villager', 'villager']);
    s.untilCall('bodyguard').act('p2', ['p4']);
    s.bite(['p1'], 'p4').untilCall('witch');
    expect(s.prompt('p3')).toMatchObject({ kind: 'witch', targets: ['p4'] });
  });

  it('a poisoned Hunter cannot shoot', () => {
    const s = new Sim(['werewolf', 'witch', 'hunter', 'villager', 'villager', 'villager']);
    s.bite(['p1'], 'p4').untilCall('witch').act('p2', ['p3'], 'kill');
    s.next();
    s.until((g) => g.phase.kind !== 'dawn', 'after dawn');
    expect(s.game.phase.kind).toBe('day');
    expect(s.dead('p3')).toBe(true);
  });

  it('the Elder survives the first bite only', () => {
    const s = new Sim(['werewolf', 'elder', 'villager', 'villager', 'villager']);
    s.bite(['p1'], 'p2').untilDay();
    expect(s.dead('p2')).toBe(false);
    expect(classicView(s.game, 'p2', s.now).you!.knowledge).toContainEqual({
      k: 'elder',
      night: 1,
    });
    s.do({ type: 'skip' }).do({ type: 'skip' });
    s.bite(['p1'], 'p2').untilDay();
    expect(s.dead('p2')).toBe(true);
  });

  it('the Cursed Wolf turns the victim into a werewolf, once', () => {
    const s = new Sim([
      'werewolf',
      'cursed-wolf',
      'seer',
      'villager',
      'villager',
      'villager',
      'villager',
    ]);
    s.bite(['p1', 'p2'], 'p3').untilCall('curse');
    expect(s.prompt('p2')).toMatchObject({ kind: 'pick', purpose: 'curse', options: ['p3'] });
    s.act('p2', ['p3']).untilDay();
    expect(s.dead('p3')).toBe(false);
    const view = classicView(s.game, 'p3', s.now).you!;
    expect(view.turned).toBe(true);
    expect(view.knowledge).toContainEqual({ k: 'wolves', ids: ['p1', 'p2', 'p3'] });
    // The former Seer lost the power and now hunts with the pack.
    s.do({ type: 'skip' }).do({ type: 'skip' });
    s.untilCall('wolves', 2);
    expect(s.prompt('p3')).toMatchObject({ kind: 'pick', purpose: 'wolves' });
    s.act('p1', ['p4']).act('p2', ['p4']).act('p3', ['p4']).untilCall('curse', 2);
    expect(s.prompt('p2')).toMatchObject({ kind: 'pick', purpose: 'suspect', note: 'used' });
    s.untilCall('seer', 2);
    expect(s.prompt('p3')).toMatchObject({ purpose: 'suspect' });
  });

  it('a cursed Hunter no longer shoots', () => {
    const s = new Sim([
      'werewolf',
      'cursed-wolf',
      'hunter',
      'villager',
      'villager',
      'villager',
      'villager',
    ]);
    s.bite(['p1', 'p2'], 'p3').untilCall('curse').act('p2', ['p3']).untilDay();
    s.do({ type: 'skip' });
    for (const id of ['p1', 'p2', 'p4', 'p5', 'p6', 'p7'])
      s.do({ type: 'ballot', playerId: id, target: 'p3' });
    s.do({ type: 'ballot', playerId: 'p3', target: null });
    expect(s.dead('p3')).toBe(true);
    expect(s.game.phase.kind).toBe('dusk');
    expect(s.game.pendingHunters).toEqual([]);
  });

  it('the curse is kept when the Elder takes the bite', () => {
    const s = new Sim([
      'werewolf',
      'cursed-wolf',
      'elder',
      'villager',
      'villager',
      'villager',
      'villager',
    ]);
    s.bite(['p1', 'p2'], 'p3').untilCall('curse').act('p2', ['p3']).untilDay();
    expect(s.game.turned).toEqual([]);
    expect(s.game.memory.curseUsed).toBe(false);
  });

  it('a bitten Half-wolf becomes a werewolf and meets the pack at dawn', () => {
    const s = new Sim(['werewolf', 'half-wolf', 'villager', 'villager', 'villager', 'villager']);
    s.bite(['p1'], 'p2').untilDay();
    expect(s.dead('p2')).toBe(false);
    expect(s.game.turned).toEqual(['p2']);
    expect(classicView(s.game, 'p2', s.now).you!.knowledge).toContainEqual({
      k: 'wolves',
      ids: ['p1', 'p2'],
    });
  });
});

describe('Ma sói Việt lovers', () => {
  it('Cupid may pair themselves; lovers learn each other and their roles; heartbreak', () => {
    const s = new Sim(['cupid', 'werewolf', 'villager', 'villager', 'villager', 'villager']);
    s.untilCall('cupid');
    const prompt = s.prompt('p1');
    expect(prompt).toMatchObject({ kind: 'pick', purpose: 'cupid', count: 2 });
    expect(prompt.kind === 'pick' && prompt.options).toContain('p1');
    s.act('p1', ['p1', 'p3']);
    s.bite(['p2'], 'p3').untilDay();
    expect(classicView(s.game, 'p1', s.now).you!.knowledge).toContainEqual({
      k: 'lovers',
      ids: ['p1', 'p3'],
      roles: ['cupid', 'villager'],
    });
    expect(s.dead('p3')).toBe(true);
    expect(s.dead('p1')).toBe(true);
    expect(s.game.deaths.map((d) => d.cause)).toEqual(['wolves', 'heartbreak']);
  });

  it('lovers from different teams win when only they are left', () => {
    const s = new Sim(['cupid', 'werewolf', 'villager', 'villager']);
    s.untilCall('cupid').act('p1', ['p2', 'p3']);
    s.bite(['p2'], 'p4').untilDay();
    // p1 (Cupid), p2 (wolf, lover), p3 (lover) alive: no win yet.
    expect(s.game.phase.kind).toBe('day');
    s.do({ type: 'skip' });
    s.do({ type: 'ballot', playerId: 'p2', target: 'p1' });
    s.do({ type: 'ballot', playerId: 'p3', target: 'p1' });
    s.do({ type: 'ballot', playerId: 'p1', target: null });
    expect(s.dead('p1')).toBe(true);
    s.until((g) => g.phase.kind === 'over', 'game over');
    const over = s.game.phase;
    expect(over.kind === 'over' && over.winners).toEqual(['lovers']);
    expect(s.game.winningPlayers).toEqual(['p2', 'p3']);
  });

  it('a hunter who dies of heartbreak still shoots', () => {
    const s = new Sim(['cupid', 'werewolf', 'hunter', 'villager', 'villager', 'villager']);
    s.untilCall('cupid').act('p1', ['p3', 'p4']);
    s.bite(['p2'], 'p4');
    s.until((g) => g.phase.kind === 'hunter' || g.phase.kind === 'day', 'hunter');
    expect(s.game.phase).toMatchObject({ kind: 'hunter', hunter: 'p3' });
    expect(s.game.deaths.map((d) => d.cause)).toEqual(['wolves', 'heartbreak']);
  });
});

describe('Ma sói Việt day', () => {
  function toVote(roles: ClassicRoleId[]) {
    const s = new Sim(roles);
    s.untilCall('wolves');
    s.untilDay();
    return s;
  }

  it('"vote now" from more than half of the living opens the vote', () => {
    const s = toVote(['werewolf', 'villager', 'villager', 'villager', 'villager']);
    expect(s.error({ type: 'nominate', by: 'p2', target: 'p1' })).toBe('wrong_phase');
    s.do({ type: 'ready', playerId: 'p2' }).do({ type: 'ready', playerId: 'p3' });
    let p = s.game.phase;
    expect(p.kind === 'day' && p.sub).toBeNull();
    s.do({ type: 'ready', playerId: 'p4' });
    p = s.game.phase;
    expect(p.kind === 'day' && p.sub?.kind).toBe('ballot');
  });

  it('a late "vote now" tap after the vote opened is harmless', () => {
    const s = toVote(['werewolf', 'villager', 'villager', 'villager', 'villager']);
    for (const id of ['p2', 'p3', 'p4']) s.do({ type: 'ready', playerId: id });
    expect(s.error({ type: 'ready', playerId: 'p5' })).toBeNull();
  });

  it('the most voted player is hanged; the Tanner wins only when hanged', () => {
    const s = toVote(['werewolf', 'tanner', 'villager', 'villager', 'villager']);
    s.do({ type: 'skip' });
    expect(s.prompt('p3')).toMatchObject({ kind: 'ballot', voted: false });
    s.do({ type: 'ballot', playerId: 'p1', target: 'p2' });
    s.do({ type: 'ballot', playerId: 'p3', target: 'p2' });
    s.do({ type: 'ballot', playerId: 'p4', target: 'p1' });
    s.do({ type: 'ballot', playerId: 'p5', target: 'p2' });
    s.do({ type: 'ballot', playerId: 'p2', target: null });
    expect(s.dead('p2')).toBe(true);
    expect(s.game.timeline.at(-2)).toMatchObject({ k: 'ballot', target: 'p2' });
    s.next();
    const over = s.game.phase;
    expect(over.kind === 'over' && over.winners).toEqual(['tanner']);
    expect(s.game.winningPlayers).toEqual(['p2']);
  });

  it('a tie, or as many skips as the top votes, hangs nobody and the night follows', () => {
    const s = toVote(['werewolf', 'villager', 'villager', 'villager', 'villager']);
    s.do({ type: 'skip' });
    s.do({ type: 'ballot', playerId: 'p2', target: 'p1' });
    s.do({ type: 'ballot', playerId: 'p3', target: 'p1' });
    // p1, p4, p5 never vote: three skips beat two votes.
    s.next();
    expect(s.game.alive).toMatchObject({ p1: true });
    expect(s.game.phase.kind).toBe('night');
    expect(s.game.night).toBe(2);
  });

  it('the Tanner killed at night does not win', () => {
    const s = new Sim(['werewolf', 'tanner', 'villager', 'villager', 'villager']);
    s.bite(['p1'], 'p2').untilDay();
    expect(s.dead('p2')).toBe(true);
    expect(s.game.phase.kind).toBe('day');
  });

  it('the Mute Mage cannot pick the same player two nights running', () => {
    const s = new Sim(['werewolf', 'spellcaster', 'villager', 'villager', 'villager', 'villager']);
    s.untilCall('spellcaster').act('p2', ['p3']);
    s.untilDay().do({ type: 'skip' }).do({ type: 'skip' });
    s.untilCall('spellcaster', 2);
    let prompt = s.prompt('p2');
    expect(prompt.kind === 'pick' && prompt.options).not.toContain('p3');
    s.act('p2', ['p4']);
    s.untilDay().do({ type: 'skip' }).do({ type: 'skip' });
    s.untilCall('spellcaster', 3);
    prompt = s.prompt('p2');
    expect(prompt.kind === 'pick' && prompt.options).toContain('p3');
  });
});
