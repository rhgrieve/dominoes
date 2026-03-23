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
	targetScore: 100,
	variant: 'block'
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

function makeTestState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{
				id: 0, name: 'Alice', type: 'human', difficulty: null,
				hand: [createDomino(3, 5), createDomino(5, 6), createDomino(1, 2)],
				score: 0
			},
			{
				id: 1, name: 'Bob', type: 'ai', difficulty: 'easy',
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
		boneyard: [],
		variant: 'block',
		...overrides
	};
}

describe('getValidMoves', () => {
	it('all tiles are valid on empty board', () => {
		const state = makeTestState();
		const moves = getValidMoves(state, 0);
		const playMoves = moves.filter((m) => m.type === 'play');
		expect(playMoves).toHaveLength(3);
	});

	it('only matching tiles are valid on non-empty board', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 4), exposedEnd: 3, end: 'left' }],
				leftEnd: 3, rightEnd: 4
			}
		});
		const moves = getValidMoves(state, 0);
		const playMoves = moves.filter((m) => m.type === 'play');
		expect(playMoves).toHaveLength(1);
		expect(playMoves[0].type === 'play' && playMoves[0].domino.id).toBe('3-5');
	});

	it('returns pass move when no tiles match', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(0, 0), exposedEnd: 0, end: 'left' }],
				leftEnd: 0, rightEnd: 0
			}
		});
		const moves = getValidMoves(state, 0);
		expect(moves).toHaveLength(1);
		expect(moves[0].type).toBe('pass');
	});

	it('tile matching both ends gives two move options', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 6), exposedEnd: 3, end: 'left' }],
				leftEnd: 3, rightEnd: 6
			}
		});
		const moves = getValidMoves(state, 0);
		const playMoves = moves.filter((m) => m.type === 'play');
		expect(playMoves).toHaveLength(2);
	});
});

describe('playMove', () => {
	it('places tile on empty board', () => {
		const state = makeTestState();
		const newState = playMove(state, { type: 'play', domino: createDomino(3, 5), end: 'left' });
		expect(newState.board.chain).toHaveLength(1);
		expect(newState.board.leftEnd).toBe(3);
		expect(newState.board.rightEnd).toBe(5);
	});

	it('removes tile from player hand', () => {
		const state = makeTestState();
		const newState = playMove(state, { type: 'play', domino: createDomino(3, 5), end: 'left' });
		expect(newState.players[0].hand).toHaveLength(2);
		expect(newState.players[0].hand.find((d) => d.id === '3-5')).toBeUndefined();
	});

	it('advances to next player', () => {
		const state = makeTestState();
		const newState = playMove(state, { type: 'play', domino: createDomino(3, 5), end: 'left' });
		expect(newState.currentPlayerIndex).toBe(1);
	});

	it('wraps player index around', () => {
		const state = makeTestState({ currentPlayerIndex: 1 });
		const newState = playMove(state, { type: 'play', domino: createDomino(2, 4), end: 'left' });
		expect(newState.currentPlayerIndex).toBe(0);
	});

	it('extends board on left end', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 5), exposedEnd: 3, end: 'left' }],
				leftEnd: 3, rightEnd: 5
			}
		});
		const newState = playMove(state, { type: 'play', domino: createDomino(1, 3), end: 'left' });
		expect(newState.board.leftEnd).toBe(1);
		expect(newState.board.rightEnd).toBe(5);
	});

	it('extends board on right end', () => {
		const state = makeTestState({
			board: {
				chain: [{ domino: createDomino(3, 5), exposedEnd: 3, end: 'left' }],
				leftEnd: 3, rightEnd: 5
			}
		});
		const newState = playMove(state, { type: 'play', domino: createDomino(5, 6), end: 'right' });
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
		const newState = playMove(state, { type: 'play', domino: createDomino(3, 5), end: 'left' });
		expect(newState.consecutivePasses).toBe(0);
	});

	it('sets phase to round-end when player goes out', () => {
		const stateWithOneTile: GameState = {
			...makeTestState(),
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [createDomino(3, 5)], score: 0 },
				{ id: 1, name: 'Bob', type: 'ai', difficulty: 'easy', hand: [createDomino(2, 4)], score: 0 }
			]
		};
		const newState = playMove(stateWithOneTile, { type: 'play', domino: createDomino(3, 5), end: 'left' });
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
		const state = makeTestState({ consecutivePasses: 2 });
		expect(isBlocked(state)).toBe(true);
	});
});
