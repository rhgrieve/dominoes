import type { GameState, Move } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/moves';

export function easyStrategy(state: GameState, playerIndex: number): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m) => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	return playMoves[Math.floor(Math.random() * playMoves.length)];
}
