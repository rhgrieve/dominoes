import { writable } from 'svelte/store';
import type { GameState, GameConfig, Move, PlayMove } from '$lib/engine/types';
import { createGame, playMove, startNextRound } from '$lib/engine/game';
import { getPlayMoves } from '$lib/engine/moves';
import { isGameOver } from '$lib/engine/scoring';
import { getAIMove } from '$lib/ai/ai';
import { playPlaceSound } from '$lib/sounds';

export interface AIPlayEvent {
	playerIndex: number;
	move: PlayMove;
	drewCount: number;
}

function createGameStore() {
	const state = writable<GameState | null>(null);
	const pendingAIMove = writable<AIPlayEvent | null>(null);
	let currentState: GameState | null = null;

	// Keep a local copy in sync for async operations
	state.subscribe((s) => { currentState = s; });

	function startGame(config: GameConfig) {
		const gameState = createGame(config);
		state.set(gameState);
		scheduleAI();
	}

	function applyMoveToStore(move: Move) {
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

			return newState;
		});
	}

	function makeMove(move: Move) {
		applyMoveToStore(move);
		// After human move (or human draw), check if AI should go
		scheduleAI();
	}

	function scheduleAI() {
		// Use setTimeout to break out of any synchronous update chain
		setTimeout(() => maybePlayAI(), 0);
	}

	async function maybePlayAI() {
		if (!currentState || currentState.phase !== 'playing') return;

		const player = currentState.players[currentState.currentPlayerIndex];
		if (player.type !== 'ai') return;

		const playerIndex = currentState.currentPlayerIndex;

		// In draw mode: draw tiles until AI can play (or boneyard empty)
		let drewCount = 0;
		if (currentState.variant === 'draw') {
			while (currentState && currentState.phase === 'playing') {
				const plays = getPlayMoves(currentState, playerIndex);
				if (plays.length > 0 || currentState.boneyard.length === 0) break;
				// Apply draw to the real store state
				applyMoveToStore({ type: 'draw' });
				drewCount++;
			}
		}

		if (!currentState || currentState.phase !== 'playing') return;

		// Now get the AI's play/pass decision
		const move = await getAIMove(
			currentState,
			playerIndex,
			player.difficulty!
		);

		// Animate if it's a play move
		if (move.type === 'play') {
			pendingAIMove.set({ playerIndex, move, drewCount });
			await new Promise((r) => setTimeout(r, 500));
			pendingAIMove.set(null);
		}

		applyMoveToStore(move);

		// Check if next player is also AI
		scheduleAI();
	}

	function nextRound() {
		state.update((s) => {
			if (!s) return s;
			return startNextRound(s);
		});
		scheduleAI();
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
