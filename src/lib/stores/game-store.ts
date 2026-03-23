import { writable, get } from 'svelte/store';
import type { GameState, GameConfig, Move } from '$lib/engine/types';
import { createGame, getValidMoves, playMove, startNextRound } from '$lib/engine/game';
import { isGameOver } from '$lib/engine/scoring';
import { getAIMove } from '$lib/ai/ai';

function createGameStore() {
	const state = writable<GameState | null>(null);

	function startGame(config: GameConfig) {
		const gameState = createGame(config);
		state.set(gameState);
		maybePlayAI(gameState);
	}

	function makeMove(move: Move) {
		state.update((s) => {
			if (!s || s.phase !== 'playing') return s;

			const newState = playMove(s, move);

			// Apply scores if round ended
			if (newState.phase === 'round-end' && newState.roundResult) {
				const result = newState.roundResult;
				if (result.winnerId !== null) {
					newState.players[result.winnerId].score += result.points;
				}
				// Check if game is over (multi-round)
				if (isGameOver(newState)) {
					return {
						...newState,
						phase: 'game-over',
						winnerId: result.winnerId
					};
				}
			}

			// Trigger AI if next player is AI
			if (newState.phase === 'playing') {
				maybePlayAI(newState);
			}

			return newState;
		});
	}

	async function maybePlayAI(gameState: GameState) {
		const currentPlayer = gameState.players[gameState.currentPlayerIndex];
		if (currentPlayer.type !== 'ai' || gameState.phase !== 'playing') return;

		const move = await getAIMove(
			gameState,
			gameState.currentPlayerIndex,
			currentPlayer.difficulty!
		);
		makeMove(move);
	}

	function nextRound() {
		state.update((s) => {
			if (!s) return s;
			const newState = startNextRound(s);
			maybePlayAI(newState);
			return newState;
		});
	}

	function resetToMenu() {
		state.set(null);
	}

	function rematch(config: GameConfig) {
		startGame(config);
	}

	return {
		subscribe: state.subscribe,
		startGame,
		makeMove,
		nextRound,
		resetToMenu,
		rematch
	};
}

export const gameStore = createGameStore();
