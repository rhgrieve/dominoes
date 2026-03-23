import { writable, get } from 'svelte/store';
import type { GameState, GameConfig, Move, PlayMove } from '$lib/engine/types';
import { createGame, playMove, startNextRound } from '$lib/engine/game';
import { isGameOver } from '$lib/engine/scoring';
import { getAIMove } from '$lib/ai/ai';
import { playPlaceSound } from '$lib/sounds';

export interface AIPlayEvent {
	playerIndex: number;
	move: PlayMove;
}

function createGameStore() {
	const state = writable<GameState | null>(null);
	const pendingAIMove = writable<AIPlayEvent | null>(null);

	function startGame(config: GameConfig) {
		const gameState = createGame(config);
		state.set(gameState);
		maybePlayAI(gameState);
	}

	function applyMove(move: Move) {
		if (move.type === 'play') {
			playPlaceSound();
		}

		state.update((s) => {
			if (!s || s.phase !== 'playing') return s;

			const newState = playMove(s, move);

			if (newState.phase === 'round-end' && newState.roundResult) {
				const result = newState.roundResult;
				if (result.winnerId !== null) {
					newState.players[result.winnerId].score += result.points;
				}
				if (isGameOver(newState)) {
					return {
						...newState,
						phase: 'game-over',
						winnerId: result.winnerId
					};
				}
			}

			if (newState.phase === 'playing') {
				maybePlayAI(newState);
			}

			return newState;
		});
	}

	function makeMove(move: Move) {
		applyMove(move);
	}

	async function maybePlayAI(gameState: GameState) {
		const currentPlayer = gameState.players[gameState.currentPlayerIndex];
		if (currentPlayer.type !== 'ai' || gameState.phase !== 'playing') return;

		const move = await getAIMove(
			gameState,
			gameState.currentPlayerIndex,
			currentPlayer.difficulty!
		);

		if (move.type === 'play') {
			// Signal the pending AI move for animation
			pendingAIMove.set({
				playerIndex: gameState.currentPlayerIndex,
				move
			});
			// Wait for animation, then apply
			await new Promise((r) => setTimeout(r, 500));
			pendingAIMove.set(null);
		}

		applyMove(move);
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
		pendingAIMove: { subscribe: pendingAIMove.subscribe },
		startGame,
		makeMove,
		nextRound,
		resetToMenu,
		rematch
	};
}

export const gameStore = createGameStore();
