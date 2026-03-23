# Domino Game — MVP Design Spec

## Overview

A browser-based block dominoes game with a classic visual style. Supports 2-4 players in free-for-all mode, with AI opponents at three difficulty levels and local pass-and-play multiplayer. Built with SvelteKit, deployed as a static site.

## Game Rules: Block Dominoes

- **Set:** Double-six (28 tiles, pips 0-6)
- **Players:** 2-4, no teams
- **Deal:** 7 tiles each for 2 players, 5 tiles each for 3-4 players. Remaining tiles are set aside (not drawn from — this is block, not draw)
- **First move:** Highest double starts. If no player has a double, highest tile (by pip sum) starts.
- **Play:** Players take turns placing a tile that matches one open end of the chain. If a player cannot play, they pass.
- **Round end:** A player goes out (plays their last tile) or the game is blocked (no player can move).
- **Scoring:** Round winner gets the sum of all opponents' remaining pips. If blocked, lowest pip count wins. Ties on a block result in no points awarded.
- **Next round start:** Each round, the player with the highest double starts. If no doubles, highest pip-sum tile starts. This applies regardless of who won the previous round or whether it was a tie.
- **Game modes:** Single round (one hand, winner goes out or has lowest pips) or multi-round (first to a target score, default 100).

## Architecture

Monolithic SvelteKit app with clean module separation. All logic runs client-side — no backend needed.

### Module Structure

```
src/
  lib/
    engine/
      types.ts       — Core types (Domino, Player, GameState, Move)
      game.ts        — State machine (createGame, getValidMoves, playMove, isBlocked, getRoundResult, isGameOver)
      scoring.ts     — Scoring logic (round scoring, multi-round cumulative scoring)
    ai/
      ai.ts          — AI interface (getAIMove dispatches to difficulty strategy)
      easy.ts        — Random valid move
      medium.ts      — Heuristic play (shed high pips, keep options open, avoid stranding)
      hard.ts        — Tile counting, opponent inference, blocking, endgame optimization
    components/
      Menu.svelte         — Game setup screen
      Board.svelte        — Main game board (chain rendering, open end highlighting)
      Hand.svelte         — Player's hand (tile selection)
      OpponentHand.svelte — Face-down opponent tiles (count visible)
      Tile.svelte         — SVG domino tile (face-up and face-down variants)
      ScoreBar.svelte     — Round info and cumulative scores
      TurnIndicator.svelte — Whose turn, what to do
      PassPlayScreen.svelte — "Ready" screen between human turns
      RoundEnd.svelte     — Round results and scoring
      GameOver.svelte     — Final scoreboard and winner
    stores/
      game-store.ts  — Svelte store wrapping GameState, exposes actions
  routes/
    +page.svelte     — Main entry, routes between game phases
```

### Game Engine (`src/lib/engine/`)

**`types.ts`:**
- `Domino` — Two pip values (high, low), 0-6 each
- `Player` — id, name, hand (Domino[]), type (human | ai), difficulty (for AI), score
- `GameState` — board (chain of played dominoes with two open ends), players, currentPlayerIndex, round status, game mode, target score, phase (menu | playing | round-end | game-over)
- `Move` — domino + end (left | right), or pass

**`game.ts`:**
- `createGame(config)` → shuffles tiles, deals, determines first player → initial GameState
- `getValidMoves(state, playerIndex)` → Move[] for that player
- `playMove(state, move)` → new GameState (immutable)
- `isBlocked(state)` → boolean
- `getRoundResult(state)` → { winner, points, remainingPips per player }
- `isGameOver(state)` → boolean (any player reached target score)
- `startNextRound(state)` → new GameState preserving cumulative scores

All functions are pure. State in, state out.

**`scoring.ts`:**
- `scoreRound(state)` → points for the winner (sum of opponents' remaining pips)
- Blocked game: lowest pip total wins; exact tie = 0 points
- Multi-round: cumulative scores tracked on GameState

### AI System (`src/lib/ai/`)

Each difficulty is a function: `(state: GameState, playerIndex: number) => Move`

**Easy:** Random valid move. No strategy.

**Medium — Heuristics:**
- Prefer higher pip tiles (shed points early)
- Prefer tiles matching both open ends (maintain flexibility)
- Avoid playing last tile of a suit when that suit is on both ends

**Hard — Tile Counting:**
- Track played tiles, infer opponent holdings from passes
- Block opponents by playing suits they've shown they lack
- Manage suit distribution to maintain maximum flexibility
- Endgame: calculate optimal pip-shedding sequence when few tiles remain

**AI timing:** 300-800ms artificial delay, shorter for easy, longer for hard. Feels natural.

### UI Components

**Board rendering:**
- Tiles in a horizontal chain extending from center
- Doubles rendered vertically (perpendicular to chain) — traditional style
- Chain wraps with U-turns when reaching viewport edge
- Auto-scroll to most recent play
- Mobile: pinch-to-zoom, drag-to-pan

**Tile rendering:**
- SVG-based with traditional pip dot patterns (not numbers)
- Ivory/cream background, subtle border, divider line
- Face-down: dark back with subtle pattern
- Played tiles slightly smaller than hand tiles

**Tile interaction:**
- Tap/click tile in hand to select (lifts visually)
- Valid open ends highlight gold
- Tap/click highlighted end to place
- Auto-place if only one valid end
- Pass button appears when no valid moves

**Visual style:**
- Classic/traditional: green felt table background, ivory tiles
- Gold accent color for highlights and turn indicators
- Georgia/serif typography
- Subtle shadows and textures for depth

### Game Flow & Screens

**Phase state machine (no router needed):**

```
menu → playing → round-end → game-over
                    ↓              ↓
               (next round)   (rematch → menu)
```

**Menu Screen:**
- Game title
- Player count selector (2-4)
- Per-player config: name, human/AI toggle, AI difficulty selector
- Game mode: single round vs. multi-round (target score input, default 100)
- Start Game button

**Playing Screen:**
- Opponent hands at top (face-down, tile count visible)
- Board in center
- Turn indicator
- Player's hand at bottom
- Score bar at bottom edge

**Pass-and-Play Transition:**
- Covers board between human turns
- "[Player Name]'s turn" + "Ready" button
- Prevents hand peeking

**Round End Screen:**
- Winner or "Blocked!" announcement
- Points awarded
- All remaining tiles revealed
- Next Round / New Game / Back to Menu

**Game Over Screen (multi-round):**
- Winner announcement
- Final scoreboard
- Rematch / Back to Menu

## Mobile Considerations

- Touch-friendly tile sizes (minimum 44px tap targets)
- Hand tiles scroll horizontally if too many to fit
- Board supports touch gestures (pan, zoom)
- Responsive layout: opponents stack vertically on narrow screens
- Score bar adapts to available width

## Tech Stack

- **Framework:** SvelteKit
- **Rendering:** SVG for tiles, CSS for layout
- **State:** Svelte stores (writable store for GameState)
- **Deployment:** Static adapter — builds to a static site, hostable anywhere
- **Testing:** Vitest for engine/AI unit tests
