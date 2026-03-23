import { writable, derived } from 'svelte/store';
import type { GameState, Move } from '@domino/engine';
import { getConnection, playerIdentity } from '$lib/multiplayer/connection';
import { playPlaceSound } from '$lib/sounds';
import { tables } from '$lib/multiplayer/bindings';
import type { DbConnection } from '$lib/multiplayer/bindings';

// --- Room State ---
export const currentRoomCode = writable<string | null>(null);

interface RoomInfo {
  code: string;
  hostIdentity: string;
  variant: string;
  mode: string;
  targetScore: number;
  turnTimer: number;
  status: string;
  maxPlayers: number;
}

interface RoomPlayer {
  id: bigint;
  seat: number;
  identity: string | null;
  name: string;
  isAI: boolean;
  aiDifficulty: string | null;
  connected: boolean;
  score: number;
}

export const roomInfo = writable<RoomInfo | null>(null);
export const roomPlayers = writable<RoomPlayer[]>([]);
export const gameState = writable<GameState | null>(null);
export const turnDeadline = writable<number>(0);
export const isHost = derived(
  [roomInfo, playerIdentity],
  ([$room, $identity]) => $room !== null && $identity !== null && $room.hostIdentity === $identity
);

// Track last event seq to detect new events
let lastEventSeq = 0n;
export const lastEvent = writable<{ type: string; seat: number; data: any } | null>(null);

// --- Subscription Setup ---

export function subscribeToRoom(conn: DbConnection, code: string) {
  currentRoomCode.set(code);
  lastEventSeq = 0n;

  // Subscribe to room tables; onApplied fires once initial data is available
  conn
    .subscriptionBuilder()
    .onApplied(() => {
      syncRoomState(conn, code);
    })
    .subscribe([
      tables.room,
      tables.room_player,
      tables.game_state,
      tables.game_event,
    ]);

  // Table change callbacks
  conn.db.room.onUpdate((_ctx, _old, _new) => {
    syncRoomState(conn, code);
  });

  conn.db.room_player.onInsert((_ctx, _row) => {
    syncRoomState(conn, code);
  });
  conn.db.room_player.onUpdate((_ctx, _old, _new) => {
    syncRoomState(conn, code);
  });
  conn.db.room_player.onDelete((_ctx, _row) => {
    syncRoomState(conn, code);
  });

  conn.db.game_state.onInsert((_ctx, row) => {
    if (row.roomCode === code) syncGameState(row);
  });
  conn.db.game_state.onUpdate((_ctx, _old, row) => {
    if (row.roomCode === code) syncGameState(row);
  });

  conn.db.game_event.onInsert((_ctx, row) => {
    if (row.roomCode === code && row.seq > lastEventSeq) {
      lastEventSeq = row.seq;
      handleGameEvent(row);
    }
  });
}

function syncRoomState(conn: DbConnection, code: string) {
  // Find room by code index
  const rm = conn.db.room.code.find(code);
  if (rm) {
    roomInfo.set({
      code: rm.code,
      hostIdentity: rm.hostIdentity.toHexString(),
      variant: rm.variant,
      mode: rm.mode,
      targetScore: rm.targetScore,
      turnTimer: rm.turnTimer,
      status: rm.status,
      maxPlayers: rm.maxPlayers,
    });
  }

  // Collect players for this room
  const players: RoomPlayer[] = [];
  for (const rp of conn.db.room_player.iter()) {
    if (rp.roomCode === code) {
      players.push({
        id: rp.id,
        seat: rp.seat,
        identity: rp.identity ? rp.identity.toHexString() : null,
        name: rp.name,
        isAI: rp.isAi,
        aiDifficulty: rp.aiDifficulty ?? null,
        connected: rp.connected,
        score: rp.score,
      });
    }
  }
  players.sort((a, b) => a.seat - b.seat);
  roomPlayers.set(players);
}

function syncGameState(row: { stateJson: string; turnDeadline: bigint }) {
  try {
    // Deserialize the engine GameState from JSON, reviving serialized Maps
    const state = JSON.parse(row.stateJson, (key: string, value: any) => {
      if (value && value.__type === 'Map') {
        return new Map(value.entries);
      }
      return value;
    }) as GameState;
    gameState.set(state);
    turnDeadline.set(Number(row.turnDeadline));
  } catch (e) {
    console.warn('[multiplayer] Failed to deserialize game state:', e);
  }
}

function handleGameEvent(row: { eventType: string; seat: number; dataJson: string }) {
  const data = row.dataJson ? JSON.parse(row.dataJson) : {};

  if (row.eventType === 'play') {
    playPlaceSound();
  }

  lastEvent.set({
    type: row.eventType,
    seat: row.seat,
    data,
  });
}

// --- Actions (call reducers) ---

export function createRoom(
  variant: string,
  mode: string,
  targetScore: number,
  turnTimer: number,
  maxPlayers: number,
  hostName: string
) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  conn.reducers.createRoom({ variant, mode, targetScore, turnTimer, maxPlayers, hostName });
}

export function joinRoom(code: string, name: string) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  conn.reducers.joinRoom({ code, name });
}

export function leaveRoom(code: string) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  conn.reducers.leaveRoom({ code });
  currentRoomCode.set(null);
  roomInfo.set(null);
  roomPlayers.set([]);
  gameState.set(null);
}

export function addAI(code: string, name: string, difficulty: string) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  conn.reducers.addAi({ code, name, difficulty });
}

export function removePlayer(code: string, seat: number) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  conn.reducers.removePlayer({ code, seat });
}

export function startGame(code: string) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  conn.reducers.startGame({ code });
}

export function makeMove(code: string, move: Move) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  const moveJson = JSON.stringify(move);
  conn.reducers.makeMove({ code, moveJson });
}

export function requestDraw(code: string) {
  const conn = getConnection();
  if (!conn) throw new Error('Not connected');
  conn.reducers.requestDraw({ code });
}

export function cleanup() {
  currentRoomCode.set(null);
  roomInfo.set(null);
  roomPlayers.set([]);
  gameState.set(null);
  turnDeadline.set(0);
  lastEvent.set(null);
  lastEventSeq = 0n;
}
