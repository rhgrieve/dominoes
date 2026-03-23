import type { AIDifficulty, GameState, Move } from '$lib/engine/types';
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

export async function getAIMove(
	state: GameState,
	playerIndex: number,
	difficulty: AIDifficulty
): Promise<Move> {
	const [min, max] = delays[difficulty];
	const delay = min + Math.random() * (max - min);
	await new Promise((r) => setTimeout(r, delay));

	return strategies[difficulty](state, playerIndex);
}
