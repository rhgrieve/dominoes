import { describe, it, expect } from 'vitest';
import { hardStrategy } from '$lib/ai/hard';
import { createDomino } from '$lib/engine/types';
import type { GameState, PlacedTile } from '$lib/engine/types';

function makeState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [createDomino(3, 4)], score: 0 },
			{ id: 1, name: 'Bot', type: 'ai', difficulty: 'hard',
				hand: [createDomino(2, 5), createDomino(3, 6), createDomino(5, 5)], score: 0 }
		],
		board: {
			chain: [{ domino: createDomino(2, 3), exposedEnd: 2, end: 'left' }],
			leftEnd: 2, rightEnd: 3
		},
		currentPlayerIndex: 1,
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

describe('hardStrategy', () => {
	it('returns a valid move', () => {
		const state = makeState();
		const move = hardStrategy(state, 1);
		expect(move.type).toBe('play');
	});

	it('blocks opponent by playing suit they passed on', () => {
		const chain: PlacedTile[] = [
			{ domino: createDomino(4, 5), exposedEnd: 4, end: 'left' },
			{ domino: createDomino(5, 6), exposedEnd: 6, end: 'right' }
		];
		const state = makeState({
			board: { chain, leftEnd: 4, rightEnd: 6 },
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [createDomino(1, 1)], score: 0 },
				{ id: 1, name: 'Bot', type: 'ai', difficulty: 'hard',
					hand: [createDomino(4, 6), createDomino(1, 6)], score: 0 }
			]
		});
		const move = hardStrategy(state, 1);
		expect(move.type).toBe('play');
	});

	it('returns pass when no valid moves', () => {
		const state = makeState({
			board: {
				chain: [{ domino: createDomino(0, 0), exposedEnd: 0, end: 'left' }],
				leftEnd: 0, rightEnd: 0
			},
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
				{ id: 1, name: 'Bot', type: 'ai', difficulty: 'hard', hand: [createDomino(2, 3)], score: 0 }
			]
		});
		const move = hardStrategy(state, 1);
		expect(move.type).toBe('pass');
	});
});
