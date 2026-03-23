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
