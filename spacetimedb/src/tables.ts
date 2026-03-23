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
      accessor: 'room_code',
      algorithm: 'btree',
      columns: ['room_code'] as const,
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
      accessor: 'room_code',
      algorithm: 'btree',
      columns: ['room_code'] as const,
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
