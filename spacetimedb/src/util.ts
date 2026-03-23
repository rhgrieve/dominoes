import type { GameState, Move } from '@domino/engine';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 to avoid confusion
const CODE_LENGTH = 6;

// `ctx.random` is the SpacetimeDB-provided PRNG (Math.random is forbidden in modules).
// ctx.random is callable: ctx.random() returns float in [0, 1).
export function generateRoomCode(ctx: { random: () => number }): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_CHARS[Math.floor(ctx.random() * CODE_CHARS.length)];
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
