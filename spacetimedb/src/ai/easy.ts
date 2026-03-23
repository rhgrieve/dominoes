import type { GameState, Move } from '@domino/engine';
import { getValidMoves } from '@domino/engine';

export function easyStrategy(state: GameState, playerIndex: number, randomFn: () => number): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m: Move) => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	const index = (randomFn() * playMoves.length) | 0; // bitwise floor
	return playMoves[index];
}
