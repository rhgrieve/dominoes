# SpacetimeDB Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the SpacetimeDB server module with tables, reducers, and server-side AI for multiplayer dominoes.

**Architecture:** TypeScript SpacetimeDB module that imports `@domino/engine` for game logic. Tables store room/player/game state. Reducers handle lobby management, gameplay moves, and AI turns. Scheduled reducers handle turn timeouts and AI pacing.

**Tech Stack:** SpacetimeDB 2.0, TypeScript, @domino/engine (workspace package)

**Spec:** `docs/superpowers/specs/2026-03-23-multiplayer-design.md`

**Prerequisite:** Plan 1 (Monorepo + Engine Extraction) must be complete.

---

## File Structure

```
spacetimedb/
  src/
    index.ts              — Schema, all reducers (lobby, gameplay, scheduled, lifecycle)
    tables.ts             — Table definitions (room, room_player, game_state, game_event, schedules)
    ai/
      easy.ts             — Copied from apps/web/src/lib/ai/easy.ts
      medium.ts           — Copied from apps/web/src/lib/ai/medium.ts
      hard.ts             — Copied from apps/web/src/lib/ai/hard.ts
      index.ts            — AI dispatcher (server-side version, synchronous, no delays)
    util.ts               — Helpers (generate room code, serialize/deserialize state)
  package.json
  tsconfig.json
```

---

### Task 1: Scaffold SpacetimeDB Module Project

**Files:**
- Create: `spacetimedb/package.json`, `spacetimedb/tsconfig.json`

- [ ] **Step 1: Create module directory**

```bash
mkdir -p spacetimedb/src/ai
```

- [ ] **Step 2: Create package.json**

Create `spacetimedb/package.json`:
```json
{
  "name": "@domino/server",
  "version": "0.0.1",
  "type": "module",
  "private": true,
  "dependencies": {
    "@domino/engine": "workspace:*",
    "spacetimedb": "^2.0.0"
  },
  "devDependencies": {
    "typescript": "^5.9.3"
  },
  "scripts": {
    "build": "spacetime build",
    "publish:local": "spacetime publish --server local --module-path . domino-game",
    "publish:cloud": "spacetime publish --server maincloud --module-path . domino-game"
  }
}
```

- [ ] **Step 3: Create tsconfig.json**

Create `spacetimedb/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 4: Update workspace config**

Add `spacetimedb` to `pnpm-workspace.yaml`:
```yaml
packages:
  - 'packages/*'
  - 'apps/*'
  - 'spacetimedb'
```

- [ ] **Step 5: Install dependencies**

```bash
pnpm install
```

- [ ] **Step 6: Commit**

```bash
git add spacetimedb/ pnpm-workspace.yaml pnpm-lock.yaml
git commit -m "feat: scaffold SpacetimeDB module project"
```

---

### Task 2: Utility Helpers

**Files:**
- Create: `spacetimedb/src/util.ts`

- [ ] **Step 1: Create util.ts**

Create `spacetimedb/src/util.ts`:
```ts
import type { GameState, GameConfig, Move } from '@domino/engine';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 to avoid confusion
const CODE_LENGTH = 6;

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function serializeState(state: GameState): string {
  return JSON.stringify(state, (key, value) => {
    // Convert Maps to arrays for JSON serialization
    if (value instanceof Map) {
      return { __type: 'Map', entries: Array.from(value.entries()) };
    }
    return value;
  });
}

export function deserializeState(json: string): GameState {
  return JSON.parse(json, (key, value) => {
    if (value && value.__type === 'Map') {
      return new Map(value.entries);
    }
    return value;
  });
}

export function serializeMove(move: Move): string {
  return JSON.stringify(move);
}

export function deserializeMove(json: string): Move {
  return JSON.parse(json);
}
```

- [ ] **Step 2: Commit**

```bash
git add spacetimedb/src/util.ts
git commit -m "feat: add serialization helpers and room code generator"
```

---

### Task 3: Table Definitions

**Files:**
- Create: `spacetimedb/src/tables.ts`

- [ ] **Step 1: Create tables.ts**

Create `spacetimedb/src/tables.ts`:
```ts
import { table, t } from 'spacetimedb/server';
import { ScheduleAt } from 'spacetimedb';

// --- Room ---
export const room = table(
  { name: 'room', public: true },
  {
    code: t.string().primaryKey(),
    host_identity: t.identity(),
    variant: t.string(),        // 'block' | 'draw'
    mode: t.string(),           // 'single' | 'multi'
    target_score: t.u32(),
    turn_timer: t.u32(),        // seconds, 0 = disabled
    status: t.string(),         // 'waiting' | 'playing' | 'finished'
    max_players: t.u8(),
    created_at: t.timestamp(),
  }
);

// --- Room Player ---
export const room_player = table(
  {
    name: 'room_player',
    public: true,
    indexes: [{
      name: 'idx_room_code',
      algorithm: 'btree',
      columns: ['room_code'],
    }],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    room_code: t.string(),
    seat: t.u8(),
    identity: t.option(t.identity()),
    name: t.string(),
    is_ai: t.bool(),
    ai_difficulty: t.option(t.string()),
    connected: t.bool(),
    score: t.u32(),
  }
);

// --- Game State ---
export const game_state = table(
  { name: 'game_state', public: true },
  {
    room_code: t.string().primaryKey(),
    state_json: t.string(),
    current_player_seat: t.u8(),
    turn_deadline: t.u64(),     // unix ms, 0 = no timer
  }
);

// --- Game Event ---
export const game_event = table(
  {
    name: 'game_event',
    public: true,
    indexes: [{
      name: 'idx_event_room',
      algorithm: 'btree',
      columns: ['room_code'],
    }],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    room_code: t.string(),
    seq: t.u64(),
    event_type: t.string(),     // 'play' | 'draw' | 'pass' | 'round_end' | 'game_over'
    seat: t.u8(),
    data_json: t.string(),
  }
);

// --- Scheduled: AI Turn ---
export const ai_turn_schedule = table(
  { name: 'ai_turn_schedule', scheduled: (): any => null }, // wired in index.ts
  {
    id: t.u64().primaryKey().autoInc(),
    room_code: t.string(),
    scheduled_at: t.scheduleAt(),
  }
);

// --- Scheduled: Turn Timeout ---
export const turn_timeout_schedule = table(
  { name: 'turn_timeout_schedule', scheduled: (): any => null }, // wired in index.ts
  {
    id: t.u64().primaryKey().autoInc(),
    room_code: t.string(),
    expected_seat: t.u8(),
    scheduled_at: t.scheduleAt(),
  }
);

// --- Scheduled: Room Cleanup ---
export const cleanup_schedule = table(
  { name: 'cleanup_schedule', scheduled: (): any => null }, // wired in index.ts
  {
    id: t.u64().primaryKey().autoInc(),
    scheduled_at: t.scheduleAt(),
  }
);
```

- [ ] **Step 2: Commit**

```bash
git add spacetimedb/src/tables.ts
git commit -m "feat: define SpacetimeDB tables for rooms, players, game state, events"
```

---

### Task 4: Server-Side AI

**Files:**
- Create: `spacetimedb/src/ai/easy.ts`, `spacetimedb/src/ai/medium.ts`, `spacetimedb/src/ai/hard.ts`, `spacetimedb/src/ai/index.ts`

- [ ] **Step 1: Copy AI strategies from web app**

```bash
cp apps/web/src/lib/ai/easy.ts spacetimedb/src/ai/
cp apps/web/src/lib/ai/medium.ts spacetimedb/src/ai/
cp apps/web/src/lib/ai/hard.ts spacetimedb/src/ai/
```

- [ ] **Step 2: Update imports in copied AI files**

All three files import from `@domino/engine` — these imports are already correct since the engine is a workspace dependency. No changes needed.

Verify each file imports from `@domino/engine` (not `$lib/engine`).

- [ ] **Step 3: Create server-side AI dispatcher**

Create `spacetimedb/src/ai/index.ts` (no delays, synchronous — server-side):
```ts
import type { AIDifficulty, GameState, Move } from '@domino/engine';
import { getPlayMoves, playMove } from '@domino/engine';
import { easyStrategy } from './easy';
import { mediumStrategy } from './medium';
import { hardStrategy } from './hard';

const strategies: Record<AIDifficulty, (state: GameState, playerIndex: number) => Move> = {
  easy: easyStrategy,
  medium: mediumStrategy,
  hard: hardStrategy,
};

/**
 * Get the AI's move. In draw mode, draws tiles first until playable.
 * Returns the final move and the state after any draws.
 */
export function getServerAIMove(
  state: GameState,
  playerIndex: number,
  difficulty: AIDifficulty
): { move: Move; stateAfterDraws: GameState } {
  let currentState = state;

  // In draw mode, draw until we can play or boneyard is empty
  if (state.variant === 'draw') {
    while (true) {
      const plays = getPlayMoves(currentState, playerIndex);
      if (plays.length > 0 || currentState.boneyard.length === 0) break;
      currentState = playMove(currentState, { type: 'draw' });
    }
  }

  const move = strategies[difficulty](currentState, playerIndex);
  return { move, stateAfterDraws: currentState };
}
```

- [ ] **Step 4: Commit**

```bash
git add spacetimedb/src/ai/
git commit -m "feat: add server-side AI dispatcher and strategies"
```

---

### Task 5: Schema + Lobby Reducers

**Files:**
- Create: `spacetimedb/src/lobby.ts`, `spacetimedb/src/index.ts`

- [ ] **Step 1: Create lobby.ts**

Create `spacetimedb/src/lobby.ts`:
```ts
import { SenderError } from 'spacetimedb/server';
import type { GameConfig } from '@domino/engine';
import { createGame } from '@domino/engine';
import { generateRoomCode, serializeState } from './util';

// The schema is passed in from index.ts to avoid circular deps
export function registerLobbyReducers(spacetimedb: any) {

  const create_room = spacetimedb.reducer(
    'create_room',
    {
      variant: 't.string()',
      mode: 't.string()',
      target_score: 't.u32()',
      turn_timer: 't.u32()',
      max_players: 't.u8()',
      host_name: 't.string()',
    },
    (ctx: any, args: any) => {
      // Generate unique room code
      let code: string;
      do {
        code = generateRoomCode();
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

  return { create_room };
}
```

**Note:** The SpacetimeDB TypeScript API uses the `schema()` function's returned object to define reducers. The exact reducer registration API may need adjustment based on the SDK version. The pattern from the cheat sheet is:

```ts
export const reducer_name = spacetimedb.reducer(
  { param: t.type() },
  (ctx, { param }) => { ... }
);
```

- [ ] **Step 2: Create index.ts with schema and initial reducers**

Create `spacetimedb/src/index.ts`:
```ts
import { schema, t } from 'spacetimedb/server';
import { ScheduleAt } from 'spacetimedb';
import { SenderError } from 'spacetimedb/server';
import type { GameConfig, GameVariant, GameMode, AIDifficulty } from '@domino/engine';
import { createGame, getValidMoves, playMove, isGameOver } from '@domino/engine';
import { generateRoomCode, serializeState, deserializeState, deserializeMove } from './util';
import { getServerAIMove } from './ai/index';
import {
  room, room_player, game_state, game_event,
  ai_turn_schedule, turn_timeout_schedule, cleanup_schedule
} from './tables';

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

// --- Helper: get players for a room ---
function getRoomPlayers(ctx: any, code: string) {
  return Array.from(ctx.db.room_player.room_code.filter(code));
}

function getNextSeat(ctx: any, code: string): number {
  const players = getRoomPlayers(ctx, code);
  const taken = new Set(players.map((p: any) => p.seat));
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
  const events = Array.from(ctx.db.game_event.room_code.filter(code));
  if (events.length === 0) return 1n;
  return BigInt(Math.max(...events.map((e: any) => Number(e.seq)))) + 1n;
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
      code = generateRoomCode();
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
    const existing = players.find((p: any) =>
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
    const me = players.find((p: any) =>
      p.identity && p.identity.toHexString() === ctx.sender.toHexString()
    );
    if (!me) throw new SenderError('Not in this room');

    ctx.db.room_player.id.delete(me.id);

    // If host left, transfer or close
    if (rm.host_identity.toHexString() === ctx.sender.toHexString()) {
      const remaining = players.filter((p: any) => p.id !== me.id && !p.is_ai);
      if (remaining.length > 0) {
        ctx.db.room.code.update({ ...rm, host_identity: remaining[0].identity });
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
    const target = players.find((p: any) => p.seat === seat);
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
    players.sort((a: any, b: any) => a.seat - b.seat);

    // Build game config from room settings
    const config: GameConfig = {
      variant: rm.variant as GameVariant,
      mode: rm.mode as GameMode,
      targetScore: rm.target_score,
      players: players.map((p: any) => ({
        name: p.name,
        type: p.is_ai ? 'ai' as const : 'human' as const,
        difficulty: p.is_ai ? (p.ai_difficulty as AIDifficulty) : null,
      })),
    };

    const gameState = createGame(config);

    ctx.db.game_state.insert({
      room_code: code,
      state_json: serializeState(gameState),
      current_player_seat: gameState.currentPlayerIndex,
      turn_deadline: rm.turn_timer > 0
        ? BigInt(Date.now() + rm.turn_timer * 1000)
        : 0n,
    });

    ctx.db.room.code.update({ ...rm, status: 'playing' });

    // If first player is AI, schedule AI turn
    const firstPlayer = players[gameState.currentPlayerIndex];
    if (firstPlayer.is_ai) {
      ctx.db.ai_turn_schedule.insert({
        id: 0n,
        room_code: code,
        scheduled_at: ScheduleAt.duration(500n), // 500ms delay
      });
    }

    // Schedule turn timeout if timer enabled
    if (rm.turn_timer > 0) {
      ctx.db.turn_timeout_schedule.insert({
        id: 0n,
        room_code: code,
        expected_seat: gameState.currentPlayerIndex,
        scheduled_at: ScheduleAt.duration(BigInt(rm.turn_timer) * 1000n),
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
    players.sort((a: any, b: any) => a.seat - b.seat);
    const currentPlayer = players[currentSeat];
    if (!currentPlayer || currentPlayer.is_ai) {
      throw new SenderError('Not your turn');
    }
    if (!currentPlayer.identity || currentPlayer.identity.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not your turn');
    }

    const move = deserializeMove(move_json);

    // Validate the move
    // These are imported at top of file from @domino/engine
    const validMoves = getValidMoves(state, currentSeat);
    const isValid = validMoves.some((vm: any) => {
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
        ? BigInt(Date.now() + rm.turn_timer * 1000)
        : 0n,
    });

    // Schedule AI turn if next player is AI or disconnected
    if (newState.phase === 'playing') {
      const nextPlayer = players[newState.currentPlayerIndex];
      if (nextPlayer.is_ai || !nextPlayer.connected) {
        ctx.db.ai_turn_schedule.insert({
          id: 0n,
          room_code: code,
          scheduled_at: ScheduleAt.duration(800n), // 800ms pacing
        });
      }

      // Schedule turn timeout
      if (rm.turn_timer > 0) {
        ctx.db.turn_timeout_schedule.insert({
          id: 0n,
          room_code: code,
          expected_seat: newState.currentPlayerIndex,
          scheduled_at: ScheduleAt.duration(BigInt(rm.turn_timer) * 1000n),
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
    players.sort((a: any, b: any) => a.seat - b.seat);
    const current = players[state.currentPlayerIndex];
    if (!current.identity || current.identity.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not your turn');
    }

    // playMove imported at top of file from @domino/engine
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

export const ai_turn_reducer = spacetimedb.reducer(
  { arg: ai_turn_schedule.rowType },
  (ctx, { arg }) => {
    const gs = ctx.db.game_state.room_code.find(arg.room_code);
    if (!gs) return;

    const state = deserializeState(gs.state_json);
    if (state.phase !== 'playing') return;

    const players = getRoomPlayers(ctx, arg.room_code);
    players.sort((a: any, b: any) => a.seat - b.seat);
    const current = players[state.currentPlayerIndex];
    if (!current.is_ai && current.connected) return; // Human reconnected

    const difficulty = (current.ai_difficulty || 'easy') as AIDifficulty;
    const { move, stateAfterDraws } = getServerAIMove(state, state.currentPlayerIndex, difficulty);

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

    // Apply the final move
    const { playMove, isGameOver } = await import('@domino/engine');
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
        ? BigInt(Date.now() + rm.turn_timer * 1000)
        : 0n,
    });

    // Chain AI turns
    if (newState.phase === 'playing') {
      const nextPlayer = players[newState.currentPlayerIndex];
      if (nextPlayer.is_ai || !nextPlayer.connected) {
        ctx.db.ai_turn_schedule.insert({
          id: 0n,
          room_code: arg.room_code,
          scheduled_at: ScheduleAt.duration(800n),
        });
      }

      if (rm.turn_timer > 0) {
        ctx.db.turn_timeout_schedule.insert({
          id: 0n,
          room_code: arg.room_code,
          expected_seat: newState.currentPlayerIndex,
          scheduled_at: ScheduleAt.duration(BigInt(rm.turn_timer) * 1000n),
        });
      }
    }
  }
);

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

    const { move, stateAfterDraws } = getServerAIMove(state, state.currentPlayerIndex, 'hard');
    // playMove imported at top of file from @domino/engine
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
        ? BigInt(Date.now() + rm.turn_timer * 1000)
        : 0n,
    });

    if (newState.phase === 'playing') {
      const players = getRoomPlayers(ctx, arg.room_code);
      players.sort((a: any, b: any) => a.seat - b.seat);
      const nextPlayer = players[newState.currentPlayerIndex];
      if (nextPlayer.is_ai || !nextPlayer.connected) {
        ctx.db.ai_turn_schedule.insert({
          id: 0n,
          room_code: arg.room_code,
          scheduled_at: ScheduleAt.duration(800n),
        });
      }
    }
  }
);

export const cleanup_reducer = spacetimedb.reducer(
  { arg: cleanup_schedule.rowType },
  (ctx, { arg }) => {
    // Clean up finished rooms older than 1 hour and stale waiting rooms
    const now = Date.now();
    const ONE_HOUR = 60 * 60 * 1000;
    const FIVE_MIN = 5 * 60 * 1000;

    function deleteRoom(code: string) {
      for (const p of Array.from(ctx.db.room_player.room_code.filter(code))) {
        ctx.db.room_player.id.delete(p.id);
      }
      for (const e of Array.from(ctx.db.game_event.room_code.filter(code))) {
        ctx.db.game_event.id.delete(e.id);
      }
      const gs = ctx.db.game_state.room_code.find(code);
      if (gs) ctx.db.game_state.room_code.delete(code);
      ctx.db.room.code.delete(code);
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
        const host = players.find((p: any) =>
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
      scheduled_at: ScheduleAt.duration(BigInt(ONE_HOUR)),
    });
  }
);

// --- Lifecycle ---

export const onConnect = spacetimedb.clientConnected((ctx) => {
  // Find any room_player rows for this identity and mark connected
  for (const rp of ctx.db.room_player.iter()) {
    if (rp.identity && rp.identity.toHexString() === ctx.sender.toHexString() && !rp.connected) {
      ctx.db.room_player.id.update({ ...rp, connected: true });

      // If it's their turn in an active game, they're back — no AI needed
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
            scheduled_at: ScheduleAt.duration(1000n), // 1s grace period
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
    scheduled_at: ScheduleAt.duration(BigInt(60 * 60 * 1000)), // 1 hour
  });
});
```

**Note:** This is a large file that combines all reducers. The SpacetimeDB TypeScript module pattern requires all reducers to be exported from a single module entry point that also exports the schema as default. We keep helpers and AI in separate files but all reducer registration happens here.

- [ ] **Step 2: Wire scheduled table callbacks**

Update `spacetimedb/src/tables.ts` — the scheduled tables need to reference the reducer functions. Since we can't import from index.ts (circular), use the pattern from the cheat sheet where the scheduled table references the reducer via a callback. This may require adjusting based on the exact SDK API.

- [ ] **Step 3: Build the module**

```bash
cd spacetimedb && pnpm run build
```

Fix any TypeScript or SpacetimeDB compilation errors.

- [ ] **Step 4: Commit**

```bash
git add spacetimedb/
git commit -m "feat: implement all SpacetimeDB reducers — lobby, gameplay, AI, lifecycle"
```

---

### Task 6: Local Testing

**Files:** None new — testing the module

- [ ] **Step 1: Start local SpacetimeDB server**

```bash
spacetime start
```

- [ ] **Step 2: Publish module locally**

```bash
cd spacetimedb && pnpm run publish:local
```

- [ ] **Step 3: Verify tables exist**

```bash
spacetime describe domino-game
```
Expected: Lists all tables (room, room_player, game_state, game_event, etc.)

- [ ] **Step 4: Test lobby flow via CLI**

```bash
# Create a room
spacetime call domino-game create_room '"block"' '"single"' 100 30 2 '"TestHost"'

# Check room was created
spacetime sql domino-game "SELECT * FROM room"

# Check player was created
spacetime sql domino-game "SELECT * FROM room_player"
```

- [ ] **Step 5: Check logs for errors**

```bash
spacetime logs domino-game
```

- [ ] **Step 6: Fix any issues and republish**

If errors found, fix and republish with:
```bash
spacetime publish --delete-data --server local --module-path . domino-game
```

- [ ] **Step 7: Commit any fixes**

```bash
git add -A
git commit -m "fix: resolve SpacetimeDB module issues from local testing"
```
