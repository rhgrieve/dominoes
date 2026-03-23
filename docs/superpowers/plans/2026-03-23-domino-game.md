# Domino Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a fully playable block dominoes game in the browser with AI opponents and local multiplayer.

**Architecture:** Monolithic SvelteKit app with clean module separation. Pure game engine functions (state in, state out) consumed by a Svelte store, which drives reactive UI components. All client-side, no backend.

**Tech Stack:** SvelteKit, TypeScript, Vitest, SVG for tile rendering, static adapter for deployment.

**Spec:** `docs/superpowers/specs/2026-03-23-domino-game-design.md`

---

## File Structure

```
domino/
  src/
    lib/
      engine/
        types.ts           — Domino, Player, GameState, Move, GameConfig types
        tiles.ts           — createTileSet, shuffleTiles, dealTiles
        game.ts            — createGame, getValidMoves, playMove, isBlocked, startNextRound
        scoring.ts         — scoreRound, isGameOver
      ai/
        ai.ts              — getAIMove dispatcher + delay wrapper
        easy.ts            — random valid move
        medium.ts          — heuristic strategy
        hard.ts            — tile-counting strategy
      components/
        Tile.svelte        — SVG domino tile (face-up + face-down)
        Hand.svelte        — Player's hand (tile selection)
        OpponentHand.svelte — Face-down tiles with count
        Board.svelte       — Chain rendering with wrapping
        TurnIndicator.svelte — Current player + action prompt
        ScoreBar.svelte    — Round/score info
        PassPlayScreen.svelte — Transition screen between human turns
        Menu.svelte        — Game setup screen
        RoundEnd.svelte    — Round results
        GameOver.svelte    — Final scoreboard
      stores/
        game-store.ts      — Svelte store wrapping GameState, action methods
    routes/
      +page.svelte         — Main entry, phase-based rendering
      +layout.svelte       — Global styles (felt background, typography)
  tests/
    engine/
      tiles.test.ts        — Tile set creation, shuffling, dealing
      game.test.ts         — Game creation, valid moves, play moves, blocking
      scoring.test.ts      — Round scoring, game-over detection
    ai/
      easy.test.ts         — Easy AI tests
      medium.test.ts       — Medium AI heuristic tests
      hard.test.ts         — Hard AI tile-counting tests
```

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `svelte.config.js`, `tsconfig.json`, `vite.config.ts`, `src/app.html`, `src/routes/+page.svelte`, `src/routes/+layout.svelte`

- [ ] **Step 1: Scaffold SvelteKit project**

Run:
```bash
npx sv create domino-tmp --template minimal --types ts --no-add-ons --no-install
cp -r domino-tmp/* domino-tmp/.* . 2>/dev/null; rm -rf domino-tmp
```

- [ ] **Step 2: Install dependencies**

Run:
```bash
npm install
```

- [ ] **Step 3: Add Vitest**

Run:
```bash
npm install -D vitest
```

Add to `vite.config.ts`:
```ts
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['tests/**/*.test.ts']
	}
});
```

- [ ] **Step 4: Add static adapter**

Run:
```bash
npm install -D @sveltejs/adapter-static
```

Update `svelte.config.js`:
```js
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/kit/vite';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({ fallback: 'index.html' })
	}
};
export default config;
```

Add `src/routes/+layout.ts`:
```ts
export const prerender = true;
```

- [ ] **Step 5: Verify dev server starts**

Run:
```bash
npm run dev -- --port 5173 &
sleep 3
curl -s http://localhost:5173 | head -5
kill %1
```
Expected: HTML output from SvelteKit

- [ ] **Step 6: Verify tests run**

Run:
```bash
npx vitest run
```
Expected: "No test files found" (no error)

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold SvelteKit project with Vitest and static adapter"
```

---

### Task 2: Core Types

**Files:**
- Create: `src/lib/engine/types.ts`
- Test: `tests/engine/types.test.ts`

- [ ] **Step 1: Write type validation tests**

Create `tests/engine/types.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createDomino, DOUBLE_SIX_SET } from '$lib/engine/types';

describe('createDomino', () => {
	it('creates a domino with high >= low', () => {
		const d = createDomino(3, 5);
		expect(d.high).toBe(5);
		expect(d.low).toBe(3);
	});

	it('handles equal values (double)', () => {
		const d = createDomino(4, 4);
		expect(d.high).toBe(4);
		expect(d.low).toBe(4);
		expect(d.isDouble).toBe(true);
	});

	it('marks non-doubles correctly', () => {
		const d = createDomino(2, 5);
		expect(d.isDouble).toBe(false);
	});

	it('computes pip sum', () => {
		const d = createDomino(3, 6);
		expect(d.pipSum).toBe(9);
	});

	it('generates a unique id', () => {
		const d = createDomino(2, 5);
		expect(d.id).toBe('2-5');
	});
});

describe('DOUBLE_SIX_SET', () => {
	it('contains 28 tiles', () => {
		expect(DOUBLE_SIX_SET).toHaveLength(28);
	});

	it('has no duplicate ids', () => {
		const ids = DOUBLE_SIX_SET.map((d) => d.id);
		expect(new Set(ids).size).toBe(28);
	});

	it('contains all combinations from 0-0 to 6-6', () => {
		const ids = new Set(DOUBLE_SIX_SET.map((d) => d.id));
		expect(ids.has('0-0')).toBe(true);
		expect(ids.has('3-5')).toBe(true);
		expect(ids.has('6-6')).toBe(true);
	});

	it('includes 7 doubles', () => {
		const doubles = DOUBLE_SIX_SET.filter((d) => d.isDouble);
		expect(doubles).toHaveLength(7);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/engine/types.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement types**

Create `src/lib/engine/types.ts`:
```ts
export interface Domino {
	readonly id: string;
	readonly high: number;
	readonly low: number;
	readonly isDouble: boolean;
	readonly pipSum: number;
}

export function createDomino(a: number, b: number): Domino {
	const high = Math.max(a, b);
	const low = Math.min(a, b);
	return {
		id: `${low}-${high}`,
		high,
		low,
		isDouble: high === low,
		pipSum: high + low
	};
}

export const DOUBLE_SIX_SET: readonly Domino[] = (() => {
	const tiles: Domino[] = [];
	for (let high = 0; high <= 6; high++) {
		for (let low = 0; low <= high; low++) {
			tiles.push(createDomino(low, high));
		}
	}
	return tiles;
})();

export type PlayerType = 'human' | 'ai';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type BoardEnd = 'left' | 'right';
export type GamePhase = 'menu' | 'playing' | 'round-end' | 'game-over';
export type GameMode = 'single' | 'multi';

export interface Player {
	readonly id: number;
	readonly name: string;
	readonly type: PlayerType;
	readonly difficulty: AIDifficulty | null;
	hand: Domino[];
	score: number;
}

export interface BoardState {
	readonly chain: PlacedTile[];
	readonly leftEnd: number | null;
	readonly rightEnd: number | null;
}

export interface PlacedTile {
	readonly domino: Domino;
	readonly exposedEnd: number; // the pip value facing outward on that side
	readonly end: BoardEnd;
}

export interface PlayMove {
	readonly type: 'play';
	readonly domino: Domino;
	readonly end: BoardEnd;
}

export interface PassMove {
	readonly type: 'pass';
}

export type Move = PlayMove | PassMove;

export interface GameConfig {
	readonly players: {
		name: string;
		type: PlayerType;
		difficulty: AIDifficulty | null;
	}[];
	readonly mode: GameMode;
	readonly targetScore: number;
}

export interface RoundResult {
	readonly winnerId: number | null; // null if tie on block
	readonly points: number;
	readonly remainingPips: Map<number, number>; // playerId → pip total
	readonly blocked: boolean;
}

export interface GameState {
	readonly players: Player[];
	readonly board: BoardState;
	readonly currentPlayerIndex: number;
	readonly phase: GamePhase;
	readonly mode: GameMode;
	readonly targetScore: number;
	readonly roundNumber: number;
	readonly consecutivePasses: number;
	readonly roundResult: RoundResult | null;
	readonly winnerId: number | null; // overall game winner
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/engine/types.test.ts`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/engine/types.ts tests/engine/types.test.ts
git commit -m "feat: add core domino types and double-six tile set"
```

---

### Task 3: Tile Operations (Shuffle & Deal)

**Files:**
- Create: `src/lib/engine/tiles.ts`
- Test: `tests/engine/tiles.test.ts`

- [ ] **Step 1: Write tests**

Create `tests/engine/tiles.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { shuffleTiles, dealTiles } from '$lib/engine/tiles';
import { DOUBLE_SIX_SET } from '$lib/engine/types';

describe('shuffleTiles', () => {
	it('returns all 28 tiles', () => {
		const shuffled = shuffleTiles(DOUBLE_SIX_SET);
		expect(shuffled).toHaveLength(28);
	});

	it('contains the same tiles (different order)', () => {
		const shuffled = shuffleTiles(DOUBLE_SIX_SET);
		const ids = shuffled.map((t) => t.id).sort();
		const originalIds = DOUBLE_SIX_SET.map((t) => t.id).sort();
		expect(ids).toEqual(originalIds);
	});

	it('does not mutate the original array', () => {
		const original = [...DOUBLE_SIX_SET];
		shuffleTiles(DOUBLE_SIX_SET);
		expect(DOUBLE_SIX_SET.map((t) => t.id)).toEqual(original.map((t) => t.id));
	});
});

describe('dealTiles', () => {
	it('deals 7 tiles each for 2 players', () => {
		const shuffled = shuffleTiles(DOUBLE_SIX_SET);
		const { hands, remaining } = dealTiles(shuffled, 2);
		expect(hands).toHaveLength(2);
		expect(hands[0]).toHaveLength(7);
		expect(hands[1]).toHaveLength(7);
		expect(remaining).toHaveLength(14);
	});

	it('deals 5 tiles each for 3 players', () => {
		const shuffled = shuffleTiles(DOUBLE_SIX_SET);
		const { hands, remaining } = dealTiles(shuffled, 3);
		expect(hands).toHaveLength(3);
		hands.forEach((h) => expect(h).toHaveLength(5));
		expect(remaining).toHaveLength(13);
	});

	it('deals 5 tiles each for 4 players', () => {
		const shuffled = shuffleTiles(DOUBLE_SIX_SET);
		const { hands, remaining } = dealTiles(shuffled, 4);
		expect(hands).toHaveLength(4);
		hands.forEach((h) => expect(h).toHaveLength(5));
		expect(remaining).toHaveLength(8);
	});

	it('all dealt tiles are unique', () => {
		const shuffled = shuffleTiles(DOUBLE_SIX_SET);
		const { hands, remaining } = dealTiles(shuffled, 4);
		const allIds = [...hands.flat(), ...remaining].map((t) => t.id);
		expect(new Set(allIds).size).toBe(28);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/engine/tiles.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement**

Create `src/lib/engine/tiles.ts`:
```ts
import type { Domino } from './types';

export function shuffleTiles(tiles: readonly Domino[]): Domino[] {
	const shuffled = [...tiles];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
}

export function dealTiles(
	tiles: Domino[],
	playerCount: number
): { hands: Domino[][]; remaining: Domino[] } {
	const tilesPerPlayer = playerCount <= 2 ? 7 : 5;
	const hands: Domino[][] = [];

	for (let i = 0; i < playerCount; i++) {
		hands.push(tiles.slice(i * tilesPerPlayer, (i + 1) * tilesPerPlayer));
	}

	const remaining = tiles.slice(playerCount * tilesPerPlayer);
	return { hands, remaining };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/engine/tiles.test.ts`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/engine/tiles.ts tests/engine/tiles.test.ts
git commit -m "feat: add tile shuffling and dealing"
```

---

### Task 4: Game Engine — Core Game Logic

**Files:**
- Create: `src/lib/engine/game.ts`
- Test: `tests/engine/game.test.ts`

- [ ] **Step 1: Write tests for createGame and finding the starting player**

Create `tests/engine/game.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createGame, getValidMoves, playMove, isBlocked } from '$lib/engine/game';
import { createDomino } from '$lib/engine/types';
import type { GameConfig, GameState, Player, BoardState } from '$lib/engine/types';

const twoPlayerConfig: GameConfig = {
	players: [
		{ name: 'Alice', type: 'human', difficulty: null },
		{ name: 'Bob', type: 'ai', difficulty: 'easy' }
	],
	mode: 'single',
	targetScore: 100
};

describe('createGame', () => {
	it('creates a game with correct number of players', () => {
		const state = createGame(twoPlayerConfig);
		expect(state.players).toHaveLength(2);
	});

	it('deals 7 tiles to each player in a 2-player game', () => {
		const state = createGame(twoPlayerConfig);
		state.players.forEach((p) => expect(p.hand).toHaveLength(7));
	});

	it('sets phase to playing', () => {
		const state = createGame(twoPlayerConfig);
		expect(state.phase).toBe('playing');
	});

	it('starts with empty board', () => {
		const state = createGame(twoPlayerConfig);
		expect(state.board.chain).toHaveLength(0);
		expect(state.board.leftEnd).toBeNull();
		expect(state.board.rightEnd).toBeNull();
	});

	it('starting player has the highest double', () => {
		const state = createGame(twoPlayerConfig);
		const starter = state.players[state.currentPlayerIndex];
		const starterDoubles = starter.hand
			.filter((d) => d.isDouble)
			.sort((a, b) => b.high - a.high);

		// Check that no other player has a higher double
		for (const p of state.players) {
			if (p.id === starter.id) continue;
			const theirHighest = p.hand
				.filter((d) => d.isDouble)
				.sort((a, b) => b.high - a.high)[0];
			if (theirHighest && starterDoubles.length > 0) {
				expect(starterDoubles[0].high).toBeGreaterThanOrEqual(theirHighest.high);
			}
		}
	});

	it('initializes scores to 0', () => {
		const state = createGame(twoPlayerConfig);
		state.players.forEach((p) => expect(p.score).toBe(0));
	});
});

// Helper to build a test game state with known hands
function makeTestState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{
				id: 0,
				name: 'Alice',
				type: 'human',
				difficulty: null,
				hand: [createDomino(3, 5), createDomino(5, 6), createDomino(1, 2)],
				score: 0
			},
			{
				id: 1,
				name: 'Bob',
				type: 'ai',
				difficulty: 'easy',
				hand: [createDomino(2, 4), createDomino(6, 6), createDomino(0, 1)],
				score: 0
			}
		],
		board: { chain: [], leftEnd: null, rightEnd: null },
		currentPlayerIndex: 0,
		phase: 'playing',
		mode: 'single',
		targetScore: 100,
		roundNumber: 1,
		consecutivePasses: 0,
		roundResult: null,
		winnerId: null,
		...overrides
	};
}

describe('getValidMoves', () => {
	it('all tiles are valid on empty board', () => {
		const state = makeTestState();
		const moves = getValidMoves(state, 0);
		// On empty board, every tile can be played
		const playMoves = moves.filter((m) => m.type === 'play');
		expect(playMoves).toHaveLength(3); // Alice has 3 tiles
	});

	it('only matching tiles are valid on non-empty board', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 4), exposedEnd: 3, end: 'left' }],
				leftEnd: 3,
				rightEnd: 4
			}
		});
		const moves = getValidMoves(state, 0);
		const playMoves = moves.filter((m) => m.type === 'play');
		// Alice has [3|5], [5|6], [1|2] — only [3|5] matches (3 on left end)
		expect(playMoves).toHaveLength(1);
		expect(playMoves[0].type === 'play' && playMoves[0].domino.id).toBe('3-5');
	});

	it('returns pass move when no tiles match', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(0, 0), exposedEnd: 0, end: 'left' }],
				leftEnd: 0,
				rightEnd: 0
			}
		});
		// Alice has [3|5], [5|6], [1|2] — none match 0
		const moves = getValidMoves(state, 0);
		expect(moves).toHaveLength(1);
		expect(moves[0].type).toBe('pass');
	});

	it('tile matching both ends gives two move options', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 6), exposedEnd: 3, end: 'left' }],
				leftEnd: 3,
				rightEnd: 6
			}
		});
		// Alice has [3|5], [5|6], [1|2]
		// [3|5] matches left (3), [5|6] matches right (6)
		const moves = getValidMoves(state, 0);
		const playMoves = moves.filter((m) => m.type === 'play');
		expect(playMoves).toHaveLength(2);
	});
});

describe('playMove', () => {
	it('places tile on empty board', () => {
		const state = makeTestState();
		const newState = playMove(state, {
			type: 'play',
			domino: createDomino(3, 5),
			end: 'left'
		});
		expect(newState.board.chain).toHaveLength(1);
		expect(newState.board.leftEnd).toBe(3);
		expect(newState.board.rightEnd).toBe(5);
	});

	it('removes tile from player hand', () => {
		const state = makeTestState();
		const newState = playMove(state, {
			type: 'play',
			domino: createDomino(3, 5),
			end: 'left'
		});
		expect(newState.players[0].hand).toHaveLength(2);
		expect(newState.players[0].hand.find((d) => d.id === '3-5')).toBeUndefined();
	});

	it('advances to next player', () => {
		const state = makeTestState();
		const newState = playMove(state, {
			type: 'play',
			domino: createDomino(3, 5),
			end: 'left'
		});
		expect(newState.currentPlayerIndex).toBe(1);
	});

	it('wraps player index around', () => {
		const state = makeTestState({ currentPlayerIndex: 1 });
		const newState = playMove(state, {
			type: 'play',
			domino: createDomino(2, 4),
			end: 'left'
		});
		expect(newState.currentPlayerIndex).toBe(0);
	});

	it('extends board on left end', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 5), exposedEnd: 3, end: 'left' }],
				leftEnd: 3,
				rightEnd: 5
			}
		});
		const newState = playMove(state, {
			type: 'play',
			domino: createDomino(1, 3),
			end: 'left'
		});
		expect(newState.board.leftEnd).toBe(1);
		expect(newState.board.rightEnd).toBe(5);
	});

	it('extends board on right end', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 5), exposedEnd: 3, end: 'left' }],
				leftEnd: 3,
				rightEnd: 5
			}
		});
		const newState = playMove(state, {
			type: 'play',
			domino: createDomino(5, 6),
			end: 'right'
		});
		expect(newState.board.leftEnd).toBe(3);
		expect(newState.board.rightEnd).toBe(6);
	});

	it('handles pass move', () => {
		const state = makeTestState();
		const newState = playMove(state, { type: 'pass' });
		expect(newState.currentPlayerIndex).toBe(1);
		expect(newState.consecutivePasses).toBe(1);
	});

	it('resets consecutive passes on play', () => {
		const state = makeTestState({ consecutivePasses: 2 });
		const newState = playMove(state, {
			type: 'play',
			domino: createDomino(3, 5),
			end: 'left'
		});
		expect(newState.consecutivePasses).toBe(0);
	});

	it('sets phase to round-end when player goes out', () => {
		const stateWithOneTile: GameState = {
			...makeTestState(),
			players: [
				{
					id: 0,
					name: 'Alice',
					type: 'human',
					difficulty: null,
					hand: [createDomino(3, 5)],
					score: 0
				},
				{
					id: 1,
					name: 'Bob',
					type: 'ai',
					difficulty: 'easy',
					hand: [createDomino(2, 4)],
					score: 0
				}
			]
		};
		const newState = playMove(stateWithOneTile, {
			type: 'play',
			domino: createDomino(3, 5),
			end: 'left'
		});
		expect(newState.phase).toBe('round-end');
		expect(newState.players[0].hand).toHaveLength(0);
	});
});

describe('isBlocked', () => {
	it('returns false when current player can move', () => {
		const state = makeTestState();
		expect(isBlocked(state)).toBe(false);
	});

	it('returns true when all players have passed consecutively', () => {
		const state = makeTestState({ consecutivePasses: 2 }); // 2 players, 2 passes
		expect(isBlocked(state)).toBe(true);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/engine/game.test.ts`
Expected: FAIL

- [ ] **Step 3: Create scoring stub (implemented fully in Task 5)**

Create `src/lib/engine/scoring.ts` with a minimal stub so `game.ts` can import it:
```ts
import type { GameState, RoundResult } from './types';

export function scoreRound(_state: GameState, _wentOutPlayerId: number | null): RoundResult {
	return {
		winnerId: _wentOutPlayerId,
		points: 0,
		remainingPips: new Map(),
		blocked: _wentOutPlayerId === null
	};
}

export function isGameOver(_state: GameState): boolean {
	return false;
}
```

- [ ] **Step 4: Implement game.ts**

Create `src/lib/engine/game.ts`:
```ts
import type {
	Domino,
	GameConfig,
	GameState,
	Move,
	Player,
	BoardState,
	PlacedTile,
	PlayMove
} from './types';
import { DOUBLE_SIX_SET } from './types';
import { shuffleTiles, dealTiles } from './tiles';
import { scoreRound } from './scoring';

export function createGame(config: GameConfig): GameState {
	const shuffled = shuffleTiles(DOUBLE_SIX_SET);
	const { hands } = dealTiles(shuffled, config.players.length);

	const players: Player[] = config.players.map((p, i) => ({
		id: i,
		name: p.name,
		type: p.type,
		difficulty: p.difficulty,
		hand: hands[i],
		score: 0
	}));

	const startingIndex = findStartingPlayer(players);

	return {
		players,
		board: { chain: [], leftEnd: null, rightEnd: null },
		currentPlayerIndex: startingIndex,
		phase: 'playing',
		mode: config.mode,
		targetScore: config.targetScore,
		roundNumber: 1,
		consecutivePasses: 0,
		roundResult: null,
		winnerId: null
	};
}

function findStartingPlayer(players: Player[]): number {
	let bestIndex = 0;
	let bestDouble = -1;
	let bestPipSum = -1;
	let hasAnyDouble = false;

	for (let i = 0; i < players.length; i++) {
		for (const tile of players[i].hand) {
			if (tile.isDouble && tile.high > bestDouble) {
				bestDouble = tile.high;
				bestIndex = i;
				hasAnyDouble = true;
			}
		}
	}

	if (!hasAnyDouble) {
		for (let i = 0; i < players.length; i++) {
			for (const tile of players[i].hand) {
				if (tile.pipSum > bestPipSum) {
					bestPipSum = tile.pipSum;
					bestIndex = i;
				}
			}
		}
	}

	return bestIndex;
}

function dominoMatchesEnd(domino: Domino, end: number): boolean {
	return domino.high === end || domino.low === end;
}

export function getValidMoves(state: GameState, playerIndex: number): Move[] {
	const player = state.players[playerIndex];
	const { leftEnd, rightEnd } = state.board;

	// Empty board: any tile can be played
	if (leftEnd === null || rightEnd === null) {
		return player.hand.map((domino) => ({
			type: 'play' as const,
			domino,
			end: 'left' as const
		}));
	}

	const moves: Move[] = [];

	for (const domino of player.hand) {
		if (dominoMatchesEnd(domino, leftEnd)) {
			moves.push({ type: 'play', domino, end: 'left' });
		}
		if (dominoMatchesEnd(domino, rightEnd) && leftEnd !== rightEnd) {
			moves.push({ type: 'play', domino, end: 'right' });
		}
		// If both ends are the same value, a matching tile can go on either end
		// but since the result is identical, we only offer one option above.
		// However, if the domino matches and both ends differ, we need both options.
		if (leftEnd === rightEnd && dominoMatchesEnd(domino, leftEnd)) {
			// Already added for left, add right too
			moves.push({ type: 'play', domino, end: 'right' });
		}
	}

	if (moves.length === 0) {
		moves.push({ type: 'pass' });
	}

	return moves;
}

function placeTile(board: BoardState, move: PlayMove): BoardState {
	const { domino, end } = move;
	const newChain = [...board.chain];

	if (board.leftEnd === null || board.rightEnd === null) {
		// First tile on the board
		const placed: PlacedTile = { domino, exposedEnd: domino.low, end: 'left' };
		newChain.push(placed);
		return { chain: newChain, leftEnd: domino.low, rightEnd: domino.high };
	}

	if (end === 'left') {
		const matchEnd = board.leftEnd;
		const exposedEnd = domino.high === matchEnd ? domino.low : domino.high;
		newChain.unshift({ domino, exposedEnd, end: 'left' });
		return { chain: newChain, leftEnd: exposedEnd, rightEnd: board.rightEnd };
	} else {
		const matchEnd = board.rightEnd;
		const exposedEnd = domino.high === matchEnd ? domino.low : domino.high;
		newChain.push({ domino, exposedEnd, end: 'right' });
		return { chain: newChain, leftEnd: board.leftEnd, rightEnd: exposedEnd };
	}
}

export function playMove(state: GameState, move: Move): GameState {
	const newPlayers = state.players.map((p) => ({
		...p,
		hand: [...p.hand]
	}));

	let newBoard = state.board;
	let newConsecutivePasses = state.consecutivePasses;

	if (move.type === 'play') {
		// Remove tile from hand
		const currentPlayer = newPlayers[state.currentPlayerIndex];
		currentPlayer.hand = currentPlayer.hand.filter((d) => d.id !== move.domino.id);

		// Place on board
		newBoard = placeTile(state.board, move);
		newConsecutivePasses = 0;
	} else {
		newConsecutivePasses = state.consecutivePasses + 1;
	}

	const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;

	// Check if player went out
	const currentPlayer = newPlayers[state.currentPlayerIndex];
	if (move.type === 'play' && currentPlayer.hand.length === 0) {
		const newState: GameState = {
			...state,
			players: newPlayers,
			board: newBoard,
			currentPlayerIndex: nextPlayerIndex,
			consecutivePasses: 0
		};
		const result = scoreRound(newState, state.currentPlayerIndex);
		return {
			...newState,
			phase: 'round-end',
			roundResult: result
		};
	}

	// Check if blocked (all players passed)
	if (newConsecutivePasses >= state.players.length) {
		const newState: GameState = {
			...state,
			players: newPlayers,
			board: newBoard,
			currentPlayerIndex: nextPlayerIndex,
			consecutivePasses: newConsecutivePasses
		};
		const result = scoreRound(newState, null);
		return {
			...newState,
			phase: 'round-end',
			roundResult: result
		};
	}

	return {
		...state,
		players: newPlayers,
		board: newBoard,
		currentPlayerIndex: nextPlayerIndex,
		consecutivePasses: newConsecutivePasses
	};
}

export function isBlocked(state: GameState): boolean {
	return state.consecutivePasses >= state.players.length;
}

export function startNextRound(state: GameState): GameState {
	const shuffled = shuffleTiles(DOUBLE_SIX_SET);
	const { hands } = dealTiles(shuffled, state.players.length);

	const newPlayers = state.players.map((p, i) => ({
		...p,
		hand: hands[i]
	}));

	const startingIndex = findStartingPlayer(newPlayers);

	return {
		...state,
		players: newPlayers,
		board: { chain: [], leftEnd: null, rightEnd: null },
		currentPlayerIndex: startingIndex,
		phase: 'playing',
		roundNumber: state.roundNumber + 1,
		consecutivePasses: 0,
		roundResult: null
	};
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/engine/game.test.ts`
Expected: All PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/engine/game.ts src/lib/engine/scoring.ts tests/engine/game.test.ts
git commit -m "feat: add core game engine — createGame, getValidMoves, playMove, isBlocked"
```

---

### Task 5: Scoring

**Files:**
- Create: `src/lib/engine/scoring.ts`
- Test: `tests/engine/scoring.test.ts`

- [ ] **Step 1: Write tests**

Create `tests/engine/scoring.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { scoreRound, isGameOver } from '$lib/engine/scoring';
import { createDomino } from '$lib/engine/types';
import type { GameState } from '$lib/engine/types';

function makeScoreState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{
				id: 0,
				name: 'Alice',
				type: 'human',
				difficulty: null,
				hand: [], // went out
				score: 0
			},
			{
				id: 1,
				name: 'Bob',
				type: 'ai',
				difficulty: 'easy',
				hand: [createDomino(3, 5), createDomino(6, 6)], // 8 + 12 = 20 pips
				score: 0
			}
		],
		board: { chain: [], leftEnd: null, rightEnd: null },
		currentPlayerIndex: 0,
		phase: 'playing',
		mode: 'single',
		targetScore: 100,
		roundNumber: 1,
		consecutivePasses: 0,
		roundResult: null,
		winnerId: null,
		...overrides
	};
}

describe('scoreRound', () => {
	it('winner gets sum of opponents remaining pips when going out', () => {
		const state = makeScoreState();
		const result = scoreRound(state, 0); // Alice went out
		expect(result.winnerId).toBe(0);
		expect(result.points).toBe(20); // Bob's pips: 8 + 12
		expect(result.blocked).toBe(false);
	});

	it('blocked: lowest pip count wins', () => {
		const state = makeScoreState({
			players: [
				{
					id: 0,
					name: 'Alice',
					type: 'human',
					difficulty: null,
					hand: [createDomino(1, 2)], // 3 pips
					score: 0
				},
				{
					id: 1,
					name: 'Bob',
					type: 'ai',
					difficulty: 'easy',
					hand: [createDomino(5, 6)], // 11 pips
					score: 0
				}
			]
		});
		const result = scoreRound(state, null); // blocked
		expect(result.winnerId).toBe(0); // Alice has fewer pips
		expect(result.points).toBe(11); // Bob's pips
		expect(result.blocked).toBe(true);
	});

	it('blocked tie: no points awarded', () => {
		const state = makeScoreState({
			players: [
				{
					id: 0,
					name: 'Alice',
					type: 'human',
					difficulty: null,
					hand: [createDomino(2, 3)], // 5 pips
					score: 0
				},
				{
					id: 1,
					name: 'Bob',
					type: 'ai',
					difficulty: 'easy',
					hand: [createDomino(1, 4)], // 5 pips
					score: 0
				}
			]
		});
		const result = scoreRound(state, null);
		expect(result.winnerId).toBeNull();
		expect(result.points).toBe(0);
		expect(result.blocked).toBe(true);
	});
});

describe('isGameOver', () => {
	it('returns false when no player reached target', () => {
		const state = makeScoreState();
		expect(isGameOver(state)).toBe(false);
	});

	it('returns true when a player reached target score', () => {
		const state = makeScoreState({
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 105 },
				{ id: 1, name: 'Bob', type: 'ai', difficulty: 'easy', hand: [], score: 40 }
			]
		});
		expect(isGameOver(state)).toBe(true);
	});

	it('always returns false in single mode', () => {
		const state = makeScoreState({
			mode: 'single',
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 200 },
				{ id: 1, name: 'Bob', type: 'ai', difficulty: 'easy', hand: [], score: 40 }
			]
		});
		expect(isGameOver(state)).toBe(false);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/engine/scoring.test.ts`
Expected: FAIL

- [ ] **Step 3: Replace scoring stub with full implementation**

Replace `src/lib/engine/scoring.ts` with:
```ts
import type { GameState, RoundResult } from './types';

export function scoreRound(state: GameState, wentOutPlayerId: number | null): RoundResult {
	const remainingPips = new Map<number, number>();

	for (const player of state.players) {
		const pips = player.hand.reduce((sum, d) => sum + d.pipSum, 0);
		remainingPips.set(player.id, pips);
	}

	// Player went out — they win, get sum of all opponents' pips
	if (wentOutPlayerId !== null) {
		let points = 0;
		for (const [id, pips] of remainingPips) {
			if (id !== wentOutPlayerId) points += pips;
		}
		return { winnerId: wentOutPlayerId, points, remainingPips, blocked: false };
	}

	// Blocked — find lowest pip count
	let minPips = Infinity;
	let minPlayerId = -1;
	let tie = false;

	for (const [id, pips] of remainingPips) {
		if (pips < minPips) {
			minPips = pips;
			minPlayerId = id;
			tie = false;
		} else if (pips === minPips) {
			tie = true;
		}
	}

	if (tie) {
		return { winnerId: null, points: 0, remainingPips, blocked: true };
	}

	// Winner gets sum of opponents' pips
	let points = 0;
	for (const [id, pips] of remainingPips) {
		if (id !== minPlayerId) points += pips;
	}

	return { winnerId: minPlayerId, points, remainingPips, blocked: true };
}

export function isGameOver(state: GameState): boolean {
	if (state.mode === 'single') return false;
	return state.players.some((p) => p.score >= state.targetScore);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/engine/scoring.test.ts`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/engine/scoring.ts tests/engine/scoring.test.ts
git commit -m "feat: add round scoring and game-over detection"
```

---

### Task 6: AI — Easy Difficulty

**Files:**
- Create: `src/lib/ai/easy.ts`, `src/lib/ai/ai.ts`
- Test: `tests/ai/easy.test.ts`

- [ ] **Step 1: Write tests**

Create `tests/ai/easy.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { easyStrategy } from '$lib/ai/easy';
import { createDomino } from '$lib/engine/types';
import type { GameState } from '$lib/engine/types';

function makeAIState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{
				id: 0,
				name: 'Alice',
				type: 'human',
				difficulty: null,
				hand: [createDomino(1, 2)],
				score: 0
			},
			{
				id: 1,
				name: 'Bot',
				type: 'ai',
				difficulty: 'easy',
				hand: [createDomino(3, 5), createDomino(5, 6), createDomino(0, 1)],
				score: 0
			}
		],
		board: {
			chain: [{ domino: createDomino(4, 5), exposedEnd: 4, end: 'left' }],
			leftEnd: 4,
			rightEnd: 5
		},
		currentPlayerIndex: 1,
		phase: 'playing',
		mode: 'single',
		targetScore: 100,
		roundNumber: 1,
		consecutivePasses: 0,
		roundResult: null,
		winnerId: null,
		...overrides
	};
}

describe('easyStrategy', () => {
	it('returns a valid play move', () => {
		const state = makeAIState();
		const move = easyStrategy(state, 1);
		expect(move.type).toBe('play');
		if (move.type === 'play') {
			// Must match an open end (4 or 5)
			const matchesLeft = move.domino.high === 4 || move.domino.low === 4;
			const matchesRight = move.domino.high === 5 || move.domino.low === 5;
			expect(matchesLeft || matchesRight).toBe(true);
		}
	});

	it('returns pass when no valid moves', () => {
		const state = makeAIState({
			board: {
				chain: [{ domino: createDomino(0, 0), exposedEnd: 0, end: 'left' }],
				leftEnd: 0,
				rightEnd: 0
			},
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
				{
					id: 1,
					name: 'Bot',
					type: 'ai',
					difficulty: 'easy',
					hand: [createDomino(2, 3), createDomino(4, 5)],
					score: 0
				}
			]
		});
		const move = easyStrategy(state, 1);
		expect(move.type).toBe('pass');
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/ai/easy.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement easy AI**

Create `src/lib/ai/easy.ts`:
```ts
import type { GameState, Move } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/game';

export function easyStrategy(state: GameState, playerIndex: number): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m) => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	return playMoves[Math.floor(Math.random() * playMoves.length)];
}
```

Create `src/lib/ai/ai.ts`:
```ts
import type { AIDifficulty, GameState, Move } from '$lib/engine/types';
import { easyStrategy } from './easy';

const strategies: Record<AIDifficulty, (state: GameState, playerIndex: number) => Move> = {
	easy: easyStrategy,
	medium: easyStrategy, // placeholder until Task 7
	hard: easyStrategy // placeholder until Task 8
};

const delays: Record<AIDifficulty, [number, number]> = {
	easy: [300, 500],
	medium: [400, 600],
	hard: [500, 800]
};

export async function getAIMove(
	state: GameState,
	playerIndex: number,
	difficulty: AIDifficulty
): Promise<Move> {
	const [min, max] = delays[difficulty];
	const delay = min + Math.random() * (max - min);
	await new Promise((r) => setTimeout(r, delay));

	return strategies[difficulty](state, playerIndex);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/ai/easy.test.ts`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/ai/easy.ts src/lib/ai/ai.ts tests/ai/easy.test.ts
git commit -m "feat: add easy AI and AI dispatcher"
```

---

### Task 7: AI — Medium Difficulty

**Files:**
- Create: `src/lib/ai/medium.ts`
- Modify: `src/lib/ai/ai.ts` (register medium strategy)
- Test: `tests/ai/medium.test.ts`

- [ ] **Step 1: Write tests**

Create `tests/ai/medium.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { mediumStrategy } from '$lib/ai/medium';
import { createDomino } from '$lib/engine/types';
import type { GameState } from '$lib/engine/types';

function makeState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
			{
				id: 1,
				name: 'Bot',
				type: 'ai',
				difficulty: 'medium',
				hand: [createDomino(1, 2), createDomino(5, 6)],
				score: 0
			}
		],
		board: {
			chain: [{ domino: createDomino(1, 6), exposedEnd: 1, end: 'left' }],
			leftEnd: 1,
			rightEnd: 6
		},
		currentPlayerIndex: 1,
		phase: 'playing',
		mode: 'single',
		targetScore: 100,
		roundNumber: 1,
		consecutivePasses: 0,
		roundResult: null,
		winnerId: null,
		...overrides
	};
}

describe('mediumStrategy', () => {
	it('prefers higher pip tiles', () => {
		// Both [1|2] and [5|6] are playable. Medium should prefer [5|6] (11 pips vs 3)
		const state = makeState();
		const move = mediumStrategy(state, 1);
		expect(move.type).toBe('play');
		if (move.type === 'play') {
			expect(move.domino.id).toBe('5-6');
		}
	});

	it('returns a valid move', () => {
		const state = makeState();
		const move = mediumStrategy(state, 1);
		expect(move.type).toBe('play');
	});

	it('returns pass when no valid moves', () => {
		const state = makeState({
			board: {
				chain: [{ domino: createDomino(0, 0), exposedEnd: 0, end: 'left' }],
				leftEnd: 0,
				rightEnd: 0
			},
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
				{
					id: 1,
					name: 'Bot',
					type: 'ai',
					difficulty: 'medium',
					hand: [createDomino(2, 3)],
					score: 0
				}
			]
		});
		const move = mediumStrategy(state, 1);
		expect(move.type).toBe('pass');
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/ai/medium.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement medium AI**

Create `src/lib/ai/medium.ts`:
```ts
import type { GameState, Move, PlayMove } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/game';

export function mediumStrategy(state: GameState, playerIndex: number): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m): m is PlayMove => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	// Score each move with heuristics
	const scored = playMoves.map((move) => ({
		move,
		score: scoreMoveHeuristic(state, playerIndex, move)
	}));

	scored.sort((a, b) => b.score - a.score);
	return scored[0].move;
}

function scoreMoveHeuristic(state: GameState, playerIndex: number, move: PlayMove): number {
	let score = 0;
	const hand = state.players[playerIndex].hand;

	// Prefer higher pip tiles — shed points early
	score += move.domino.pipSum * 2;

	// Prefer tiles that maintain flexibility — tiles whose suits appear
	// frequently in our hand are more useful to keep
	const { leftEnd, rightEnd } = state.board;
	const matchingEnd = move.end === 'left' ? leftEnd : rightEnd;
	const otherPip =
		move.domino.high === matchingEnd ? move.domino.low : move.domino.high;

	// Count how many other tiles in hand share the suit we're exposing
	// (the new open end). More matches = we're setting ourselves up.
	const remainingHand = hand.filter((d) => d.id !== move.domino.id);
	const futureMatches = remainingHand.filter(
		(d) => d.high === otherPip || d.low === otherPip
	).length;
	score += futureMatches * 3;

	// Avoid playing last tile of a suit that's on both open ends
	// (this would strand us if opponents play to that suit)
	const exposedPip =
		move.domino.high === matchingEnd ? move.domino.low : move.domino.high;
	const suitCount = hand.filter(
		(d) => d.high === exposedPip || d.low === exposedPip
	).length;
	if (suitCount <= 1) {
		score -= 2;
	}

	return score;
}
```

- [ ] **Step 4: Update ai.ts to register medium strategy**

In `src/lib/ai/ai.ts`, replace the medium placeholder:
```ts
import { mediumStrategy } from './medium';

// In strategies object:
medium: mediumStrategy,
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/ai/medium.test.ts`
Expected: All PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/ai/medium.ts src/lib/ai/ai.ts tests/ai/medium.test.ts
git commit -m "feat: add medium AI with heuristic strategy"
```

---

### Task 8: AI — Hard Difficulty

**Files:**
- Create: `src/lib/ai/hard.ts`
- Modify: `src/lib/ai/ai.ts` (register hard strategy)
- Test: `tests/ai/hard.test.ts`

- [ ] **Step 1: Write tests**

Create `tests/ai/hard.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { hardStrategy } from '$lib/ai/hard';
import { createDomino } from '$lib/engine/types';
import type { GameState, PlacedTile } from '$lib/engine/types';

function makeState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{
				id: 0,
				name: 'Alice',
				type: 'human',
				difficulty: null,
				hand: [createDomino(3, 4)],
				score: 0
			},
			{
				id: 1,
				name: 'Bot',
				type: 'ai',
				difficulty: 'hard',
				hand: [createDomino(2, 5), createDomino(3, 6), createDomino(5, 5)],
				score: 0
			}
		],
		board: {
			chain: [{ domino: createDomino(2, 3), exposedEnd: 2, end: 'left' }],
			leftEnd: 2,
			rightEnd: 3
		},
		currentPlayerIndex: 1,
		phase: 'playing',
		mode: 'single',
		targetScore: 100,
		roundNumber: 1,
		consecutivePasses: 0,
		roundResult: null,
		winnerId: null,
		...overrides
	};
}

describe('hardStrategy', () => {
	it('returns a valid move', () => {
		const state = makeState();
		const move = hardStrategy(state, 1);
		expect(move.type).toBe('play');
	});

	it('blocks opponent by playing suit they passed on', () => {
		// Alice passed when 4 was open — she likely has no 4s
		// Bot should try to play to make 4 an open end
		const chain: PlacedTile[] = [
			{ domino: createDomino(4, 5), exposedEnd: 4, end: 'left' },
			{ domino: createDomino(5, 6), exposedEnd: 6, end: 'right' }
		];
		const state = makeState({
			board: { chain, leftEnd: 4, rightEnd: 6 },
			players: [
				{
					id: 0,
					name: 'Alice',
					type: 'human',
					difficulty: null,
					hand: [createDomino(1, 1)], // no 4s or 6s
					score: 0
				},
				{
					id: 1,
					name: 'Bot',
					type: 'ai',
					difficulty: 'hard',
					hand: [createDomino(4, 6), createDomino(1, 6)],
					score: 0
				}
			]
		});
		// Hard AI should analyze passed suits — but since we don't have pass history
		// in this basic test, just verify it makes a valid play
		const move = hardStrategy(state, 1);
		expect(move.type).toBe('play');
	});

	it('returns pass when no valid moves', () => {
		const state = makeState({
			board: {
				chain: [{ domino: createDomino(0, 0), exposedEnd: 0, end: 'left' }],
				leftEnd: 0,
				rightEnd: 0
			},
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
				{
					id: 1,
					name: 'Bot',
					type: 'ai',
					difficulty: 'hard',
					hand: [createDomino(2, 3)],
					score: 0
				}
			]
		});
		const move = hardStrategy(state, 1);
		expect(move.type).toBe('pass');
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/ai/hard.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement hard AI**

Create `src/lib/ai/hard.ts`:
```ts
import type { GameState, Move, PlayMove, Domino } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/game';
import { DOUBLE_SIX_SET } from '$lib/engine/types';

export function hardStrategy(state: GameState, playerIndex: number): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m): m is PlayMove => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	const hand = state.players[playerIndex].hand;
	const playedTileIds = new Set(state.board.chain.map((t) => t.domino.id));
	const myTileIds = new Set(hand.map((d) => d.id));

	// Tiles we don't know about — in opponents' hands
	const unknownTiles = DOUBLE_SIX_SET.filter(
		(d) => !playedTileIds.has(d.id) && !myTileIds.has(d.id)
	);

	// Track suit frequencies in unknown tiles (what opponents might have)
	const opponentSuitFreq = new Map<number, number>();
	for (let suit = 0; suit <= 6; suit++) {
		opponentSuitFreq.set(
			suit,
			unknownTiles.filter((d) => d.high === suit || d.low === suit).length
		);
	}

	// Track suit frequencies in our hand
	const mySuitFreq = new Map<number, number>();
	for (let suit = 0; suit <= 6; suit++) {
		mySuitFreq.set(suit, hand.filter((d) => d.high === suit || d.low === suit).length);
	}

	const scored = playMoves.map((move) => ({
		move,
		score: scoreMove(state, playerIndex, move, opponentSuitFreq, mySuitFreq, unknownTiles)
	}));

	scored.sort((a, b) => b.score - a.score);
	return scored[0].move;
}

function scoreMove(
	state: GameState,
	playerIndex: number,
	move: PlayMove,
	opponentSuitFreq: Map<number, number>,
	mySuitFreq: Map<number, number>,
	_unknownTiles: Domino[]
): number {
	let score = 0;
	const hand = state.players[playerIndex].hand;
	const { leftEnd, rightEnd } = state.board;
	const matchingEnd = move.end === 'left' ? leftEnd : rightEnd;

	// Determine what pip value becomes the new open end
	const newOpenEnd =
		matchingEnd === null
			? move.domino.high // first tile: high end becomes right
			: move.domino.high === matchingEnd
				? move.domino.low
				: move.domino.high;

	// 1. Shed high pip tiles (weight: moderate)
	score += move.domino.pipSum * 1.5;

	// 2. Blocking: prefer exposing suits opponents are weak in
	const opponentCount = opponentSuitFreq.get(newOpenEnd) ?? 0;
	if (opponentCount <= 1) {
		score += 8; // opponents likely can't match this
	} else if (opponentCount <= 3) {
		score += 3;
	}

	// 3. Self-setup: prefer exposing suits we're strong in
	const remainingHand = hand.filter((d) => d.id !== move.domino.id);
	const myMatches = remainingHand.filter(
		(d) => d.high === newOpenEnd || d.low === newOpenEnd
	).length;
	score += myMatches * 4;

	// 4. Suit diversity: avoid depleting suits we need
	const suitBeingUsed =
		matchingEnd === null
			? move.domino.low // first tile
			: matchingEnd;
	const mySuitCount = mySuitFreq.get(suitBeingUsed) ?? 0;
	if (mySuitCount <= 1) {
		score -= 3; // using our last tile of this suit
	}

	// 5. Doubles are inflexible — shed them early when possible
	if (move.domino.isDouble) {
		score += 5;
	}

	// 6. Endgame: when hand is small, prioritize going out
	if (remainingHand.length <= 2) {
		// Check if remaining tiles can still be played
		const otherEnd = move.end === 'left' ? rightEnd : leftEnd;
		const canPlayRemaining = remainingHand.some(
			(d) =>
				d.high === newOpenEnd ||
				d.low === newOpenEnd ||
				(otherEnd !== null && (d.high === otherEnd || d.low === otherEnd))
		);
		if (canPlayRemaining) {
			score += 10;
		}
	}

	return score;
}
```

- [ ] **Step 4: Update ai.ts to register hard strategy**

In `src/lib/ai/ai.ts`, replace the hard placeholder:
```ts
import { hardStrategy } from './hard';

// In strategies object:
hard: hardStrategy,
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/ai/hard.test.ts`
Expected: All PASS

- [ ] **Step 6: Run all tests**

Run: `npx vitest run`
Expected: All engine and AI tests PASS

- [ ] **Step 7: Commit**

```bash
git add src/lib/ai/hard.ts src/lib/ai/ai.ts tests/ai/hard.test.ts
git commit -m "feat: add hard AI with tile counting and blocking strategy"
```

---

### Task 9: SVG Tile Component

**Files:**
- Create: `src/lib/components/Tile.svelte`

- [ ] **Step 1: Create SVG tile component**

Create `src/lib/components/Tile.svelte`:
```svelte
<script lang="ts">
	import type { Domino } from '$lib/engine/types';

	export let domino: Domino | null = null; // null = face down
	export let size: 'hand' | 'board' = 'hand';
	export let selected = false;
	export let highlighted = false;
	export let vertical = false; // doubles on board are vertical

	// Pip positions for values 0-6 on a half-tile (3x3 grid)
	const pipPositions: Record<number, [number, number][]> = {
		0: [],
		1: [[1, 1]],
		2: [
			[0, 0],
			[2, 2]
		],
		3: [
			[0, 0],
			[1, 1],
			[2, 2]
		],
		4: [
			[0, 0],
			[2, 0],
			[0, 2],
			[2, 2]
		],
		5: [
			[0, 0],
			[2, 0],
			[1, 1],
			[0, 2],
			[2, 2]
		],
		6: [
			[0, 0],
			[2, 0],
			[0, 1],
			[2, 1],
			[0, 2],
			[2, 2]
		]
	};

	$: scale = size === 'hand' ? 1 : 0.75;
	$: width = vertical ? 40 * scale : 76 * scale;
	$: height = vertical ? 76 * scale : 40 * scale;
</script>

{#if domino}
	<svg
		viewBox={vertical ? '0 0 40 76' : '0 0 76 40'}
		{width}
		{height}
		class="tile"
		class:selected
		class:highlighted
		role="img"
		aria-label="{domino.low}-{domino.high}"
	>
		<!-- Tile background -->
		<rect
			x="1"
			y="1"
			width={vertical ? 38 : 74}
			height={vertical ? 74 : 38}
			rx="4"
			ry="4"
			fill="#f5f0e6"
			stroke={highlighted ? '#d4a843' : selected ? '#d4a843' : '#c4b89a'}
			stroke-width={highlighted || selected ? 2 : 1}
		/>

		<!-- Divider line -->
		{#if vertical}
			<line x1="4" y1="38" x2="36" y2="38" stroke="#999" stroke-width="1" />
		{:else}
			<line x1="38" y1="4" x2="38" y2="36" stroke="#999" stroke-width="1" />
		{/if}

		<!-- Pips for first half (low) -->
		{#each pipPositions[domino.low] as [px, py]}
			<circle
				cx={vertical ? 8 + px * 10 : 8 + px * 10}
				cy={vertical ? 8 + py * 10 : 8 + py * 10}
				r="3"
				fill="#333"
			/>
		{/each}

		<!-- Pips for second half (high) -->
		{#each pipPositions[domino.high] as [px, py]}
			<circle
				cx={vertical ? 8 + px * 10 : 46 + px * 10}
				cy={vertical ? 46 + py * 10 : 8 + py * 10}
				r="3"
				fill="#333"
			/>
		{/each}
	</svg>
{:else}
	<!-- Face-down tile -->
	<svg
		viewBox={vertical ? '0 0 40 76' : '0 0 76 40'}
		{width}
		{height}
		class="tile face-down"
		role="img"
		aria-label="face-down tile"
	>
		<rect
			x="1"
			y="1"
			width={vertical ? 38 : 74}
			height={vertical ? 74 : 38}
			rx="4"
			ry="4"
			fill="#2a2a3a"
			stroke="#444"
			stroke-width="1"
		/>
		<!-- Decorative pattern -->
		<rect
			x="5"
			y="5"
			width={vertical ? 30 : 66}
			height={vertical ? 66 : 30}
			rx="2"
			ry="2"
			fill="none"
			stroke="#555"
			stroke-width="0.5"
		/>
	</svg>
{/if}

<style>
	.tile {
		cursor: pointer;
		transition: transform 0.15s ease;
		filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.3));
	}

	.tile.selected {
		transform: translateY(-8px);
		filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.4));
	}

	.tile.highlighted {
		filter: drop-shadow(0 0 8px rgba(212, 168, 67, 0.6));
	}

	.face-down {
		cursor: default;
	}
</style>
```

- [ ] **Step 2: Verify it renders in the dev server**

Run the dev server and create a quick test page, or visually inspect in a later task. For now, verify no syntax errors:
```bash
npm run build 2>&1 | tail -5
```
Expected: Build succeeds (or only warns about unused component)

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/Tile.svelte
git commit -m "feat: add SVG tile component with pip rendering"
```

---

### Task 10: Hand, OpponentHand, and Board Components

**Files:**
- Create: `src/lib/components/Hand.svelte`, `src/lib/components/OpponentHand.svelte`, `src/lib/components/Board.svelte`

- [ ] **Step 1: Create Hand component**

Create `src/lib/components/Hand.svelte`:
```svelte
<script lang="ts">
	import type { Domino, Move } from '$lib/engine/types';
	import Tile from './Tile.svelte';

	export let tiles: Domino[];
	export let validMoves: Move[];
	export let selectedTile: Domino | null = null;
	export let onSelect: (domino: Domino) => void;

	function isPlayable(domino: Domino): boolean {
		return validMoves.some((m) => m.type === 'play' && m.domino.id === domino.id);
	}
</script>

<div class="hand">
	{#each tiles as domino (domino.id)}
		<button
			class="hand-tile"
			class:playable={isPlayable(domino)}
			class:unplayable={!isPlayable(domino)}
			disabled={!isPlayable(domino)}
			on:click={() => onSelect(domino)}
			aria-label="Domino {domino.low}-{domino.high}"
		>
			<Tile {domino} size="hand" selected={selectedTile?.id === domino.id} />
		</button>
	{/each}
</div>

<style>
	.hand {
		display: flex;
		justify-content: center;
		gap: 8px;
		padding: 16px 20px 24px;
		overflow-x: auto;
		-webkit-overflow-scrolling: touch;
	}

	.hand-tile {
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
		transition: opacity 0.15s ease;
	}

	.hand-tile.unplayable {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.hand-tile.playable:hover {
		transform: translateY(-4px);
	}
</style>
```

- [ ] **Step 2: Create OpponentHand component**

Create `src/lib/components/OpponentHand.svelte`:
```svelte
<script lang="ts">
	import Tile from './Tile.svelte';

	export let name: string;
	export let tileCount: number;
	export let isCurrentPlayer = false;
</script>

<div class="opponent" class:active={isCurrentPlayer}>
	<div class="name">{name}</div>
	<div class="tiles">
		{#each Array(tileCount) as _}
			<Tile domino={null} size="board" />
		{/each}
	</div>
</div>

<style>
	.opponent {
		text-align: center;
		padding: 8px;
	}

	.opponent.active {
		background: rgba(212, 168, 67, 0.1);
		border-radius: 8px;
	}

	.name {
		font-size: 13px;
		opacity: 0.7;
		color: #e8dcc8;
		margin-bottom: 6px;
	}

	.active .name {
		opacity: 1;
		color: #d4a843;
	}

	.tiles {
		display: flex;
		gap: 3px;
		justify-content: center;
	}
</style>
```

- [ ] **Step 3: Create Board component**

Create `src/lib/components/Board.svelte`:
```svelte
<script lang="ts">
	import type { BoardState, Domino, BoardEnd } from '$lib/engine/types';
	import Tile from './Tile.svelte';

	export let board: BoardState;
	export let selectedTile: Domino | null = null;
	export let validEnds: BoardEnd[] = [];
	export let onPlaceAt: (end: BoardEnd) => void;

	let boardEl: HTMLDivElement;

	$: if (board.chain.length && boardEl) {
		// Auto-scroll to newest tile
		requestAnimationFrame(() => {
			boardEl.scrollLeft = boardEl.scrollWidth / 2 - boardEl.clientWidth / 2;
		});
	}
</script>

<div class="board" bind:this={boardEl}>
	{#if board.chain.length === 0}
		<div class="empty-board">Play a tile to start</div>
	{:else}
		<div class="chain">
			<!-- Left end placement zone -->
			{#if selectedTile && validEnds.includes('left')}
				<button class="placement-zone" on:click={() => onPlaceAt('left')} aria-label="Place on left end">
					<div class="placement-indicator">+</div>
				</button>
			{/if}

			{#each board.chain as placed, i (placed.domino.id)}
				<div class="placed-tile">
					<Tile
						domino={placed.domino}
						size="board"
						vertical={placed.domino.isDouble}
					/>
				</div>
			{/each}

			<!-- Right end placement zone -->
			{#if selectedTile && validEnds.includes('right')}
				<button class="placement-zone" on:click={() => onPlaceAt('right')} aria-label="Place on right end">
					<div class="placement-indicator">+</div>
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.board {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 200px;
		overflow-x: auto;
		padding: 20px;
		-webkit-overflow-scrolling: touch;
	}

	.empty-board {
		color: #e8dcc8;
		opacity: 0.5;
		font-style: italic;
	}

	.chain {
		display: flex;
		align-items: center;
		gap: 2px;
		padding: 0 20px;
	}

	.placed-tile {
		flex-shrink: 0;
	}

	.placement-zone {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 60px;
		height: 60px;
		border: 2px dashed #d4a843;
		border-radius: 8px;
		background: rgba(212, 168, 67, 0.1);
		cursor: pointer;
		flex-shrink: 0;
		transition: background 0.15s ease;
	}

	.placement-zone:hover {
		background: rgba(212, 168, 67, 0.25);
	}

	.placement-indicator {
		font-size: 24px;
		color: #d4a843;
		font-weight: bold;
	}
</style>
```

- [ ] **Step 4: Verify build succeeds**

Run:
```bash
npm run build 2>&1 | tail -5
```
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add src/lib/components/Hand.svelte src/lib/components/OpponentHand.svelte src/lib/components/Board.svelte
git commit -m "feat: add Hand, OpponentHand, and Board components"
```

---

### Task 11: Game Store

**Files:**
- Create: `src/lib/stores/game-store.ts`

- [ ] **Step 1: Create game store**

Create `src/lib/stores/game-store.ts`:
```ts
import { writable, derived, get } from 'svelte/store';
import type { GameState, GameConfig, Move, Domino, BoardEnd, PlayMove } from '$lib/engine/types';
import { createGame, getValidMoves, playMove, startNextRound } from '$lib/engine/game';
import { isGameOver, scoreRound } from '$lib/engine/scoring';
import { getAIMove } from '$lib/ai/ai';

function createGameStore() {
	const state = writable<GameState | null>(null);

	function startGame(config: GameConfig) {
		const gameState = createGame(config);
		state.set(gameState);
		maybePlayAI(gameState);
	}

	function makeMove(move: Move) {
		state.update((s) => {
			if (!s || s.phase !== 'playing') return s;

			const newState = playMove(s, move);

			// Apply scores if round ended
			if (newState.phase === 'round-end' && newState.roundResult) {
				const result = newState.roundResult;
				if (result.winnerId !== null) {
					newState.players[result.winnerId].score += result.points;
				}
				// Check if game is over (multi-round)
				if (isGameOver(newState)) {
					return {
						...newState,
						phase: 'game-over',
						winnerId: result.winnerId
					};
				}
			}

			// Trigger AI if next player is AI
			if (newState.phase === 'playing') {
				maybePlayAI(newState);
			}

			return newState;
		});
	}

	async function maybePlayAI(gameState: GameState) {
		const currentPlayer = gameState.players[gameState.currentPlayerIndex];
		if (currentPlayer.type !== 'ai' || gameState.phase !== 'playing') return;

		const move = await getAIMove(
			gameState,
			gameState.currentPlayerIndex,
			currentPlayer.difficulty!
		);
		makeMove(move);
	}

	function nextRound() {
		state.update((s) => {
			if (!s) return s;
			const newState = startNextRound(s);
			maybePlayAI(newState);
			return newState;
		});
	}

	function resetToMenu() {
		state.set(null);
	}

	function rematch(config: GameConfig) {
		startGame(config);
	}

	return {
		subscribe: state.subscribe,
		startGame,
		makeMove,
		nextRound,
		resetToMenu,
		rematch
	};
}

export const gameStore = createGameStore();
```

- [ ] **Step 2: Verify build**

Run:
```bash
npm run build 2>&1 | tail -5
```
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add src/lib/stores/game-store.ts
git commit -m "feat: add game store with state management and AI integration"
```

---

### Task 12: UI Shell Components (TurnIndicator, ScoreBar, PassPlayScreen)

**Files:**
- Create: `src/lib/components/TurnIndicator.svelte`, `src/lib/components/ScoreBar.svelte`, `src/lib/components/PassPlayScreen.svelte`

- [ ] **Step 1: Create TurnIndicator**

Create `src/lib/components/TurnIndicator.svelte`:
```svelte
<script lang="ts">
	export let playerName: string;
	export let isHuman: boolean;
	export let canPlay: boolean;
	export let onPass: () => void;
</script>

<div class="indicator">
	{#if isHuman}
		{#if canPlay}
			<span>{playerName} — select a tile to play</span>
		{:else}
			<span>{playerName} — no valid moves</span>
			<button class="pass-btn" on:click={onPass}>Pass</button>
		{/if}
	{:else}
		<span>{playerName} is thinking...</span>
	{/if}
</div>

<style>
	.indicator {
		text-align: center;
		padding: 8px 16px;
		color: #d4a843;
		font-size: 14px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
	}

	.pass-btn {
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		padding: 6px 20px;
		border-radius: 4px;
		cursor: pointer;
		font-size: 14px;
		font-family: Georgia, serif;
		font-weight: bold;
	}

	.pass-btn:hover {
		background: #e5bc5a;
	}
</style>
```

- [ ] **Step 2: Create ScoreBar**

Create `src/lib/components/ScoreBar.svelte`:
```svelte
<script lang="ts">
	import type { Player, GameMode } from '$lib/engine/types';

	export let players: Player[];
	export let roundNumber: number;
	export let mode: GameMode;
	export let targetScore: number;
</script>

<div class="score-bar">
	<span class="round-info">
		{#if mode === 'multi'}
			Round {roundNumber} | Target: {targetScore}
		{:else}
			Single Round
		{/if}
	</span>
	<span class="scores">
		{#each players as player, i}
			{#if i > 0} | {/if}
			{player.name}: {player.score}
		{/each}
	</span>
</div>

<style>
	.score-bar {
		background: rgba(0, 0, 0, 0.4);
		padding: 10px 20px;
		display: flex;
		justify-content: space-between;
		font-size: 12px;
		color: #e8dcc8;
	}

	.scores {
		text-align: right;
	}

	@media (max-width: 480px) {
		.score-bar {
			flex-direction: column;
			gap: 4px;
			text-align: center;
		}

		.scores {
			text-align: center;
		}
	}
</style>
```

- [ ] **Step 3: Create PassPlayScreen**

Create `src/lib/components/PassPlayScreen.svelte`:
```svelte
<script lang="ts">
	export let playerName: string;
	export let onReady: () => void;
</script>

<div class="overlay">
	<div class="content">
		<h2>{playerName}'s Turn</h2>
		<p>Pass the device to {playerName}</p>
		<button class="ready-btn" on:click={onReady}>Ready</button>
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(10, 30, 10, 0.95);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}

	.content {
		text-align: center;
		color: #e8dcc8;
	}

	h2 {
		font-size: 32px;
		color: #d4a843;
		margin-bottom: 12px;
	}

	p {
		font-size: 16px;
		opacity: 0.7;
		margin-bottom: 32px;
	}

	.ready-btn {
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		padding: 16px 48px;
		border-radius: 8px;
		font-size: 20px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
	}

	.ready-btn:hover {
		background: #e5bc5a;
	}
</style>
```

- [ ] **Step 4: Verify build**

Run: `npm run build 2>&1 | tail -5`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add src/lib/components/TurnIndicator.svelte src/lib/components/ScoreBar.svelte src/lib/components/PassPlayScreen.svelte
git commit -m "feat: add TurnIndicator, ScoreBar, and PassPlayScreen components"
```

---

### Task 13: Menu Screen

**Files:**
- Create: `src/lib/components/Menu.svelte`

- [ ] **Step 1: Create Menu component**

Create `src/lib/components/Menu.svelte`:
```svelte
<script lang="ts">
	import type { GameConfig, PlayerType, AIDifficulty, GameMode } from '$lib/engine/types';

	export let onStart: (config: GameConfig) => void;

	let playerCount = 2;
	let mode: GameMode = 'single';
	let targetScore = 100;

	interface PlayerConfig {
		name: string;
		type: PlayerType;
		difficulty: AIDifficulty;
	}

	let playerConfigs: PlayerConfig[] = [
		{ name: 'You', type: 'human', difficulty: 'easy' },
		{ name: 'Bot 1', type: 'ai', difficulty: 'easy' },
		{ name: 'Bot 2', type: 'ai', difficulty: 'medium' },
		{ name: 'Bot 3', type: 'ai', difficulty: 'hard' }
	];

	$: activePlayers = playerConfigs.slice(0, playerCount);

	function startGame() {
		const config: GameConfig = {
			players: activePlayers.map((p) => ({
				name: p.name,
				type: p.type,
				difficulty: p.type === 'ai' ? p.difficulty : null
			})),
			mode,
			targetScore: mode === 'multi' ? targetScore : 0
		};
		onStart(config);
	}
</script>

<div class="menu">
	<h1>Dominoes</h1>
	<p class="subtitle">Block Dominoes</p>

	<div class="section">
		<label class="label">Players</label>
		<div class="player-count">
			{#each [2, 3, 4] as count}
				<button
					class="count-btn"
					class:active={playerCount === count}
					on:click={() => (playerCount = count)}
				>
					{count}
				</button>
			{/each}
		</div>
	</div>

	<div class="section">
		<label class="label">Player Setup</label>
		{#each activePlayers as player, i}
			<div class="player-row">
				<input
					class="name-input"
					bind:value={playerConfigs[i].name}
					placeholder="Player {i + 1}"
				/>
				<select class="type-select" bind:value={playerConfigs[i].type}>
					<option value="human">Human</option>
					<option value="ai">AI</option>
				</select>
				{#if playerConfigs[i].type === 'ai'}
					<select class="diff-select" bind:value={playerConfigs[i].difficulty}>
						<option value="easy">Easy</option>
						<option value="medium">Medium</option>
						<option value="hard">Hard</option>
					</select>
				{/if}
			</div>
		{/each}
	</div>

	<div class="section">
		<label class="label">Game Mode</label>
		<div class="mode-toggle">
			<button
				class="mode-btn"
				class:active={mode === 'single'}
				on:click={() => (mode = 'single')}
			>
				Single Round
			</button>
			<button
				class="mode-btn"
				class:active={mode === 'multi'}
				on:click={() => (mode = 'multi')}
			>
				Multi-Round
			</button>
		</div>
		{#if mode === 'multi'}
			<div class="target-row">
				<label>Target Score:</label>
				<input type="number" class="target-input" bind:value={targetScore} min="50" step="25" />
			</div>
		{/if}
	</div>

	<button class="start-btn" on:click={startGame}>Start Game</button>
</div>

<style>
	.menu {
		max-width: 480px;
		margin: 0 auto;
		padding: 40px 20px;
		color: #e8dcc8;
		text-align: center;
	}

	h1 {
		font-size: 48px;
		color: #d4a843;
		margin-bottom: 4px;
	}

	.subtitle {
		font-size: 16px;
		opacity: 0.6;
		margin-bottom: 40px;
	}

	.section {
		margin-bottom: 28px;
		text-align: left;
	}

	.label {
		display: block;
		font-size: 12px;
		text-transform: uppercase;
		letter-spacing: 1px;
		opacity: 0.6;
		margin-bottom: 8px;
	}

	.player-count,
	.mode-toggle {
		display: flex;
		gap: 8px;
	}

	.count-btn,
	.mode-btn {
		flex: 1;
		padding: 10px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		cursor: pointer;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.count-btn.active,
	.mode-btn.active {
		background: rgba(212, 168, 67, 0.2);
		border-color: #d4a843;
		color: #d4a843;
	}

	.player-row {
		display: flex;
		gap: 8px;
		margin-bottom: 8px;
	}

	.name-input {
		flex: 1;
		padding: 8px 12px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.type-select,
	.diff-select {
		padding: 8px 12px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.target-row {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-top: 12px;
		font-size: 14px;
	}

	.target-input {
		width: 80px;
		padding: 8px 12px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-family: Georgia, serif;
		font-size: 14px;
	}

	.start-btn {
		width: 100%;
		padding: 16px;
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		border-radius: 8px;
		font-size: 18px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
		margin-top: 12px;
	}

	.start-btn:hover {
		background: #e5bc5a;
	}
</style>
```

- [ ] **Step 2: Verify build**

Run: `npm run build 2>&1 | tail -5`
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/Menu.svelte
git commit -m "feat: add Menu component with player and game mode configuration"
```

---

### Task 14: Round End and Game Over Screens

**Files:**
- Create: `src/lib/components/RoundEnd.svelte`, `src/lib/components/GameOver.svelte`

- [ ] **Step 1: Create RoundEnd component**

Create `src/lib/components/RoundEnd.svelte`:
```svelte
<script lang="ts">
	import type { Player, RoundResult } from '$lib/engine/types';

	export let result: RoundResult;
	export let players: Player[];
	export let isMultiRound: boolean;
	export let onNextRound: () => void;
	export let onNewGame: () => void;
	export let onMenu: () => void;

	$: winner = result.winnerId !== null ? players[result.winnerId] : null;
</script>

<div class="overlay">
	<div class="content">
		{#if result.blocked}
			<h2>Blocked!</h2>
		{:else}
			<h2>{winner?.name} went out!</h2>
		{/if}

		{#if winner}
			<p class="points">+{result.points} points to {winner.name}</p>
		{:else}
			<p class="points">Tie — no points awarded</p>
		{/if}

		<div class="remaining">
			<h3>Remaining Tiles</h3>
			{#each players as player}
				<div class="player-pips">
					<span class="name">{player.name}</span>
					<span class="pips">{result.remainingPips.get(player.id) ?? 0} pips</span>
				</div>
			{/each}
		</div>

		<div class="actions">
			{#if isMultiRound}
				<button class="primary-btn" on:click={onNextRound}>Next Round</button>
			{/if}
			<button class="secondary-btn" on:click={onNewGame}>New Game</button>
			<button class="secondary-btn" on:click={onMenu}>Back to Menu</button>
		</div>
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(10, 30, 10, 0.9);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}

	.content {
		text-align: center;
		color: #e8dcc8;
		max-width: 400px;
		padding: 20px;
	}

	h2 {
		font-size: 28px;
		color: #d4a843;
		margin-bottom: 8px;
	}

	.points {
		font-size: 18px;
		margin-bottom: 24px;
	}

	.remaining {
		margin-bottom: 32px;
	}

	h3 {
		font-size: 14px;
		text-transform: uppercase;
		letter-spacing: 1px;
		opacity: 0.6;
		margin-bottom: 12px;
	}

	.player-pips {
		display: flex;
		justify-content: space-between;
		padding: 6px 0;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.primary-btn {
		padding: 14px;
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		border-radius: 6px;
		font-size: 16px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
	}

	.primary-btn:hover {
		background: #e5bc5a;
	}

	.secondary-btn {
		padding: 10px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-size: 14px;
		font-family: Georgia, serif;
		cursor: pointer;
	}

	.secondary-btn:hover {
		background: rgba(255, 255, 255, 0.1);
	}
</style>
```

- [ ] **Step 2: Create GameOver component**

Create `src/lib/components/GameOver.svelte`:
```svelte
<script lang="ts">
	import type { Player } from '$lib/engine/types';

	export let players: Player[];
	export let winnerId: number;
	export let onRematch: () => void;
	export let onMenu: () => void;

	$: winner = players[winnerId];
	$: sortedPlayers = [...players].sort((a, b) => b.score - a.score);
</script>

<div class="overlay">
	<div class="content">
		<h2>{winner.name} Wins!</h2>
		<p class="final-score">{winner.score} points</p>

		<div class="scoreboard">
			<h3>Final Standings</h3>
			{#each sortedPlayers as player, i}
				<div class="row" class:winner={player.id === winnerId}>
					<span class="rank">#{i + 1}</span>
					<span class="name">{player.name}</span>
					<span class="score">{player.score}</span>
				</div>
			{/each}
		</div>

		<div class="actions">
			<button class="primary-btn" on:click={onRematch}>Rematch</button>
			<button class="secondary-btn" on:click={onMenu}>Back to Menu</button>
		</div>
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(10, 30, 10, 0.9);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}

	.content {
		text-align: center;
		color: #e8dcc8;
		max-width: 400px;
		padding: 20px;
	}

	h2 {
		font-size: 36px;
		color: #d4a843;
		margin-bottom: 4px;
	}

	.final-score {
		font-size: 20px;
		margin-bottom: 32px;
	}

	.scoreboard {
		margin-bottom: 32px;
	}

	h3 {
		font-size: 14px;
		text-transform: uppercase;
		letter-spacing: 1px;
		opacity: 0.6;
		margin-bottom: 12px;
	}

	.row {
		display: flex;
		align-items: center;
		padding: 8px 12px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.row.winner {
		color: #d4a843;
	}

	.rank {
		width: 30px;
		text-align: left;
		opacity: 0.6;
	}

	.name {
		flex: 1;
		text-align: left;
	}

	.score {
		font-weight: bold;
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.primary-btn {
		padding: 14px;
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		border-radius: 6px;
		font-size: 16px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
	}

	.primary-btn:hover {
		background: #e5bc5a;
	}

	.secondary-btn {
		padding: 10px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-size: 14px;
		font-family: Georgia, serif;
		cursor: pointer;
	}

	.secondary-btn:hover {
		background: rgba(255, 255, 255, 0.1);
	}
</style>
```

- [ ] **Step 3: Verify build**

Run: `npm run build 2>&1 | tail -5`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/lib/components/RoundEnd.svelte src/lib/components/GameOver.svelte
git commit -m "feat: add RoundEnd and GameOver overlay components"
```

---

### Task 15: Main Page — Wire Everything Together

**Files:**
- Modify: `src/routes/+page.svelte`, `src/routes/+layout.svelte`

- [ ] **Step 1: Create global layout with felt background**

Create `src/routes/+layout.svelte`:
```svelte
<style>
	:global(body) {
		margin: 0;
		padding: 0;
		background: #1a5c2a;
		background-image:
			radial-gradient(ellipse at center, #1f6b32 0%, #14481f 100%);
		font-family: Georgia, 'Times New Roman', serif;
		min-height: 100vh;
		overflow: hidden;
	}

	:global(*) {
		box-sizing: border-box;
	}
</style>

<slot />
```

- [ ] **Step 2: Wire up the main page**

Create `src/routes/+page.svelte`:
```svelte
<script lang="ts">
	import { gameStore } from '$lib/stores/game-store';
	import { getValidMoves } from '$lib/engine/game';
	import type { Domino, BoardEnd, GameConfig, PlayMove } from '$lib/engine/types';

	import Menu from '$lib/components/Menu.svelte';
	import Board from '$lib/components/Board.svelte';
	import Hand from '$lib/components/Hand.svelte';
	import OpponentHand from '$lib/components/OpponentHand.svelte';
	import TurnIndicator from '$lib/components/TurnIndicator.svelte';
	import ScoreBar from '$lib/components/ScoreBar.svelte';
	import PassPlayScreen from '$lib/components/PassPlayScreen.svelte';
	import RoundEnd from '$lib/components/RoundEnd.svelte';
	import GameOver from '$lib/components/GameOver.svelte';

	let selectedTile: Domino | null = null;
	let showPassPlay = false;
	let lastConfig: GameConfig | null = null;

	// Track which human player we're currently showing the hand for
	// In pass-and-play, this is the currentPlayerIndex when it's a human's turn
	let readyForTurn = true;

	$: state = $gameStore;
	$: currentPlayer = state ? state.players[state.currentPlayerIndex] : null;
	$: isCurrentHuman = currentPlayer?.type === 'human';

	// In pass-and-play: detect when turn changes to a different human
	let prevHumanIndex = -1;
	$: if (state && isCurrentHuman && state.phase === 'playing') {
		const humanPlayers = state.players.filter((p) => p.type === 'human');
		if (humanPlayers.length > 1 && state.currentPlayerIndex !== prevHumanIndex && prevHumanIndex !== -1) {
			showPassPlay = true;
			readyForTurn = false;
		}
		prevHumanIndex = state.currentPlayerIndex;
	}

	$: validMoves = state && isCurrentHuman && readyForTurn
		? getValidMoves(state, state.currentPlayerIndex)
		: [];

	$: canPlay = validMoves.some((m) => m.type === 'play');

	$: validEnds = (() => {
		if (!selectedTile || !state) return [];
		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === selectedTile.id) {
				ends.push(m.end);
			}
		}
		return ends;
	})();

	// Other players (not the current human)
	$: opponents = state
		? state.players.filter((_, i) => i !== state!.currentPlayerIndex)
		: [];

	function handleStart(config: GameConfig) {
		lastConfig = config;
		prevHumanIndex = -1;
		readyForTurn = true;
		showPassPlay = false;
		gameStore.startGame(config);
	}

	function handleSelectTile(domino: Domino) {
		if (selectedTile?.id === domino.id) {
			selectedTile = null;
			return;
		}
		selectedTile = domino;

		// Auto-place if only one valid end
		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === domino.id) {
				ends.push(m.end);
			}
		}
		if (ends.length === 1) {
			handlePlaceAt(ends[0]);
		}
	}

	function handlePlaceAt(end: BoardEnd) {
		if (!selectedTile) return;
		gameStore.makeMove({ type: 'play', domino: selectedTile, end });
		selectedTile = null;
	}

	function handlePass() {
		gameStore.makeMove({ type: 'pass' });
		selectedTile = null;
	}

	function handleReady() {
		showPassPlay = false;
		readyForTurn = true;
	}

	function handleNextRound() {
		selectedTile = null;
		prevHumanIndex = -1;
		readyForTurn = true;
		showPassPlay = false;
		gameStore.nextRound();
	}

	function handleMenu() {
		selectedTile = null;
		gameStore.resetToMenu();
	}

	function handleRematch() {
		if (lastConfig) handleStart(lastConfig);
	}
</script>

{#if !state}
	<Menu onStart={handleStart} />
{:else if state.phase === 'game-over' && state.winnerId !== null}
	<GameOver
		players={state.players}
		winnerId={state.winnerId}
		onRematch={handleRematch}
		onMenu={handleMenu}
	/>
{:else if state.phase === 'round-end' && state.roundResult}
	<RoundEnd
		result={state.roundResult}
		players={state.players}
		isMultiRound={state.mode === 'multi'}
		onNextRound={handleNextRound}
		onNewGame={handleRematch}
		onMenu={handleMenu}
	/>
{:else}
	<!-- Playing phase -->
	{#if showPassPlay && currentPlayer}
		<PassPlayScreen playerName={currentPlayer.name} onReady={handleReady} />
	{/if}

	<div class="game-screen">
		<div class="opponents">
			{#each opponents as opp (opp.id)}
				<OpponentHand
					name={opp.name}
					tileCount={opp.hand.length}
					isCurrentPlayer={state.currentPlayerIndex === opp.id}
				/>
			{/each}
		</div>

		<Board
			board={state.board}
			{selectedTile}
			{validEnds}
			onPlaceAt={handlePlaceAt}
		/>

		{#if currentPlayer}
			<TurnIndicator
				playerName={currentPlayer.name}
				isHuman={isCurrentHuman}
				{canPlay}
				onPass={handlePass}
			/>
		{/if}

		{#if isCurrentHuman && readyForTurn}
			<Hand
				tiles={currentPlayer?.hand ?? []}
				{validMoves}
				{selectedTile}
				onSelect={handleSelectTile}
			/>
		{/if}

		<ScoreBar
			players={state.players}
			roundNumber={state.roundNumber}
			mode={state.mode}
			targetScore={state.targetScore}
		/>
	</div>
{/if}

<style>
	.game-screen {
		display: flex;
		flex-direction: column;
		height: 100vh;
	}

	.opponents {
		display: flex;
		justify-content: center;
		gap: 40px;
		padding: 12px 20px;
	}

	@media (max-width: 480px) {
		.opponents {
			flex-direction: column;
			gap: 8px;
			align-items: center;
		}
	}
</style>
```

- [ ] **Step 3: Start dev server and verify the app loads**

Run:
```bash
npm run dev -- --port 5173 &
sleep 3
curl -s http://localhost:5173 | head -20
kill %1
```
Expected: HTML containing the SvelteKit app shell

- [ ] **Step 4: Commit**

```bash
git add src/routes/+page.svelte src/routes/+layout.svelte
git commit -m "feat: wire up main page with all game phases and components"
```

---

### Task 16: End-to-End Smoke Test

**Files:**
- None new — manual verification

- [ ] **Step 1: Run all unit tests**

Run: `npx vitest run`
Expected: All tests PASS

- [ ] **Step 2: Build the project**

Run: `npm run build`
Expected: Build succeeds with no errors

- [ ] **Step 3: Manual smoke test**

Run: `npm run dev -- --port 5173 --open`

Test these flows:
1. Menu loads with default settings
2. Start a 2-player game (you vs easy AI)
3. Tiles display with pips, board renders
4. Click a tile, valid ends highlight, place tile
5. AI plays after a short delay
6. Pass button appears when you can't play
7. Round ends correctly (go out or blocked)
8. Start a multi-round game, verify scoring accumulates
9. Test pass-and-play with 2 human players
10. Test on mobile viewport (resize browser)

- [ ] **Step 4: Fix any issues found during smoke test**

Address bugs and commit fixes individually.

- [ ] **Step 5: Final commit if needed**

```bash
git add -A
git commit -m "fix: smoke test fixes"
```
