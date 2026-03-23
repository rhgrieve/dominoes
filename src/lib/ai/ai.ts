import type { AIDifficulty, GameState, Move } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/moves';
import { playMove } from '$lib/engine/game';
import { easyStrategy } from './easy';
import { mediumStrategy } from './medium';
import { hardStrategy } from './hard';

const strategies: Record<AIDifficulty, (state: GameState, playerIndex: number) => Move> = {
	easy: easyStrategy,
	medium: mediumStrategy,
	hard: hardStrategy
};

const delays: Record<AIDifficulty, [number, number]> = {
	easy: [300, 500],
	medium: [400, 600],
	hard: [500, 800]
};

/**
 * Get the AI's move. In draw mode, this may involve drawing tiles first
 * (handled internally), then returning the final play or pass move.
 */
export async function getAIMove(
	state: GameState,
	playerIndex: number,
	difficulty: AIDifficulty
): Promise<{ move: Move; stateAfterDraws: GameState }> {
	const [min, max] = delays[difficulty];
	const delay = min + Math.random() * (max - min);
	await new Promise((r) => setTimeout(r, delay));

	// In draw mode, draw tiles until we can play (or boneyard is empty)
	let currentState = state;
	if (state.variant === 'draw') {
		while (true) {
			const moves = getValidMoves(currentState, playerIndex);
			const hasPlay = moves.some((m) => m.type === 'play');
			if (hasPlay || !moves.some((m) => m.type === 'draw')) break;
			// Draw a tile
			currentState = playMove(currentState, { type: 'draw' });
		}
	}

	const move = strategies[difficulty](currentState, playerIndex);
	return { move, stateAfterDraws: currentState };
}
