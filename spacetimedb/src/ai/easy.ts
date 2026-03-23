import type { GameState, Move } from '@domino/engine';
import { getValidMoves } from '@domino/engine';

// `randomFn` should be ctx.random (SpacetimeDB PRNG) or Math.random for client-side previews.
export function easyStrategy(state: GameState, playerIndex: number, randomFn: () => number = Math.random): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m) => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	return playMoves[Math.floor(randomFn() * playMoves.length)];
}
