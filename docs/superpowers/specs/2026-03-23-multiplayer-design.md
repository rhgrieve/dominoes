# Domino Game — Multiplayer Design Spec

## Overview

Real-time online multiplayer for the domino game using SpacetimeDB 2.0. Players create or join rooms via 6-character codes, play against humans and/or AI bots, with server-authoritative game logic. The existing game engine is extracted into a shared package used by both the client (for local/AI play) and the SpacetimeDB module (for multiplayer).

Both Block and Draw variants are supported. The draw variant (draw from boneyard when you can't play, until you can or boneyard is empty) is already implemented in the engine — see `src/lib/engine/game.ts` and `src/lib/engine/moves.ts` in the current codebase.

## Architecture

### Shared Engine Package

The existing engine (`types.ts`, `tiles.ts`, `moves.ts`, `game.ts`, `scoring.ts`) is extracted into a workspace package (`packages/engine/`). Both the SvelteKit app and SpacetimeDB module import from `@domino/engine`. The engine remains pure — no framework or database dependencies.

AI code (`easy.ts`, `medium.ts`, `hard.ts`) is duplicated into the SpacetimeDB module for server-side AI (disconnect takeover and bot fill). AI only depends on engine types. Duplication is necessary because SpacetimeDB compiles modules to WASM — the module can import the shared engine package, but the AI needs to live inside the module to run server-side. Drift risk is low since AI strategies are stable and only depend on the engine interface.

### SpacetimeDB Module

Written in TypeScript. Runs inside SpacetimeDB as a WASM module. All multiplayer game logic executes here — server-authoritative. The module imports the shared engine and wraps it in tables and reducers.

### Client

SvelteKit app gains a multiplayer mode. Uses the SpacetimeDB TypeScript SDK to connect, subscribe to tables, and call reducers. The existing UI components are unchanged — they render from `GameState` regardless of whether it comes from local engine or SpacetimeDB. Local/AI play continues to work without a server connection.

## SpacetimeDB Tables

### `room`
| Column | Type | Notes |
|--------|------|-------|
| code | string | Primary key, 6-char uppercase |
| host_identity | Identity | Room creator |
| variant | string | 'block' \| 'draw' |
| mode | string | 'single' \| 'multi' |
| target_score | u32 | For multi-round mode |
| turn_timer | u32 | Seconds per turn, 0 = disabled |
| status | string | 'waiting' \| 'playing' \| 'finished' |
| max_players | u8 | 2-4 |

### `room_player`
| Column | Type | Notes |
|--------|------|-------|
| room_code | string | FK to room |
| seat | u8 | 0-3 |
| identity | Identity? | null for AI bots |
| name | string | Display name |
| is_ai | bool | |
| ai_difficulty | string? | 'easy' \| 'medium' \| 'hard' |
| connected | bool | Tracks disconnect state |
| score | u32 | Cumulative score across rounds |

### `game_state`
| Column | Type | Notes |
|--------|------|-------|
| room_code | string | Primary key, FK to room |
| state_json | string | Serialized engine GameState |
| current_player_seat | u8 | Denormalized for quick access |
| turn_deadline | u64 | Unix timestamp ms, 0 = no timer |

### `game_event`
| Column | Type | Notes |
|--------|------|-------|
| room_code | string | FK to room |
| seq | u64 | Primary key, auto-increment |
| event_type | string | 'play' \| 'draw' \| 'pass' \| 'round_end' \| 'game_over' |
| seat | u8 | Who acted |
| data_json | string | Tile played, end, scores, etc. |

All tables are public (readable by subscribed clients). Writes happen only via reducers.

## Reducers

### Lobby

**`create_room(variant, mode, target_score, turn_timer, max_players, host_name)`**
- Generates random 6-char uppercase code (retry on collision)
- Inserts room row + host as seat 0 in room_player
- Room status = 'waiting'

**`join_room(code, name)`**
- Validates: room exists, status = 'waiting', seats available
- Inserts player at next open seat

**`leave_room(code)`**
- Removes caller from room_player
- If host leaves: transfer host to next human player, or close room if none remain

**`add_ai(code, name, difficulty)`**
- Host-only. Adds AI bot to next open seat

**`remove_player(code, seat)`**
- Host-only. Removes player or AI from seat

**`start_game(code)`**
- Host-only. Fills remaining empty seats with easy AI
- Calls engine `createGame()` with player config from room_player
- Serializes GameState into game_state table
- Sets room status = 'playing'
- If first player is AI, schedules ai_turn

### Gameplay

**`make_move(code, move_json)`**
- Validates caller's identity matches current player's seat
- Deserializes move, validates via engine `getValidMoves()`
- Applies via engine `playMove()`
- Updates game_state
- Inserts game_event row
- If round ends: updates scores in room_player, checks game over
- If next player is AI or disconnected: schedules ai_turn
- If turn timer enabled: schedules turn_timeout for next player

**`request_draw(code)`**
- Draw variant only
- Validates it's caller's turn and boneyard has tiles
- Applies draw via engine playMove({ type: 'draw' })
- Updates game_state (doesn't advance turn)
- Inserts game_event

### Scheduled Reducers

**`ai_turn(code)`**
- Runs AI strategy (difficulty from room_player) on current game state
- In draw mode: draws tiles until playable or boneyard empty
- Applies the chosen move
- If next player is also AI/disconnected: reschedules itself (with small delay for pacing)

**`turn_timeout(code, expected_seat)`**
- Fires when turn_deadline expires
- Checks expected_seat still matches current player (guard against stale timers)
- Auto-plays using hard AI suggestion

### Lifecycle

**`client_connected`**
- If caller has a room_player row: marks connected = true
- If it was their turn and AI was playing for them: normal turn resumes

**`client_disconnected`**
- Marks connected = false in room_player
- If it's their turn in an active game: schedules ai_turn

**`cleanup_stale_rooms`** (scheduled, runs periodically)
- Removes rooms in 'finished' status older than 1 hour
- Removes rooms in 'waiting' status where host disconnected over 5 minutes ago

## Client Integration

### Connection Layer (`src/lib/multiplayer/connection.ts`)
- SpacetimeDB TypeScript SDK (`spacetimedb` package)
- `DbConnection.builder()` with URI, database name, localStorage token
- Persists identity token for reconnection
- Single connection instance

### Multiplayer Store (`src/lib/stores/multiplayer-store.ts`)
- Subscribes to tables filtered by room code
- Deserializes `state_json` from game_state into engine `GameState`
- Exposes: room info, players, game state, latest events
- Produces the same `GameState` shape the UI already renders

### Move Submission
- Local play: `gameStore.makeMove(move)` → calls engine directly
- Multiplayer: `multiplayerStore.makeMove(move)` → calls `make_move` reducer
- UI components don't know the difference

### Event-Driven Animations
- Client watches `game_event` inserts
- New events trigger tile placement animations, AI move overlays, sound effects
- Same animation system as local play, driven by event data instead of local state changes

## UI Changes

### Menu
- "Local Game" (existing flow)
- "Multiplayer" → "Create Game" or "Join Game"

### Create Game Screen
- Same config as local (variant, mode, target score) + turn timer slider
- "Create" button → calls create_room reducer → transitions to lobby

### Lobby Screen
- Room code displayed prominently (large, copyable)
- Seat list showing: player name, human/AI badge, host crown, connected status
- Host controls: add AI, remove player, start game
- Non-host: "Waiting for host to start..."
- Real-time updates via SpacetimeDB subscriptions

### In-Game
- Existing Board, Hand, Tile, OpponentHand components unchanged
- Turn indicator shows player names
- Timer bar (countdown) below turn indicator when enabled
- Connection status dot (green/yellow/red) in corner
- Opponent hands show real tile counts from server state

### Round End / Game Over
- Same overlays
- "Back to Lobby" replaces "Back to Menu"
- Host can start next game from lobby

## Local Play (Unchanged)

Local/AI games continue to run entirely client-side. No SpacetimeDB connection required. The game engine package is imported directly. This mode works offline.

## Project Structure

```
domino/
  packages/
    engine/
      src/
        types.ts
        tiles.ts
        moves.ts
        game.ts
        scoring.ts
      package.json          (@domino/engine)
  apps/
    web/                    (SvelteKit app, moved from root)
      src/
        lib/
          ai/               (client-side AI for local play)
          components/        (unchanged UI components)
          stores/
            game-store.ts    (local play store, uses engine directly)
            multiplayer-store.ts  (multiplayer store, uses SpacetimeDB)
          multiplayer/
            connection.ts    (SpacetimeDB connection management)
          sounds.ts
        routes/
          +page.svelte
      static/
        sounds/
  spacetimedb/              (SpacetimeDB module)
    src/
      index.ts              (tables + reducers)
      ai/                   (server-side AI, copied from client)
    package.json
  pnpm-workspace.yaml
```

## Tech Stack Additions

- **SpacetimeDB 2.0** — Server runtime + database
- **spacetimedb** npm package — TypeScript SDK for client
- **spacetimedb/server** — TypeScript module authoring
- **pnpm workspaces** — Monorepo for shared engine package
