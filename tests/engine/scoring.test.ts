import { describe, it, expect } from 'vitest';
import { scoreRound, isGameOver } from '$lib/engine/scoring';
import { createDomino } from '$lib/engine/types';
import type { GameState } from '$lib/engine/types';

function makeScoreState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{
				id: 0, name: 'Alice', type: 'human', difficulty: null,
				hand: [], // went out
				score: 0
			},
			{
				id: 1, name: 'Bob', type: 'ai', difficulty: 'easy',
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
		boneyard: [],
		variant: 'block',
		...overrides
	};
}

describe('scoreRound', () => {
	it('winner gets sum of opponents remaining pips when going out', () => {
		const state = makeScoreState();
		const result = scoreRound(state, 0);
		expect(result.winnerId).toBe(0);
		expect(result.points).toBe(20);
		expect(result.blocked).toBe(false);
	});

	it('blocked: lowest pip count wins', () => {
		const state = makeScoreState({
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [createDomino(1, 2)], score: 0 },
				{ id: 1, name: 'Bob', type: 'ai', difficulty: 'easy', hand: [createDomino(5, 6)], score: 0 }
			]
		});
		const result = scoreRound(state, null);
		expect(result.winnerId).toBe(0);
		expect(result.points).toBe(11);
		expect(result.blocked).toBe(true);
	});

	it('blocked tie: no points awarded', () => {
		const state = makeScoreState({
			players: [
				{ id: 0, name: 'Alice', type: 'human', difficulty: null, hand: [createDomino(2, 3)], score: 0 },
				{ id: 1, name: 'Bob', type: 'ai', difficulty: 'easy', hand: [createDomino(1, 4)], score: 0 }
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
			mode: 'multi',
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
