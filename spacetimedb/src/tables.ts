import { table, t } from 'spacetimedb/server';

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

// NOTE: Scheduled tables (ai_turn_schedule, turn_timeout_schedule, cleanup_schedule)
// are defined in index.ts after their associated reducers, so the `scheduled` option
// can reference the actual ReducerExport objects.
