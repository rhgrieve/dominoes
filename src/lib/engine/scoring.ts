import type { GameState, RoundResult } from './types';

export function scoreRound(_state: GameState, _wentOutPlayerId: number | null): RoundResult {
	return {
		winnerId: _wentOutPlayerId,
		points: 0,
		remainingPips: new Map(),
		blocked: _wentOutPlayerId === null
	};
}

export function isGameOver(_state: GameState): boolean {
	return false;
}
