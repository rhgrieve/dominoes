import type { Domino, GameState, Move, PlayMove } from './types';

function dominoMatchesEnd(domino: Domino, end: number): boolean {
	return domino.high === end || domino.low === end;
}

/**
 * Returns all play moves available for a player (tile + end combinations).
 * Does not include pass or draw — those are game-level decisions.
 */
export function getPlayMoves(state: GameState, playerIndex: number): PlayMove[] {
	const player = state.players[playerIndex];
	const { leftEnd, rightEnd } = state.board;

	// Empty board: any tile can be played
	if (leftEnd === null || rightEnd === null) {
		return player.hand.map((domino) => ({
			type: 'play' as const, domino, end: 'left' as const
		}));
	}

	const moves: PlayMove[] = [];

	for (const domino of player.hand) {
		if (dominoMatchesEnd(domino, leftEnd)) {
			moves.push({ type: 'play', domino, end: 'left' });
		}
		if (dominoMatchesEnd(domino, rightEnd) && leftEnd !== rightEnd) {
			moves.push({ type: 'play', domino, end: 'right' });
		}
		if (leftEnd === rightEnd && dominoMatchesEnd(domino, leftEnd)) {
			moves.push({ type: 'play', domino, end: 'right' });
		}
	}

	return moves;
}

/**
 * Returns all valid moves for a player, including pass/draw based on variant.
 */
export function getValidMoves(state: GameState, playerIndex: number): Move[] {
	const playMoves = getPlayMoves(state, playerIndex);

	if (playMoves.length > 0) {
		return playMoves;
	}

	// No play moves available
	if (state.variant === 'draw' && state.boneyard.length > 0) {
		return [{ type: 'draw' }];
	}

	return [{ type: 'pass' }];
}
