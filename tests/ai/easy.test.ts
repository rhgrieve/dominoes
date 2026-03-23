import { describe, it, expect } from 'vitest';
import { easyStrategy } from '$lib/ai/easy';
import { createDomino } from '$lib/engine/types';
import type { GameState } from '$lib/engine/types';

function makeAIState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [createDomino(1, 2)], score: 0 },
			{ id: 1, name: 'Bot', type: 'ai', difficulty: 'easy',
				hand: [createDomino(3, 5), createDomino(5, 6), createDomino(0, 1)], score: 0 }
		],
		board: {
			chain: [{ domino: createDomino(4, 5), exposedEnd: 4, end: 'left' }],
			leftEnd: 4, rightEnd: 5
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

describe('easyStrategy', () => {
	it('returns a valid play move', () => {
		const state = makeAIState();
		const move = easyStrategy(state, 1);
		expect(move.type).toBe('play');
		if (move.type === 'play') {
			const matchesLeft = move.domino.high === 4 || move.domino.low === 4;
			const matchesRight = move.domino.high === 5 || move.domino.low === 5;
			expect(matchesLeft || matchesRight).toBe(true);
		}
	});

	it('returns pass when no valid moves', () => {
		const state = makeAIState({
			board: {
				chain: [{ domino: createDomino(0, 0), exposedEnd: 0, end: 'left' }],
				leftEnd: 0, rightEnd: 0
			},
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [], score: 0 },
				{ id: 1, name: 'Bot', type: 'ai', difficulty: 'easy',
					hand: [createDomino(2, 3), createDomino(4, 5)], score: 0 }
			]
		});
		const move = easyStrategy(state, 1);
		expect(move.type).toBe('pass');
	});
});
