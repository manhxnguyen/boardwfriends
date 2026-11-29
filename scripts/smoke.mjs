#!/usr/bin/env node
/**
 * End-to-end smoke test against a running server (dev or deployed).
 * Simulates several phones joining a room over real WebSockets.
 *
 *   pnpm dev                      # in another terminal
 *   pnpm smoke                    # defaults to http://localhost:5173
 *   pnpm smoke https://<your-worker>.workers.dev
 */
import assert from 'node:assert/strict';

const BASE = (process.argv[2] ?? 'http://localhost:5173').replace(/\/$/, '');
const WS_BASE = BASE.replace(/^http/, 'ws');
const PROTOCOL_VERSION = 10;
const SETUP = {
  t: 'setup',
  game: 'classic',
  mode: 'manual',
  roles: {},
  vietRoles: {},
  autoRoles: true,
  quickVote: true,
  oneNightRoles: {},
  moderatorId: null,
  publicRoles: true,
  reveal: 'role',
  firstNightKill: true,
  wolfMajority: false,
  dayMinutes: 5,
  defenseMinutes: 1,
  voice: false,
};
const TIMEOUT_MS = 5000;

let step = 0;
async function check(name, fn) {
  step++;
  try {
    await fn();
    console.log(`  ✔ ${step}. ${name}`);
  } catch (error) {
    console.error(`  ✘ ${step}. ${name}\n`, error);
    process.exit(1);
  }
}

const token = (label) =>
  `smoke-${label}-${Math.random().toString(36).slice(2, 14)}`.padEnd(20, 'x');

/** A fake phone: queues incoming frames and lets the test await specific messages. */
class Client {
  constructor(code) {
    this.frames = [];
    this.waiters = [];
    this.closed = null;
    this.ws = new WebSocket(`${WS_BASE}/api/rooms/${code}/ws`);
    this.opened = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = () => reject(new Error('socket error'));
    });
    this.ws.onmessage = (e) => {
      const msg = e.data === 'pong' ? { t: 'pong' } : JSON.parse(e.data);
      this.frames.push(msg);
      this.#flush();
    };
    this.closedPromise = new Promise((resolve) => {
      this.ws.onclose = (e) => {
        this.closed = e.code;
        resolve(e.code);
      };
    });
  }

  send(msg) {
    this.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }

  async hello(tok, name, v = PROTOCOL_VERSION, as = 'player') {
    await this.opened;
    this.send({ t: 'hello', v, token: tok, name, as });
  }

  /** Resolves with the first queued (or future) message matching `predicate`, consuming it. */
  next(predicate, label = 'message') {
    return new Promise((resolve, reject) => {
      const waiter = { predicate, resolve };
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        reject(new Error(`timeout waiting for ${label}; got ${JSON.stringify(this.frames)}`));
      }, TIMEOUT_MS);
      waiter.resolve = (msg) => {
        clearTimeout(timer);
        resolve(msg);
      };
      this.waiters.push(waiter);
      this.#flush();
    });
  }

  /** Waits for a state broadcast whose lobby satisfies `predicate`. */
  lobby(predicate, label) {
    return this.state((r) => predicate(r.lobby), label).then((r) => r.lobby);
  }

  /** Waits for a state broadcast whose room view satisfies `predicate`. */
  state(predicate, label) {
    return this.next((m) => m.t === 'state' && predicate(m.room), label).then((m) => m.room);
  }

  waitClosed() {
    return Promise.race([
      this.closedPromise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('socket did not close')), TIMEOUT_MS),
      ),
    ]);
  }

  close() {
    this.ws.close();
  }

  #flush() {
    for (const waiter of [...this.waiters]) {
      const index = this.frames.findIndex(waiter.predicate);
      if (index === -1) continue;
      const [msg] = this.frames.splice(index, 1);
      this.waiters = this.waiters.filter((w) => w !== waiter);
      waiter.resolve(msg);
    }
  }
}

const player = (lobby, id) => lobby.players.find((p) => p.id === id);

console.log(`Smoke test against ${BASE}\n`);

let code;
let a, b, b2;
const tokA = token('a');
const tokB = token('b');
let idA, idB;

await check('SPA fallback serves the app for /r/:code', async () => {
  const res = await fetch(`${BASE}/r/ABCD`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /<div id="app">/);
});

await check('create a room', async () => {
  const res = await fetch(`${BASE}/api/rooms`, { method: 'POST' });
  assert.equal(res.status, 201);
  ({ code } = await res.json());
  assert.match(code, /^[A-HJ-NP-Z]{4}$/);
});

await check('room info shows 0 players', async () => {
  const res = await fetch(`${BASE}/api/rooms/${code}`);
  assert.deepEqual(await res.json(), { code, players: 0 });
});

await check('malformed or unknown room codes return 404', async () => {
  assert.equal((await fetch(`${BASE}/api/rooms/AB0`)).status, 404);
  // A well-formed code that was never created. Pick one that differs from ours.
  const unused = code === 'ZZZZ' ? 'YYYY' : 'ZZZZ';
  const res = await fetch(`${BASE}/api/rooms/${unused}`);
  assert.ok([404, 200].includes(res.status)); // 200 only if someone really created it
  if (res.status === 404) {
    const ws = new WebSocket(`${WS_BASE}/api/rooms/${unused}/ws`);
    const closed = await new Promise((resolve) => {
      ws.onerror = () => resolve('error');
      ws.onclose = () => resolve('closed');
    });
    assert.ok(closed === 'error' || closed === 'closed', 'socket to unknown room must not open');
  }
});

await check('first player joins and becomes host', async () => {
  a = new Client(code);
  await a.hello(tokA, 'An');
  const welcome = await a.next((m) => m.t === 'welcome', 'welcome');
  idA = welcome.you;
  assert.equal(welcome.room.lobby.hostId, idA);
  assert.equal(welcome.room.lobby.players.length, 1);
  assert.ok(!JSON.stringify(welcome).includes(tokA), 'token must not be broadcast');
});

await check('second player joins; host sees them', async () => {
  b = new Client(code);
  await b.hello(tokB, 'Bình');
  idB = (await b.next((m) => m.t === 'welcome', 'welcome')).you;
  const lobby = await a.lobby((l) => l.players.length === 2, 'lobby with 2 players');
  assert.equal(player(lobby, idB).name, 'Bình');
  assert.ok(!JSON.stringify(lobby).includes(tokB), 'token must not be broadcast');
});

await check('keep-alive ping is answered with pong', async () => {
  b.send('ping');
  await b.next((m) => m.t === 'pong', 'pong');
});

await check('rename is broadcast', async () => {
  b.send({ t: 'rename', name: 'Bình 2' });
  await a.lobby((l) => player(l, idB)?.name === 'Bình 2', 'renamed lobby');
});

await check('invalid messages are rejected without dropping the socket', async () => {
  b.send({ t: 'rename', name: '' });
  const err = await b.next((m) => m.t === 'error', 'error');
  assert.equal(err.code, 'invalid_message');
  b.send('ping');
  await b.next((m) => m.t === 'pong', 'pong after error');
});

await check('a dropped player shows as offline', async () => {
  b.close();
  await a.lobby((l) => player(l, idB)?.connected === false, 'B offline');
});

await check('reconnecting with the same token reclaims the same seat', async () => {
  b = new Client(code);
  await b.hello(tokB, 'Bình 2');
  const welcome = await b.next((m) => m.t === 'welcome', 'welcome');
  assert.equal(welcome.you, idB);
  assert.equal(welcome.room.lobby.players.length, 2);
  await a.lobby((l) => player(l, idB)?.connected === true, 'B online again');
});

await check('a second tab replaces the first one (close code 4001)', async () => {
  b2 = new Client(code);
  await b2.hello(tokB, 'Bình 2');
  assert.equal((await b2.next((m) => m.t === 'welcome', 'welcome')).you, idB);
  assert.equal(await b.waitClosed(), 4001);
  // The replaced socket must not mark B offline.
  await new Promise((r) => setTimeout(r, 300));
  const info = await (await fetch(`${BASE}/api/rooms/${code}`)).json();
  assert.equal(info.players, 2);
});

await check('only the host can kick', async () => {
  b2.send({ t: 'kick', playerId: idA });
  assert.equal((await b2.next((m) => m.t === 'error', 'error')).code, 'not_host');
});

await check('host kicks a player (close code 4003)', async () => {
  a.send({ t: 'kick', playerId: idB });
  await b2.next((m) => m.t === 'kicked', 'kicked');
  assert.equal(await b2.waitClosed(), 4003);
  await a.lobby((l) => l.players.length === 1, 'lobby after kick');
});

await check('outdated client version is rejected (close code 4000)', async () => {
  const old = new Client(code);
  await old.hello(token('old'), 'Old', 0);
  assert.equal((await old.next((m) => m.t === 'error', 'error')).code, 'version_mismatch');
  assert.equal(await old.waitClosed(), 4000);
});

await check('host leaves; room becomes empty (close code 4002)', async () => {
  a.send({ t: 'leave' });
  assert.equal(await a.waitClosed(), 4002);
  const info = await (await fetch(`${BASE}/api/rooms/${code}`)).json();
  assert.equal(info.players, 0);
});

// ---------------------------------------------------------------------------
// M1: digital card deck

await check('M1: host builds a deck, deals, and each phone sees only its own card', async () => {
  const res = await fetch(`${BASE}/api/rooms`, { method: 'POST' });
  const { code: gameCode } = await res.json();
  const names = ['Host', 'P1', 'P2', 'P3', 'P4'];
  const phones = names.map(() => new Client(gameCode));
  const ids = [];
  for (const [i, phone] of phones.entries()) {
    await phone.hello(token(`g${i}`), names[i]);
    ids.push((await phone.next((m) => m.t === 'welcome', 'welcome')).you);
  }
  const [host, ...players] = phones;
  const hostId = ids[0];

  // Host moderates; 4 cards for 4 players.
  host.send({ ...SETUP, roles: { werewolf: 1, seer: 1, villager: 2 }, moderatorId: hostId });
  await players[0].state((r) => r.game.setup?.roles.werewolf === 1, 'setup visible to players');

  // Non-host cannot deal.
  players[0].send({ t: 'deal' });
  assert.equal((await players[0].next((m) => m.t === 'error', 'error')).code, 'not_host');

  host.send({ t: 'deal' });
  const hostView = await host.state((r) => r.game.phase === 'dealt', 'host dealt view');
  assert.equal(hostView.game.yourRole, null, 'moderator has no card');
  assert.equal(hostView.game.assignments.length, 4);
  const table = Object.fromEntries(hostView.game.assignments.map((a) => [a.playerId, a.role]));

  const roles = [];
  for (const [i, phone] of players.entries()) {
    const view = await phone.state((r) => r.game.phase === 'dealt', 'player dealt view');
    assert.equal(view.game.assignments, null, 'players must not see the table');
    assert.equal(view.game.yourRole, table[ids[i + 1]]);
    roles.push(view.game.yourRole);
  }
  assert.deepEqual(roles.sort(), ['seer', 'villager', 'villager', 'werewolf']);

  // Seen tracking reaches the moderator.
  players[0].send({ t: 'seen' });
  await host.state((r) => r.game.seenCount === 1, 'seen count 1');

  // Strangers cannot join mid-round.
  const late = new Client(gameCode);
  await late.hello(token('late'), 'Late');
  assert.equal((await late.next((m) => m.t === 'error', 'error')).code, 'game_in_progress');
  late.close();

  // Host collects the cards. Drop older queued frames so we only see post-reset state.
  players[1].frames.length = 0;
  host.send({ t: 'reset' });
  const after = await players[1].state((r) => r.game.phase === 'setup', 'back to setup');
  assert.equal(after.game.setup.roles.werewolf, 1, 'deck is kept for the next round');
  for (const phone of phones) phone.close();
});

// ---------------------------------------------------------------------------
// M2/M3: app-moderated games and the narrator display

async function freshRoom(names) {
  const { code } = await (await fetch(`${BASE}/api/rooms`, { method: 'POST' })).json();
  const phones = [];
  for (const [i, name] of names.entries()) {
    const phone = new Client(code);
    await phone.hello(token(`${code}${i}`), name);
    phone.id = (await phone.next((m) => m.t === 'welcome', 'welcome')).you;
    phones.push(phone);
  }
  return { code, phones };
}

const playing = (r) => (r.game.phase === 'playing' ? r.game.play : null);

await check('M2: auto Classic deals to everyone; the display sees only public info', async () => {
  const { code, phones } = await freshRoom(['A', 'B', 'C', 'D']);
  const tv = new Client(code);
  await tv.hello(token('tv'), 'TV', PROTOCOL_VERSION, 'display');
  const welcome = await tv.next((m) => m.t === 'welcome', 'display welcome');
  assert.equal(welcome.you, null);
  assert.equal(welcome.room.display, true);
  await phones[0].state((r) => r.lobby.displays === 1, 'display counted');

  phones[0].send({ ...SETUP, mode: 'auto', roles: { werewolf: 1, seer: 1, villager: 2 } });
  phones[0].send({ t: 'deal' });
  const roles = [];
  for (const phone of phones) {
    const view = await phone.state((r) => playing(r), 'playing view');
    assert.equal(view.game.play.kind, 'classic');
    assert.equal(
      view.game.play.seats.every((s) => s.role === null),
      true,
      'no roles leak',
    );
    roles.push(view.game.play.you.role);
  }
  assert.deepEqual(roles.sort(), ['seer', 'villager', 'villager', 'werewolf']);
  const tvView = await tv.state((r) => playing(r), 'display playing view');
  assert.equal(tvView.game.play.you, null);

  phones[0].send({ t: 'start' });
  const night = await tv.state((r) => playing(r)?.phase.kind === 'night', 'night 1');
  assert.equal(night.game.play.phase.call, 'wolves');
  assert.ok(
    night.game.play.cues.some((c) => c.cue.k === 'night'),
    'narration cue',
  );

  // Voice is off: the display cannot pause.
  tv.send({ t: 'voice', cmd: 'pause' });
  assert.equal((await tv.next((m) => m.t === 'error', 'voice refused')).code, 'not_allowed');
  // The host can.
  phones[0].send({ t: 'pause', paused: true });
  await tv.state((r) => playing(r)?.paused === true, 'paused');
  for (const c of [...phones, tv]) c.close();
});

await check('Ma sói Việt is the default and deals an automatic deck', async () => {
  const { phones } = await freshRoom(['A', 'B', 'C', 'D', 'E']);
  const lobby = await phones[0].state((r) => r.game.phase === 'setup', 'setup view');
  assert.equal(lobby.game.setup.game, 'viet');
  assert.equal(lobby.game.setup.mode, 'auto');
  assert.equal(lobby.game.setup.autoRoles, true);
  phones[0].send({ t: 'deal' });
  const roles = [];
  for (const phone of phones) {
    const view = await phone.state((r) => playing(r), 'playing view');
    assert.equal(view.game.play.rules, 'viet');
    assert.equal(view.game.play.quickVote, true);
    roles.push(view.game.play.you.role);
  }
  // 5 players: 1 wolf, Seer, Bodyguard, 2 Villagers.
  assert.deepEqual(roles.sort(), ['bodyguard', 'seer', 'villager', 'villager', 'werewolf']);
  phones[0].send({ t: 'start' });
  const night = await phones[1].state((r) => playing(r)?.phase.kind === 'night', 'night 1');
  assert.equal(night.game.play.phase.call, 'bodyguard');
  for (const c of phones) c.close();
});

await check('M3: One Night deals players + 3 center cards and runs the night', async () => {
  const { code, phones } = await freshRoom(['A', 'B', 'C']);
  phones[0].send({
    ...SETUP,
    game: 'one-night',
    mode: 'auto',
    oneNightRoles: { werewolf: 2, seer: 1, robber: 1, troublemaker: 1, villager: 1 },
  });
  phones[0].send({ t: 'deal' });
  const views = [];
  for (const phone of phones) views.push(await phone.state((r) => playing(r), 'one night view'));
  assert.ok(views.every((v) => v.game.play.kind === 'one-night' && v.game.play.you.role));
  phones[0].send({ t: 'start' });
  const night = await phones[1].state((r) => playing(r)?.phase.kind === 'night', 'night');
  assert.equal(night.game.play.phase.call, 'werewolf');
  for (const c of phones) c.close();
  void code;
});

await check(
  'cloud voice endpoint answers (501 when no key is configured, else audio)',
  async () => {
    const info = await (await fetch(`${BASE}/api/server`)).json();
    const { code: ttsRoom } = await (await fetch(`${BASE}/api/rooms`, { method: 'POST' })).json();
    const res = await fetch(
      `${BASE}/api/tts?room=${ttsRoom}&lang=vi&text=${encodeURIComponent('Xin chào')}`,
    );
    if (info.tts) {
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'audio/mpeg');
    } else {
      assert.equal(res.status, 501);
    }
    const bad = await fetch(`${BASE}/api/tts?room=ZZZZ&lang=xx&text=a`);
    assert.ok(bad.status === 400 || bad.status === 501);
  },
);

console.log('\nAll smoke checks passed.');
