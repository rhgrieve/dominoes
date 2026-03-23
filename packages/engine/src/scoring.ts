import type { GameState, RoundResult } from './types';

export function scoreRound(state: GameState, wentOutPlayerId: number | null): RoundResult {
	const remainingPips = new Map<number, number>();

	for (const player of state.players) {
		const pips = player.hand.reduce((sum, d) => sum + d.pipSum, 0);
		remainingPips.set(player.id, pips);
	}

	if (wentOutPlayerId !== null) {
		let points = 0;
		for (const [id, pips] of remainingPips) {
			if (id !== wentOutPlayerId) points += pips;
		}
		return { winnerId: wentOutPlayerId, points, remainingPips, blocked: false };
	}

	let minPips = Infinity;
	let minPlayerId = -1;
	let tie = false;

	for (const [id, pips] of remainingPips) {
		if (pips < minPips) {
			minPips = pips;
			minPlayerId = id;
			tie = false;
		} else if (pips === minPips) {
			tie = true;
		}
	}

	if (tie) {
		return { winnerId: null, points: 0, remainingPips, blocked: true };
	}

	let points = 0;
	for (const [id, pips] of remainingPips) {
		if (id !== minPlayerId) points += pips;
	}

	return { winnerId: minPlayerId, points, remainingPips, blocked: true };
}

export function isGameOver(state: GameState): boolean {
	if (state.mode === 'single') return false;
	return state.players.some((p) => p.score >= state.targetScore);
}
