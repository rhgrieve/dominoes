import type { GameState, Move, PlayMove } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/moves';

export function mediumStrategy(state: GameState, playerIndex: number): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m): m is PlayMove => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	const scored = playMoves.map((move) => ({
		move,
		score: scoreMoveHeuristic(state, playerIndex, move)
	}));

	scored.sort((a, b) => b.score - a.score);
	return scored[0].move;
}

function scoreMoveHeuristic(state: GameState, playerIndex: number, move: PlayMove): number {
	let score = 0;
	const hand = state.players[playerIndex].hand;

	score += move.domino.pipSum * 2;

	const { leftEnd, rightEnd } = state.board;
	const matchingEnd = move.end === 'left' ? leftEnd : rightEnd;
	const otherPip = move.domino.high === matchingEnd ? move.domino.low : move.domino.high;

	const remainingHand = hand.filter((d) => d.id !== move.domino.id);
	const futureMatches = remainingHand.filter(
		(d) => d.high === otherPip || d.low === otherPip
	).length;
	score += futureMatches * 3;

	const exposedPip = move.domino.high === matchingEnd ? move.domino.low : move.domino.high;
	const suitCount = hand.filter(
		(d) => d.high === exposedPip || d.low === exposedPip
	).length;
	if (suitCount <= 1) {
		score -= 2;
	}

	return score;
}
