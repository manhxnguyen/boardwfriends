import { MAX_PLAYERS, type ErrorCode, type LobbyView } from '@bwf/protocol';

/**
 * Lobby: who is in the room and who is host.
 *
 * Pure module: no I/O, no clock, no randomness. Time and id generation are injected through
 * `EngineContext` so every transition is deterministic and testable.
 */

/**
 * A disconnected host keeps the role this long before it moves to someone else. The move is
 * temporary: the room's owner gets the role back as soon as they reconnect (decided 2026-11-29).
 */
export const HOST_GRACE_MS = 30_000;
/** A room with no activity for this long is deleted. */
export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;

export interface Player {
  id: string;
  /** Secret used to reclaim this seat. Must never leave the server. */
  token: string;
  name: string;
  joinedAt: number;
  connected: boolean;
}

export interface LobbyState {
  code: string;
  createdAt: number;
  lastActivityAt: number;
  hostId: string | null;
  /**
   * The room's real host (first to join, or whoever took over when they left for good). While
   * they are away someone else stands in; they get the role back when they reconnect.
   * Saved rooms: missing = the current host.
   */
  ownerId?: string | null;
  /** When the current host lost its connection; null while the host is connected. */
  hostLostAt: number | null;
  /** Ordered by join time (oldest first). */
  players: Player[];
}

export interface EngineContext {
  now: number;
  newId: () => string;
}

export type LobbyAction =
  | { type: 'join'; token: string; name: string }
  | { type: 'connected'; playerId: string }
  | { type: 'disconnected'; playerId: string }
  | { type: 'rename'; playerId: string; name: string }
  | { type: 'leave'; playerId: string }
  | { type: 'kick'; by: string; target: string }
  | { type: 'reorder'; by: string; order: string[] }
  | { type: 'tick' };

export type LobbyEvent =
  | { type: 'joined'; playerId: string; rejoined: boolean }
  | { type: 'left'; playerId: string }
  | { type: 'kicked'; playerId: string }
  | { type: 'host_changed'; hostId: string | null };

export type LobbyResult =
  { ok: true; state: LobbyState; events: LobbyEvent[] } | { ok: false; error: ErrorCode };

export function createLobby(code: string, now: number): LobbyState {
  return {
    code,
    createdAt: now,
    lastActivityAt: now,
    hostId: null,
    ownerId: null,
    hostLostAt: null,
    players: [],
  };
}

export function applyLobby(
  state: LobbyState,
  action: LobbyAction,
  ctx: EngineContext,
): LobbyResult {
  switch (action.type) {
    case 'join':
      return join(state, action.token, action.name, ctx);
    case 'connected':
    case 'disconnected':
      return setConnected(state, action.playerId, action.type === 'connected', ctx);
    case 'rename':
      return rename(state, action.playerId, action.name, ctx);
    case 'leave':
      return remove(state, action.playerId, 'left', ctx);
    case 'kick':
      return kick(state, action.by, action.target, ctx);
    case 'reorder':
      return reorder(state, action.by, action.order, ctx);
    case 'tick':
      return tick(state, ctx);
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

/** Public projection. Lobby info is the same for every player; tokens are stripped. */
export function lobbyView(state: LobbyState, displays = 0): LobbyView {
  return {
    code: state.code,
    displays,
    hostId: state.hostId,
    ownerId: ownerOf(state),
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      isHost: p.id === state.hostId,
    })),
  };
}

/** Earliest moment the room needs to be woken up to run `tick` or expire. */
export function nextWakeAt(state: LobbyState): number {
  const expiry = state.lastActivityAt + ROOM_TTL_MS;
  return state.hostLostAt === null ? expiry : Math.min(expiry, state.hostLostAt + HOST_GRACE_MS);
}

export function isExpired(state: LobbyState, now: number): boolean {
  return now >= state.lastActivityAt + ROOM_TTL_MS;
}

export function findByToken(state: LobbyState, token: string): Player | undefined {
  return state.players.find((p) => p.token === token);
}

// ---------------------------------------------------------------------------

function join(state: LobbyState, token: string, name: string, ctx: EngineContext): LobbyResult {
  const existing = findByToken(state, token);
  if (existing) {
    const players = state.players.map((p) =>
      p.id === existing.id ? { ...p, name, connected: true } : p,
    );
    const back = withHostReconnected({ ...state, players, lastActivityAt: ctx.now }, existing.id);
    return {
      ok: true,
      state: back.state,
      events: [{ type: 'joined', playerId: existing.id, rejoined: true }, ...back.events],
    };
  }

  if (state.players.length >= MAX_PLAYERS) return { ok: false, error: 'room_full' };

  const player: Player = { id: ctx.newId(), token, name, joinedAt: ctx.now, connected: true };
  const events: LobbyEvent[] = [{ type: 'joined', playerId: player.id, rejoined: false }];
  let next: LobbyState = { ...state, players: [...state.players, player], lastActivityAt: ctx.now };
  if (next.hostId === null) {
    next = { ...next, hostId: player.id, ownerId: player.id, hostLostAt: null };
    events.push({ type: 'host_changed', hostId: player.id });
  }
  return { ok: true, state: next, events };
}

function setConnected(
  state: LobbyState,
  playerId: string,
  connected: boolean,
  ctx: EngineContext,
): LobbyResult {
  if (!state.players.some((p) => p.id === playerId)) return { ok: false, error: 'unknown_player' };
  const players = state.players.map((p) => (p.id === playerId ? { ...p, connected } : p));
  let next: LobbyState = { ...state, players, lastActivityAt: ctx.now };
  if (connected) return { ok: true, ...withHostReconnected(next, playerId) };
  if (playerId === state.hostId) next = { ...next, hostLostAt: state.hostLostAt ?? ctx.now };
  return { ok: true, state: next, events: [] };
}

function rename(
  state: LobbyState,
  playerId: string,
  name: string,
  ctx: EngineContext,
): LobbyResult {
  if (!state.players.some((p) => p.id === playerId)) return { ok: false, error: 'unknown_player' };
  const players = state.players.map((p) => (p.id === playerId ? { ...p, name } : p));
  return { ok: true, state: { ...state, players, lastActivityAt: ctx.now }, events: [] };
}

function kick(state: LobbyState, by: string, target: string, ctx: EngineContext): LobbyResult {
  if (by !== state.hostId) return { ok: false, error: 'not_host' };
  if (by === target) return { ok: false, error: 'cannot_kick_self' };
  // A stand-in host cannot remove the owner they are standing in for.
  if (target === ownerOf(state)) return { ok: false, error: 'not_allowed' };
  return remove(state, target, 'kicked', ctx);
}

function remove(
  state: LobbyState,
  playerId: string,
  reason: 'left' | 'kicked',
  ctx: EngineContext,
): LobbyResult {
  if (!state.players.some((p) => p.id === playerId)) return { ok: false, error: 'unknown_player' };
  const players = state.players.filter((p) => p.id !== playerId);
  let next: LobbyState = { ...state, players, lastActivityAt: ctx.now };
  const events: LobbyEvent[] = [{ type: reason, playerId }];
  const owner = ownerOf(state);
  if (playerId === state.hostId) {
    // The owner takes over again if they are here; otherwise the next player.
    const ownerHere = players.find((p) => p.id === owner && p.connected);
    const successor = ownerHere ?? pickSuccessor(players);
    next = { ...next, hostId: successor?.id ?? null, hostLostAt: null };
    events.push({ type: 'host_changed', hostId: next.hostId });
  }
  // The owner left for good: whoever hosts now owns the room.
  if (playerId === owner) next = { ...next, ownerId: next.hostId };
  else next = { ...next, ownerId: owner };
  return { ok: true, state: next, events };
}

/** Host sets the seating order; `order` must contain every player exactly once. */
function reorder(state: LobbyState, by: string, order: string[], ctx: EngineContext): LobbyResult {
  if (by !== state.hostId) return { ok: false, error: 'not_host' };
  const ids = state.players.map((p) => p.id);
  const valid =
    order.length === ids.length &&
    new Set(order).size === order.length &&
    order.every((id) => ids.includes(id));
  if (!valid) return { ok: false, error: 'invalid_action' };
  const players = order.map((id) => state.players.find((p) => p.id === id)!);
  return { ok: true, state: { ...state, players, lastActivityAt: ctx.now }, events: [] };
}

function tick(state: LobbyState, ctx: EngineContext): LobbyResult {
  if (state.hostLostAt === null || ctx.now < state.hostLostAt + HOST_GRACE_MS) {
    return { ok: true, state, events: [] };
  }
  const successor = pickSuccessor(state.players.filter((p) => p.id !== state.hostId));
  if (!successor?.connected) {
    // Nobody better available; keep the current host and wait for someone to come back.
    return { ok: true, state, events: [] };
  }
  return {
    ok: true,
    // The owner is remembered so they get the role back when they return.
    state: { ...state, ownerId: ownerOf(state), hostId: successor.id, hostLostAt: null },
    events: [{ type: 'host_changed', hostId: successor.id }],
  };
}

function ownerOf(state: LobbyState): string | null {
  return state.ownerId === undefined ? state.hostId : state.ownerId;
}

/** Oldest connected player, falling back to the oldest player overall. */
function pickSuccessor(players: readonly Player[]): Player | undefined {
  return players.find((p) => p.connected) ?? players[0];
}

/** The host is back, or the owner is back and takes the role over from the stand-in. */
function withHostReconnected(
  state: LobbyState,
  playerId: string,
): { state: LobbyState; events: LobbyEvent[] } {
  if (playerId === state.hostId) return { state: { ...state, hostLostAt: null }, events: [] };
  if (playerId === ownerOf(state)) {
    return {
      state: { ...state, hostId: playerId, hostLostAt: null },
      events: [{ type: 'host_changed', hostId: playerId }],
    };
  }
  return { state, events: [] };
}
