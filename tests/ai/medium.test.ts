import { describe, it, expect } from 'vitest';
import { mediumStrategy } from '$lib/ai/medium';
import { createDomino } from '$lib/engine/types';
import type { GameState } from '$lib/engine/types';

function makeState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
			{ id: 1, name: 'Bot', type: 'ai', difficulty: 'medium',
				hand: [createDomino(1, 2), createDomino(5, 6)], score: 0 }
		],
		board: {
			chain: [{ domino: createDomino(1, 6), exposedEnd: 1, end: 'left' }],
			leftEnd: 1, rightEnd: 6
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

describe('mediumStrategy', () => {
	it('prefers higher pip tiles', () => {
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
				leftEnd: 0, rightEnd: 0
			},
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
				{ id: 1, name: 'Bot', type: 'ai', difficulty: 'medium', hand: [createDomino(2, 3)], score: 0 }
			]
		});
		const move = mediumStrategy(state, 1);
		expect(move.type).toBe('pass');
	});
});
