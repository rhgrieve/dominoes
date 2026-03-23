import type {
	Domino, GameConfig, GameState, Move, Player, BoardState, PlacedTile, PlayMove
} from './types';
import { DOUBLE_SIX_SET } from './types';
import { shuffleTiles, dealTiles } from './tiles';
import { scoreRound } from './scoring';

export function createGame(config: GameConfig): GameState {
	const shuffled = shuffleTiles(DOUBLE_SIX_SET);
	const { hands } = dealTiles(shuffled, config.players.length);

	const players: Player[] = config.players.map((p, i) => ({
		id: i, name: p.name, type: p.type, difficulty: p.difficulty,
		hand: hands[i], score: 0
	}));

	const startingIndex = findStartingPlayer(players);

	return {
		players,
		board: { chain: [], leftEnd: null, rightEnd: null },
		currentPlayerIndex: startingIndex,
		phase: 'playing',
		mode: config.mode,
		targetScore: config.targetScore,
		roundNumber: 1,
		consecutivePasses: 0,
		roundResult: null,
		winnerId: null
	};
}

function findStartingPlayer(players: Player[]): number {
	let bestIndex = 0;
	let bestDouble = -1;
	let bestPipSum = -1;
	let hasAnyDouble = false;

	for (let i = 0; i < players.length; i++) {
		for (const tile of players[i].hand) {
			if (tile.isDouble && tile.high > bestDouble) {
				bestDouble = tile.high;
				bestIndex = i;
				hasAnyDouble = true;
			}
		}
	}

	if (!hasAnyDouble) {
		for (let i = 0; i < players.length; i++) {
			for (const tile of players[i].hand) {
				if (tile.pipSum > bestPipSum) {
					bestPipSum = tile.pipSum;
					bestIndex = i;
				}
			}
		}
	}

	return bestIndex;
}

function dominoMatchesEnd(domino: Domino, end: number): boolean {
	return domino.high === end || domino.low === end;
}

export function getValidMoves(state: GameState, playerIndex: number): Move[] {
	const player = state.players[playerIndex];
	const { leftEnd, rightEnd } = state.board;

	if (leftEnd === null || rightEnd === null) {
		return player.hand.map((domino) => ({
			type: 'play' as const, domino, end: 'left' as const
		}));
	}

	const moves: Move[] = [];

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

	if (moves.length === 0) {
		moves.push({ type: 'pass' });
	}

	return moves;
}

function placeTile(board: BoardState, move: PlayMove): BoardState {
	const { domino, end } = move;
	const newChain = [...board.chain];

	if (board.leftEnd === null || board.rightEnd === null) {
		const placed: PlacedTile = { domino, exposedEnd: domino.low, end: 'left' };
		newChain.push(placed);
		return { chain: newChain, leftEnd: domino.low, rightEnd: domino.high };
	}

	if (end === 'left') {
		const matchEnd = board.leftEnd;
		const exposedEnd = domino.high === matchEnd ? domino.low : domino.high;
		newChain.unshift({ domino, exposedEnd, end: 'left' });
		return { chain: newChain, leftEnd: exposedEnd, rightEnd: board.rightEnd };
	} else {
		const matchEnd = board.rightEnd;
		const exposedEnd = domino.high === matchEnd ? domino.low : domino.high;
		newChain.push({ domino, exposedEnd, end: 'right' });
		return { chain: newChain, leftEnd: board.leftEnd, rightEnd: exposedEnd };
	}
}

export function playMove(state: GameState, move: Move): GameState {
	const newPlayers = state.players.map((p) => ({ ...p, hand: [...p.hand] }));

	let newBoard = state.board;
	let newConsecutivePasses = state.consecutivePasses;

	if (move.type === 'play') {
		const currentPlayer = newPlayers[state.currentPlayerIndex];
		currentPlayer.hand = currentPlayer.hand.filter((d) => d.id !== move.domino.id);
		newBoard = placeTile(state.board, move);
		newConsecutivePasses = 0;
	} else {
		newConsecutivePasses = state.consecutivePasses + 1;
	}

	const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;

	const currentPlayer = newPlayers[state.currentPlayerIndex];
	if (move.type === 'play' && currentPlayer.hand.length === 0) {
		const newState: GameState = {
			...state, players: newPlayers, board: newBoard,
			currentPlayerIndex: nextPlayerIndex, consecutivePasses: 0
		};
		const result = scoreRound(newState, state.currentPlayerIndex);
		return { ...newState, phase: 'round-end', roundResult: result };
	}

	if (newConsecutivePasses >= state.players.length) {
		const newState: GameState = {
			...state, players: newPlayers, board: newBoard,
			currentPlayerIndex: nextPlayerIndex, consecutivePasses: newConsecutivePasses
		};
		const result = scoreRound(newState, null);
		return { ...newState, phase: 'round-end', roundResult: result };
	}

	return {
		...state, players: newPlayers, board: newBoard,
		currentPlayerIndex: nextPlayerIndex, consecutivePasses: newConsecutivePasses
	};
}

export function isBlocked(state: GameState): boolean {
	return state.consecutivePasses >= state.players.length;
}

export function startNextRound(state: GameState): GameState {
	const shuffled = shuffleTiles(DOUBLE_SIX_SET);
	const { hands } = dealTiles(shuffled, state.players.length);

	const newPlayers = state.players.map((p, i) => ({ ...p, hand: hands[i] }));
	const startingIndex = findStartingPlayer(newPlayers);

	return {
		...state, players: newPlayers,
		board: { chain: [], leftEnd: null, rightEnd: null },
		currentPlayerIndex: startingIndex, phase: 'playing',
		roundNumber: state.roundNumber + 1, consecutivePasses: 0, roundResult: null
	};
}
