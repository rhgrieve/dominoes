import type { GameState, Move, PlayMove, Domino } from '$lib/engine/types';
import { getValidMoves } from '$lib/engine/moves';
import { DOUBLE_SIX_SET } from '$lib/engine/types';

export interface HintResult {
	move: PlayMove;
	reasons: string[];
}

function buildContext(state: GameState, playerIndex: number) {
	const hand = state.players[playerIndex].hand;
	const playedTileIds = new Set(state.board.chain.map((t) => t.domino.id));
	const myTileIds = new Set(hand.map((d) => d.id));

	const unknownTiles = DOUBLE_SIX_SET.filter(
		(d) => !playedTileIds.has(d.id) && !myTileIds.has(d.id)
	);

	const opponentSuitFreq = new Map<number, number>();
	for (let suit = 0; suit <= 6; suit++) {
		opponentSuitFreq.set(suit, unknownTiles.filter((d) => d.high === suit || d.low === suit).length);
	}

	const mySuitFreq = new Map<number, number>();
	for (let suit = 0; suit <= 6; suit++) {
		mySuitFreq.set(suit, hand.filter((d) => d.high === suit || d.low === suit).length);
	}

	return { hand, unknownTiles, opponentSuitFreq, mySuitFreq };
}

export function hardStrategy(state: GameState, playerIndex: number): Move {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m): m is PlayMove => m.type === 'play');

	if (playMoves.length === 0) {
		return { type: 'pass' };
	}

	const ctx = buildContext(state, playerIndex);

	const scored = playMoves.map((move) => ({
		move,
		score: scoreMove(state, playerIndex, move, ctx.opponentSuitFreq, ctx.mySuitFreq, ctx.unknownTiles)
	}));

	scored.sort((a, b) => b.score - a.score);
	return scored[0].move;
}

export function getHint(state: GameState, playerIndex: number): HintResult | null {
	const moves = getValidMoves(state, playerIndex);
	const playMoves = moves.filter((m): m is PlayMove => m.type === 'play');

	if (playMoves.length <= 1) return null;

	const ctx = buildContext(state, playerIndex);

	const scored = playMoves.map((move) => ({
		move,
		score: scoreMove(state, playerIndex, move, ctx.opponentSuitFreq, ctx.mySuitFreq, ctx.unknownTiles),
		reasons: explainMove(state, playerIndex, move, ctx.opponentSuitFreq, ctx.mySuitFreq)
	}));

	scored.sort((a, b) => b.score - a.score);
	return { move: scored[0].move, reasons: scored[0].reasons };
}

function scoreMove(
	state: GameState, playerIndex: number, move: PlayMove,
	opponentSuitFreq: Map<number, number>, mySuitFreq: Map<number, number>,
	_unknownTiles: Domino[]
): number {
	let score = 0;
	const hand = state.players[playerIndex].hand;
	const { leftEnd, rightEnd } = state.board;
	const matchingEnd = move.end === 'left' ? leftEnd : rightEnd;

	const newOpenEnd = matchingEnd === null
		? move.domino.high
		: move.domino.high === matchingEnd ? move.domino.low : move.domino.high;

	score += move.domino.pipSum * 1.5;

	const opponentCount = opponentSuitFreq.get(newOpenEnd) ?? 0;
	if (opponentCount <= 1) score += 8;
	else if (opponentCount <= 3) score += 3;

	const remainingHand = hand.filter((d) => d.id !== move.domino.id);
	const myMatches = remainingHand.filter((d) => d.high === newOpenEnd || d.low === newOpenEnd).length;
	score += myMatches * 4;

	const suitBeingUsed = matchingEnd === null ? move.domino.low : matchingEnd;
	const mySuitCount = mySuitFreq.get(suitBeingUsed) ?? 0;
	if (mySuitCount <= 1) score -= 3;

	if (move.domino.isDouble) score += 5;

	if (remainingHand.length <= 2) {
		const otherEnd = move.end === 'left' ? rightEnd : leftEnd;
		const canPlayRemaining = remainingHand.some((d) =>
			d.high === newOpenEnd || d.low === newOpenEnd ||
			(otherEnd !== null && (d.high === otherEnd || d.low === otherEnd))
		);
		if (canPlayRemaining) score += 10;
	}

	return score;
}

function explainMove(
	state: GameState, playerIndex: number, move: PlayMove,
	opponentSuitFreq: Map<number, number>, mySuitFreq: Map<number, number>
): string[] {
	const reasons: string[] = [];
	const hand = state.players[playerIndex].hand;
	const { leftEnd, rightEnd } = state.board;
	const matchingEnd = move.end === 'left' ? leftEnd : rightEnd;

	const newOpenEnd = matchingEnd === null
		? move.domino.high
		: move.domino.high === matchingEnd ? move.domino.low : move.domino.high;

	// High pip shedding
	if (move.domino.pipSum >= 8) {
		reasons.push(`Sheds ${move.domino.pipSum} pips — reduces your risk if the round is blocked`);
	}

	// Blocking
	const opponentCount = opponentSuitFreq.get(newOpenEnd) ?? 0;
	if (opponentCount <= 1) {
		reasons.push(`Opens ${newOpenEnd}s — opponents likely can't match this suit`);
	} else if (opponentCount <= 3) {
		reasons.push(`Opens ${newOpenEnd}s — opponents have limited tiles in this suit`);
	}

	// Self-setup
	const remainingHand = hand.filter((d) => d.id !== move.domino.id);
	const myMatches = remainingHand.filter((d) => d.high === newOpenEnd || d.low === newOpenEnd).length;
	if (myMatches >= 2) {
		reasons.push(`You have ${myMatches} other tiles with ${newOpenEnd}s — keeps your options open`);
	} else if (myMatches === 1) {
		reasons.push(`You have another tile with ${newOpenEnd}s — sets up your next move`);
	}

	// Suit depletion warning
	const suitBeingUsed = matchingEnd === null ? move.domino.low : matchingEnd;
	const mySuitCount = mySuitFreq.get(suitBeingUsed) ?? 0;
	if (mySuitCount <= 1) {
		reasons.push(`Uses your last ${suitBeingUsed} — but the trade-off is worth it here`);
	}

	// Doubles
	if (move.domino.isDouble) {
		reasons.push(`Plays a double early — doubles are harder to play later since they only match one suit`);
	}

	// Endgame
	if (remainingHand.length <= 2) {
		const otherEnd = move.end === 'left' ? rightEnd : leftEnd;
		const canPlayRemaining = remainingHand.some((d) =>
			d.high === newOpenEnd || d.low === newOpenEnd ||
			(otherEnd !== null && (d.high === otherEnd || d.low === otherEnd))
		);
		if (canPlayRemaining) {
			reasons.push(`Sets you up to go out — your remaining tiles can still be played`);
		}
	}

	// Placement side
	reasons.push(`Play [${move.domino.low}|${move.domino.high}] on the ${move.end} end`);

	return reasons;
}
