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
