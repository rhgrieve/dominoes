import { schema, table, t, SenderError } from 'spacetimedb/server';
import { ScheduleAt, Identity } from 'spacetimedb';
import type { GameConfig, GameVariant, GameMode, AIDifficulty } from '@domino/engine';
import { createGame, getValidMoves, playMove, isGameOver } from '@domino/engine';
import { generateRoomCode, serializeState, deserializeState, deserializeMove } from './util';
import { getServerAIMove } from './ai/index';
import {
  room, room_player, game_state, game_event,
} from './tables';

// --- Scheduled Reducer Forward References ---
// These let variables are assigned after the reducers are defined below.
// The `scheduled` closures are called lazily by resolveSchedules() after the
// full module has evaluated, so TDZ is not a concern at runtime. TypeScript
// requires `let` (not `const`) to allow reference before textual assignment.
// eslint-disable-next-line prefer-const
let _aiTurnReducerRef: any;
// eslint-disable-next-line prefer-const
let _turnTimeoutReducerRef: any;
// eslint-disable-next-line prefer-const
let _cleanupReducerRef: any;

// --- Scheduled Tables ---
// Defined here (not in tables.ts) so the `scheduled` option can reference
// the actual ReducerExport objects. The closures capture the `let` bindings
// above which are assigned once the reducers are defined.

const ai_turn_schedule = table(
  {
    name: 'ai_turn_schedule',
    scheduled: () => _aiTurnReducerRef,
  },
  {
    id: t.u64().primaryKey().autoInc(),
    room_code: t.string(),
    scheduled_at: t.scheduleAt(),
  }
);

const turn_timeout_schedule = table(
  {
    name: 'turn_timeout_schedule',
    scheduled: () => _turnTimeoutReducerRef,
  },
  {
    id: t.u64().primaryKey().autoInc(),
    room_code: t.string(),
    expected_seat: t.u8(),
    scheduled_at: t.scheduleAt(),
  }
);

const cleanup_schedule = table(
  {
    name: 'cleanup_schedule',
    scheduled: () => _cleanupReducerRef,
  },
  {
    id: t.u64().primaryKey().autoInc(),
    scheduled_at: t.scheduleAt(),
  }
);

// --- Schema ---
const spacetimedb = schema({
  room,
  room_player,
  game_state,
  game_event,
  ai_turn_schedule,
  turn_timeout_schedule,
  cleanup_schedule,
});

export default spacetimedb;

// --- Row type aliases for convenience ---
type RoomPlayerRow = {
  id: bigint;
  room_code: string;
  seat: number;
  identity: Identity | undefined;
  name: string;
  is_ai: boolean;
  ai_difficulty: string | undefined;
  connected: boolean;
  score: number;
};

type GameEventRow = {
  id: bigint;
  room_code: string;
  seq: bigint;
  event_type: string;
  seat: number;
  data_json: string;
};

// --- Helper: get players for a room ---
function getRoomPlayers(ctx: any, code: string): RoomPlayerRow[] {
  return Array.from(ctx.db.room_player.room_code.filter(code)) as RoomPlayerRow[];
}

function getNextSeat(ctx: any, code: string): number {
  const players = getRoomPlayers(ctx, code);
  const taken = new Set(players.map((p) => p.seat));
  for (let i = 0; i < 4; i++) {
    if (!taken.has(i)) return i;
  }
  throw new SenderError('Room is full');
}

function requireHost(ctx: any, code: string) {
  const rm = ctx.db.room.code.find(code);
  if (!rm) throw new SenderError('Room not found');
  if (rm.host_identity.toHexString() !== ctx.sender.toHexString()) {
    throw new SenderError('Only the host can do this');
  }
  return rm;
}

function getNextEventSeq(ctx: any, code: string): bigint {
  const events = Array.from(ctx.db.game_event.room_code.filter(code)) as GameEventRow[];
  if (events.length === 0) return 1n;
  return BigInt(Math.max(...events.map((e) => Number(e.seq)))) + 1n;
}

// --- Lobby Reducers ---

export const create_room = spacetimedb.reducer(
  {
    variant: t.string(),
    mode: t.string(),
    target_score: t.u32(),
    turn_timer: t.u32(),
    max_players: t.u8(),
    host_name: t.string(),
  },
  (ctx, args) => {
    let code: string;
    do {
      code = generateRoomCode(ctx);
    } while (ctx.db.room.code.find(code));

    ctx.db.room.insert({
      code,
      host_identity: ctx.sender,
      variant: args.variant,
      mode: args.mode,
      target_score: args.target_score,
      turn_timer: args.turn_timer,
      status: 'waiting',
      max_players: args.max_players,
      created_at: ctx.timestamp,
    });

    ctx.db.room_player.insert({
      id: 0n,
      room_code: code,
      seat: 0,
      identity: ctx.sender,
      name: args.host_name,
      is_ai: false,
      ai_difficulty: undefined,
      connected: true,
      score: 0,
    });
  }
);

export const join_room = spacetimedb.reducer(
  { code: t.string(), name: t.string() },
  (ctx, { code, name }) => {
    const rm = ctx.db.room.code.find(code);
    if (!rm) throw new SenderError('Room not found');
    if (rm.status !== 'waiting') throw new SenderError('Game already started');

    const players = getRoomPlayers(ctx, code);
    if (players.length >= rm.max_players) throw new SenderError('Room is full');

    // Check not already in room
    const existing = players.find((p) =>
      p.identity && p.identity.toHexString() === ctx.sender.toHexString()
    );
    if (existing) throw new SenderError('Already in this room');

    const seat = getNextSeat(ctx, code);

    ctx.db.room_player.insert({
      id: 0n,
      room_code: code,
      seat,
      identity: ctx.sender,
      name,
      is_ai: false,
      ai_difficulty: undefined,
      connected: true,
      score: 0,
    });
  }
);

export const leave_room = spacetimedb.reducer(
  { code: t.string() },
  (ctx, { code }) => {
    const rm = ctx.db.room.code.find(code);
    if (!rm) throw new SenderError('Room not found');

    const players = getRoomPlayers(ctx, code);
    const me = players.find((p) =>
      p.identity && p.identity.toHexString() === ctx.sender.toHexString()
    );
    if (!me) throw new SenderError('Not in this room');

    ctx.db.room_player.id.delete(me.id);

    // If host left, transfer or close
    if (rm.host_identity.toHexString() === ctx.sender.toHexString()) {
      const remaining = players.filter((p) => p.id !== me.id && !p.is_ai);
      if (remaining.length > 0) {
        ctx.db.room.code.update({ ...rm, host_identity: remaining[0].identity! });
      } else {
        // No humans left, clean up
        for (const p of players) {
          if (p.id !== me.id) ctx.db.room_player.id.delete(p.id);
        }
        ctx.db.room.code.delete(code);
      }
    }
  }
);

export const add_ai = spacetimedb.reducer(
  { code: t.string(), name: t.string(), difficulty: t.string() },
  (ctx, { code, name, difficulty }) => {
    requireHost(ctx, code);
    const players = getRoomPlayers(ctx, code);
    const rm = ctx.db.room.code.find(code)!;
    if (players.length >= rm.max_players) throw new SenderError('Room is full');

    const seat = getNextSeat(ctx, code);

    ctx.db.room_player.insert({
      id: 0n,
      room_code: code,
      seat,
      identity: undefined,
      name,
      is_ai: true,
      ai_difficulty: difficulty,
      connected: true,
      score: 0,
    });
  }
);

export const remove_player = spacetimedb.reducer(
  { code: t.string(), seat: t.u8() },
  (ctx, { code, seat }) => {
    requireHost(ctx, code);
    const players = getRoomPlayers(ctx, code);
    const target = players.find((p) => p.seat === seat);
    if (!target) throw new SenderError('No player at that seat');
    // Can't remove yourself via this reducer
    if (target.identity && target.identity.toHexString() === ctx.sender.toHexString()) {
      throw new SenderError('Use leave_room to leave');
    }
    ctx.db.room_player.id.delete(target.id);
  }
);

export const start_game = spacetimedb.reducer(
  { code: t.string() },
  (ctx, { code }) => {
    const rm = requireHost(ctx, code);
    if (rm.status !== 'waiting') throw new SenderError('Game already started');

    let players = getRoomPlayers(ctx, code);

    // Fill empty seats with easy AI
    while (players.length < rm.max_players) {
      const seat = getNextSeat(ctx, code);
      ctx.db.room_player.insert({
        id: 0n,
        room_code: code,
        seat,
        identity: undefined,
        name: `Bot ${seat + 1}`,
        is_ai: true,
        ai_difficulty: 'easy',
        connected: true,
        score: 0,
      });
      players = getRoomPlayers(ctx, code);
    }

    // Sort by seat for consistent ordering
    players.sort((a, b) => a.seat - b.seat);

    // Build game config from room settings
    const config: GameConfig = {
      variant: rm.variant as GameVariant,
      mode: rm.mode as GameMode,
      targetScore: rm.target_score,
      players: players.map((p) => ({
        name: p.name,
        type: p.is_ai ? 'ai' as const : 'human' as const,
        difficulty: p.is_ai ? (p.ai_difficulty as AIDifficulty) : null,
      })),
    };

    const gameState = createGame(config, ctx.random);

    ctx.db.game_state.insert({
      room_code: code,
      state_json: serializeState(gameState),
      current_player_seat: gameState.currentPlayerIndex,
      turn_deadline: rm.turn_timer > 0
        ? BigInt(Number(ctx.timestamp.toMillis()) + rm.turn_timer * 1000)
        : 0n,
    });

    ctx.db.room.code.update({ ...rm, status: 'playing' });

    // If first player is AI, schedule AI turn
    const firstPlayer = players[gameState.currentPlayerIndex];
    if (firstPlayer.is_ai) {
      ctx.db.ai_turn_schedule.insert({
        id: 0n,
        room_code: code,
        scheduled_at: ScheduleAt.interval(500_000n), // 500ms
      });
    }

    // Schedule turn timeout if timer enabled
    if (rm.turn_timer > 0) {
      ctx.db.turn_timeout_schedule.insert({
        id: 0n,
        room_code: code,
        expected_seat: gameState.currentPlayerIndex,
        scheduled_at: ScheduleAt.interval(BigInt(rm.turn_timer) * 1_000_000n),
      });
    }
  }
);

// --- Gameplay Reducers ---

export const make_move = spacetimedb.reducer(
  { code: t.string(), move_json: t.string() },
  (ctx, { code, move_json }) => {
    const gs = ctx.db.game_state.room_code.find(code);
    if (!gs) throw new SenderError('No active game');

    const state = deserializeState(gs.state_json);
    const currentSeat = state.currentPlayerIndex;

    // Verify it's the caller's turn
    const players = getRoomPlayers(ctx, code);
    players.sort((a, b) => a.seat - b.seat);
    const currentPlayer = players[currentSeat];
    if (!currentPlayer || currentPlayer.is_ai) {
      throw new SenderError('Not your turn');
    }
    if (!currentPlayer.identity || currentPlayer.identity.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not your turn');
    }

    const move = deserializeMove(move_json);

    // Validate the move
    const validMoves = getValidMoves(state, currentSeat);
    const isValid = validMoves.some((vm) => {
      if (vm.type !== move.type) return false;
      if (vm.type === 'play' && move.type === 'play') {
        return vm.domino.id === move.domino.id && vm.end === move.end;
      }
      return true; // pass or draw
    });
    if (!isValid) throw new SenderError('Invalid move');

    // Apply the move
    const newState = playMove(state, move);

    // Insert game event
    const seq = getNextEventSeq(ctx, code);
    ctx.db.game_event.insert({
      id: 0n,
      room_code: code,
      seq,
      event_type: move.type,
      seat: currentSeat,
      data_json: move_json,
    });

    // Handle round end
    if (newState.phase === 'round-end' && newState.roundResult) {
      const result = newState.roundResult;
      if (result.winnerId !== null) {
        newState.players[result.winnerId].score += result.points;
        // Update room_player scores
        const winner = players[result.winnerId];
        ctx.db.room_player.id.update({ ...winner, score: winner.score + result.points });
      }

      ctx.db.game_event.insert({
        id: 0n,
        room_code: code,
        seq: seq + 1n,
        event_type: isGameOver(newState) ? 'game_over' : 'round_end',
        seat: currentSeat,
        data_json: JSON.stringify({
          winnerId: result.winnerId,
          points: result.points,
          blocked: result.blocked,
        }),
      });

      if (isGameOver(newState)) {
        const rm = ctx.db.room.code.find(code)!;
        ctx.db.room.code.update({ ...rm, status: 'finished' });
      }
    }

    // Update game state
    const rm = ctx.db.room.code.find(code)!;
    ctx.db.game_state.room_code.update({
      room_code: code,
      state_json: serializeState(newState),
      current_player_seat: newState.currentPlayerIndex,
      turn_deadline: newState.phase === 'playing' && rm.turn_timer > 0
        ? BigInt(Number(ctx.timestamp.toMillis()) + rm.turn_timer * 1000)
        : 0n,
    });

    // Schedule AI turn if next player is AI or disconnected
    if (newState.phase === 'playing') {
      const nextPlayer = players[newState.currentPlayerIndex];
      if (nextPlayer.is_ai || !nextPlayer.connected) {
        ctx.db.ai_turn_schedule.insert({
          id: 0n,
          room_code: code,
          scheduled_at: ScheduleAt.interval(800_000n), // 800ms
        });
      }

      // Schedule turn timeout
      if (rm.turn_timer > 0) {
        ctx.db.turn_timeout_schedule.insert({
          id: 0n,
          room_code: code,
          expected_seat: newState.currentPlayerIndex,
          scheduled_at: ScheduleAt.interval(BigInt(rm.turn_timer) * 1_000_000n),
        });
      }
    }
  }
);

export const request_draw = spacetimedb.reducer(
  { code: t.string() },
  (ctx, { code }) => {
    const gs = ctx.db.game_state.room_code.find(code);
    if (!gs) throw new SenderError('No active game');

    const state = deserializeState(gs.state_json);

    if (state.variant !== 'draw') throw new SenderError('Not a draw game');
    if (state.boneyard.length === 0) throw new SenderError('Boneyard is empty');

    // Verify caller's turn
    const players = getRoomPlayers(ctx, code);
    players.sort((a, b) => a.seat - b.seat);
    const current = players[state.currentPlayerIndex];
    if (!current.identity || current.identity.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not your turn');
    }

    const newState = playMove(state, { type: 'draw' });

    const seq = getNextEventSeq(ctx, code);
    ctx.db.game_event.insert({
      id: 0n,
      room_code: code,
      seq,
      event_type: 'draw',
      seat: state.currentPlayerIndex,
      data_json: '{}',
    });

    ctx.db.game_state.room_code.update({
      room_code: code,
      state_json: serializeState(newState),
      current_player_seat: newState.currentPlayerIndex,
      turn_deadline: gs.turn_deadline, // don't reset timer on draw
    });
  }
);

// --- Scheduled Reducers ---
// After defining each reducer, assign to its forward-reference variable so
// the `scheduled` closure on the table can resolve it.

export const ai_turn_reducer = spacetimedb.reducer(
  { arg: ai_turn_schedule.rowType },
  (ctx, { arg }) => {
    const gs = ctx.db.game_state.room_code.find(arg.room_code);
    if (!gs) return;

    const state = deserializeState(gs.state_json);
    if (state.phase !== 'playing') return;

    const players = getRoomPlayers(ctx, arg.room_code);
    players.sort((a, b) => a.seat - b.seat);
    const current = players[state.currentPlayerIndex];
    if (!current.is_ai && current.connected) return; // Human reconnected

    const difficulty = (current.ai_difficulty || 'easy') as AIDifficulty;
    const { move, stateAfterDraws } = getServerAIMove(state, state.currentPlayerIndex, difficulty, ctx.random);

    // Apply any draws as events
    const drawCount = stateAfterDraws.players[state.currentPlayerIndex].hand.length
      - state.players[state.currentPlayerIndex].hand.length;

    let currentSeq = getNextEventSeq(ctx, arg.room_code);
    for (let i = 0; i < drawCount; i++) {
      ctx.db.game_event.insert({
        id: 0n,
        room_code: arg.room_code,
        seq: currentSeq++,
        event_type: 'draw',
        seat: state.currentPlayerIndex,
        data_json: '{}',
      });
    }

    // Apply the final move (using statically imported playMove)
    const newState = playMove(stateAfterDraws, move);

    ctx.db.game_event.insert({
      id: 0n,
      room_code: arg.room_code,
      seq: currentSeq++,
      event_type: move.type,
      seat: state.currentPlayerIndex,
      data_json: JSON.stringify(move),
    });

    // Handle round end
    if (newState.phase === 'round-end' && newState.roundResult) {
      const result = newState.roundResult;
      if (result.winnerId !== null) {
        newState.players[result.winnerId].score += result.points;
        const winner = players[result.winnerId];
        ctx.db.room_player.id.update({ ...winner, score: winner.score + result.points });
      }

      ctx.db.game_event.insert({
        id: 0n,
        room_code: arg.room_code,
        seq: currentSeq++,
        event_type: isGameOver(newState) ? 'game_over' : 'round_end',
        seat: state.currentPlayerIndex,
        data_json: JSON.stringify({
          winnerId: result.winnerId,
          points: result.points,
          blocked: result.blocked,
        }),
      });

      if (isGameOver(newState)) {
        const rm = ctx.db.room.code.find(arg.room_code)!;
        ctx.db.room.code.update({ ...rm, status: 'finished' });
      }
    }

    const rm = ctx.db.room.code.find(arg.room_code)!;
    ctx.db.game_state.room_code.update({
      room_code: arg.room_code,
      state_json: serializeState(newState),
      current_player_seat: newState.currentPlayerIndex,
      turn_deadline: newState.phase === 'playing' && rm.turn_timer > 0
        ? BigInt(Number(ctx.timestamp.toMillis()) + rm.turn_timer * 1000)
        : 0n,
    });

    // Chain AI turns
    if (newState.phase === 'playing') {
      const nextPlayer = players[newState.currentPlayerIndex];
      if (nextPlayer.is_ai || !nextPlayer.connected) {
        ctx.db.ai_turn_schedule.insert({
          id: 0n,
          room_code: arg.room_code,
          scheduled_at: ScheduleAt.interval(800n),
        });
      }

      if (rm.turn_timer > 0) {
        ctx.db.turn_timeout_schedule.insert({
          id: 0n,
          room_code: arg.room_code,
          expected_seat: newState.currentPlayerIndex,
          scheduled_at: ScheduleAt.interval(BigInt(rm.turn_timer) * 1_000_000n),
        });
      }
    }
  }
);
_aiTurnReducerRef = ai_turn_reducer;

export const turn_timeout_reducer = spacetimedb.reducer(
  { arg: turn_timeout_schedule.rowType },
  (ctx, { arg }) => {
    const gs = ctx.db.game_state.room_code.find(arg.room_code);
    if (!gs) return;
    // Guard: only fire if seat still matches
    if (gs.current_player_seat !== arg.expected_seat) return;

    // Auto-play using hard AI
    const state = deserializeState(gs.state_json);
    if (state.phase !== 'playing') return;

    const { move, stateAfterDraws } = getServerAIMove(state, state.currentPlayerIndex, 'hard', ctx.random);
    const newState = playMove(stateAfterDraws, move);

    const seq = getNextEventSeq(ctx, arg.room_code);
    ctx.db.game_event.insert({
      id: 0n,
      room_code: arg.room_code,
      seq,
      event_type: move.type,
      seat: state.currentPlayerIndex,
      data_json: JSON.stringify(move),
    });

    const rm = ctx.db.room.code.find(arg.room_code)!;
    ctx.db.game_state.room_code.update({
      room_code: arg.room_code,
      state_json: serializeState(newState),
      current_player_seat: newState.currentPlayerIndex,
      turn_deadline: newState.phase === 'playing' && rm.turn_timer > 0
        ? BigInt(Number(ctx.timestamp.toMillis()) + rm.turn_timer * 1000)
        : 0n,
    });

    if (newState.phase === 'playing') {
      const players = getRoomPlayers(ctx, arg.room_code);
      players.sort((a, b) => a.seat - b.seat);
      const nextPlayer = players[newState.currentPlayerIndex];
      if (nextPlayer.is_ai || !nextPlayer.connected) {
        ctx.db.ai_turn_schedule.insert({
          id: 0n,
          room_code: arg.room_code,
          scheduled_at: ScheduleAt.interval(800n),
        });
      }
    }
  }
);
_turnTimeoutReducerRef = turn_timeout_reducer;

export const cleanup_reducer = spacetimedb.reducer(
  { arg: cleanup_schedule.rowType },
  (ctx, { arg }) => {
    // Clean up finished rooms older than 1 hour and stale waiting rooms
    const now = Number(ctx.timestamp.toMillis());
    const ONE_HOUR = 60 * 60 * 1000;
    const FIVE_MIN = 5 * 60 * 1000;

    function deleteRoom(roomCode: string) {
      const roomPlayers = getRoomPlayers(ctx, roomCode);
      for (const p of roomPlayers) {
        ctx.db.room_player.id.delete(p.id);
      }
      const roomEvents = Array.from(ctx.db.game_event.room_code.filter(roomCode)) as GameEventRow[];
      for (const e of roomEvents) {
        ctx.db.game_event.id.delete(e.id);
      }
      const gs = ctx.db.game_state.room_code.find(roomCode);
      if (gs) ctx.db.game_state.room_code.delete(roomCode);
      ctx.db.room.code.delete(roomCode);
    }

    for (const rm of ctx.db.room.iter()) {
      const age = now - Number(rm.created_at);

      // Finished rooms older than 1 hour
      if (rm.status === 'finished' && age > ONE_HOUR) {
        deleteRoom(rm.code);
        continue;
      }

      // Waiting rooms where host disconnected over 5 minutes ago
      if (rm.status === 'waiting' && age > FIVE_MIN) {
        const players = getRoomPlayers(ctx, rm.code);
        const host = players.find((p) =>
          p.identity && p.identity.toHexString() === rm.host_identity.toHexString()
        );
        if (!host || !host.connected) {
          deleteRoom(rm.code);
        }
      }
    }

    // Reschedule cleanup for next hour
    ctx.db.cleanup_schedule.insert({
      id: 0n,
      scheduled_at: ScheduleAt.interval(BigInt(ONE_HOUR) * 1000n), // ONE_HOUR is ms, interval is μs
    });
  }
);
_cleanupReducerRef = cleanup_reducer;

// --- Lifecycle ---

export const onConnect = spacetimedb.clientConnected((ctx) => {
  // Find any room_player rows for this identity and mark connected
  for (const rp of ctx.db.room_player.iter()) {
    if (rp.identity && rp.identity.toHexString() === ctx.sender.toHexString() && !rp.connected) {
      ctx.db.room_player.id.update({ ...rp, connected: true });

      // If it's their turn in an active game, they're back
      const gs = ctx.db.game_state.room_code.find(rp.room_code);
      if (gs) {
        const state = deserializeState(gs.state_json);
        if (state.phase === 'playing' && state.currentPlayerIndex === rp.seat) {
          // Player is back, they can play normally now
        }
      }
    }
  }
});

export const onDisconnect = spacetimedb.clientDisconnected((ctx) => {
  for (const rp of ctx.db.room_player.iter()) {
    if (rp.identity && rp.identity.toHexString() === ctx.sender.toHexString() && rp.connected) {
      ctx.db.room_player.id.update({ ...rp, connected: false });

      // If it's their turn, schedule AI to take over
      const gs = ctx.db.game_state.room_code.find(rp.room_code);
      if (gs) {
        const state = deserializeState(gs.state_json);
        if (state.phase === 'playing' && state.currentPlayerIndex === rp.seat) {
          ctx.db.ai_turn_schedule.insert({
            id: 0n,
            room_code: rp.room_code,
            scheduled_at: ScheduleAt.interval(5_000_000n), // 5s grace
          });
        }
      }
    }
  }
});

// --- Init: schedule first cleanup ---
export const init = spacetimedb.init((ctx) => {
  ctx.db.cleanup_schedule.insert({
    id: 0n,
    scheduled_at: ScheduleAt.interval(BigInt(60 * 60 * 1_000_000)), // 1 hour
  });
});
