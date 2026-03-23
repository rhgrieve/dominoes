<script lang="ts">
	import { gameStore, type AIPlayEvent } from '$lib/stores/game-store';
	import { getValidMoves } from '$lib/engine/moves';
	import { getHint, type HintResult } from '$lib/ai/hard';
	import { initSounds, startMusic, stopMusic } from '$lib/sounds';
	import type { Domino, BoardEnd, GameConfig, PlayMove } from '$lib/engine/types';

	import Menu from '$lib/components/Menu.svelte';
	import SettingsModal from '$lib/components/SettingsModal.svelte';
	import Board from '$lib/components/Board.svelte';
	import Hand from '$lib/components/Hand.svelte';
	import OpponentHand from '$lib/components/OpponentHand.svelte';
	import TurnIndicator from '$lib/components/TurnIndicator.svelte';
	import ScoreBar from '$lib/components/ScoreBar.svelte';
	import PassPlayScreen from '$lib/components/PassPlayScreen.svelte';
	import RoundEnd from '$lib/components/RoundEnd.svelte';
	import GameOver from '$lib/components/GameOver.svelte';
	import Tile from '$lib/components/Tile.svelte';

	let selectedTile = $state<Domino | null>(null);
	let draggingTile = $state<Domino | null>(null);
	let showPassPlay = $state(false);
	let lastConfig = $state<GameConfig | null>(null);
	let readyForTurn = $state(true);
	let prevHumanIndex = $state(-1);
	let hint = $state<HintResult | null>(null);
	let lastPlayedId = $state<string | null>(null);
	let showSettings = $state(false);

	let state = $derived($gameStore);

	// Track pending AI move from the store
	let aiEvent = $state<AIPlayEvent | null>(null);
	gameStore.pendingAIMove.subscribe((val) => {
		aiEvent = val;
	});

	let currentPlayer = $derived(state ? state.players[state.currentPlayerIndex] : null);
	let isCurrentHuman = $derived(currentPlayer?.type === 'human');

	let validMoves = $derived(
		state && isCurrentHuman && readyForTurn
			? getValidMoves(state, state.currentPlayerIndex)
			: []
	);

	let canPlay = $derived(validMoves.some((m) => m.type === 'play'));
	let canDraw = $derived(validMoves.some((m) => m.type === 'draw'));
	let playableTileCount = $derived(new Set(validMoves.filter((m) => m.type === 'play').map((m) => (m as PlayMove).domino.id)).size);
	let showHintButton = $derived(canPlay && playableTileCount > 1);
	let hintTile = $derived(hint ? hint.move.domino : null);
	let hintEnd = $derived(hint ? hint.move.end : null);

	let validEnds = $derived<BoardEnd[]>((() => {
		if (!selectedTile || !state) return [];
		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === selectedTile.id) {
				ends.push(m.end);
			}
		}
		return ends;
	})());

	// Valid ends for the tile being dragged
	let dragValidEnds = $derived<BoardEnd[]>((() => {
		if (!draggingTile || !state) return [];
		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === draggingTile.id) {
				ends.push(m.end);
			}
		}
		return ends;
	})());

	let opponents = $derived(
		state ? state.players.filter((_, i) => i !== state!.currentPlayerIndex) : []
	);

	// Clear lastPlayedId after animation
	$effect(() => {
		if (lastPlayedId) {
			const timer = setTimeout(() => { lastPlayedId = null; }, 500);
			return () => clearTimeout(timer);
		}
	});

	// Pass-and-play detection
	$effect(() => {
		if (state && isCurrentHuman && state.phase === 'playing') {
			const humanPlayers = state.players.filter((p) => p.type === 'human');
			if (
				humanPlayers.length > 1 &&
				state.currentPlayerIndex !== prevHumanIndex &&
				prevHumanIndex !== -1
			) {
				showPassPlay = true;
				readyForTurn = false;
			}
			prevHumanIndex = state.currentPlayerIndex;
		}
	});

	async function handleStart(config: GameConfig) {
		await initSounds();
		startMusic();
		lastConfig = config;
		prevHumanIndex = -1;
		readyForTurn = true;
		showPassPlay = false;
		gameStore.startGame(config);
	}

	function handleSelectTile(domino: Domino) {
		if (selectedTile?.id === domino.id) {
			selectedTile = null;
			return;
		}
		selectedTile = domino;

		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === domino.id) {
				ends.push(m.end);
			}
		}
		if (ends.length === 1) {
			handlePlaceAt(ends[0]);
		}
	}

	function handlePlaceAt(end: BoardEnd) {
		if (!selectedTile) return;
		lastPlayedId = selectedTile.id;
		gameStore.makeMove({ type: 'play', domino: selectedTile, end });
		selectedTile = null;
		hint = null;
	}

	function handleDragStart(domino: Domino) {
		draggingTile = domino;
		selectedTile = null;
	}

	function handleDragEnd() {
		draggingTile = null;
	}

	function handleDropAt(end: BoardEnd) {
		if (!draggingTile) return;
		lastPlayedId = draggingTile.id;
		gameStore.makeMove({ type: 'play', domino: draggingTile, end });
		draggingTile = null;
		hint = null;
	}

	function handleHint() {
		if (!state || !isCurrentHuman) return;
		if (hint) {
			hint = null;
			return;
		}
		hint = getHint(state, state.currentPlayerIndex);
	}

	function handleDraw() {
		gameStore.makeMove({ type: 'draw' });
		selectedTile = null;
	}

	function handlePass() {
		gameStore.makeMove({ type: 'pass' });
		selectedTile = null;
	}

	function handleReady() {
		showPassPlay = false;
		readyForTurn = true;
	}

	function handleNextRound() {
		selectedTile = null;
		prevHumanIndex = -1;
		readyForTurn = true;
		showPassPlay = false;
		gameStore.nextRound();
	}

	function handleMenu() {
		selectedTile = null;
		stopMusic();
		gameStore.resetToMenu();
	}

	function handleRematch() {
		if (lastConfig) handleStart(lastConfig);
	}
</script>

{#if !state}
	<Menu onStart={handleStart} />
{:else if state.phase === 'game-over' && state.winnerId !== null}
	<GameOver
		players={state.players}
		winnerId={state.winnerId}
		onRematch={handleRematch}
		onMenu={handleMenu}
	/>
{:else if state.phase === 'round-end' && state.roundResult}
	<RoundEnd
		result={state.roundResult}
		players={state.players}
		isMultiRound={state.mode === 'multi'}
		onNextRound={handleNextRound}
		onNewGame={handleRematch}
		onMenu={handleMenu}
	/>
{:else}
	{#if showPassPlay && currentPlayer}
		<PassPlayScreen playerName={currentPlayer.name} onReady={handleReady} />
	{/if}

	<div class="game-screen">
		<button class="settings-btn" onclick={() => showSettings = true} aria-label="Settings">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
				<circle cx="12" cy="12" r="3"/>
				<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
			</svg>
		</button>

		<div class="opponents">
			{#each opponents as opp (opp.id)}
				<OpponentHand
					name={opp.name}
					tileCount={opp.hand.length}
					isCurrentPlayer={state.currentPlayerIndex === opp.id}
				/>
			{/each}
		</div>

		<Board
			board={state.board}
			{selectedTile}
			{draggingTile}
			{validEnds}
			{dragValidEnds}
			hintEnd={hintEnd}
			{lastPlayedId}
			onPlaceAt={handlePlaceAt}
			onDropAt={handleDropAt}
		/>

		{#if currentPlayer}
			<TurnIndicator
				playerName={currentPlayer.name}
				isHuman={isCurrentHuman}
				{canPlay}
				{canDraw}
				{showHintButton}
				hintActive={hint !== null}
				onPass={handlePass}
				onDraw={handleDraw}
				onHint={handleHint}
			/>
		{/if}

		{#if hint}
			<div class="hint-panel">
				{#each hint.reasons as reason}
					<p class="hint-reason">{reason}</p>
				{/each}
			</div>
		{/if}

		{#if isCurrentHuman && readyForTurn}
			<Hand
				tiles={currentPlayer?.hand ?? []}
				{validMoves}
				{selectedTile}
				{hintTile}
				onSelect={handleSelectTile}
				onDragStart={handleDragStart}
				onDragEnd={handleDragEnd}
			/>
		{/if}

		<ScoreBar
			players={state.players}
			roundNumber={state.roundNumber}
			variant={state.variant}
			mode={state.mode}
			targetScore={state.targetScore}
			boneyardCount={state.boneyard.length}
		/>
	</div>

	<!-- AI move animation overlay -->
	{#if aiEvent}
		{@const aiPlayer = state.players[aiEvent.playerIndex]}
		<div class="ai-move-overlay">
			<div class="ai-move-label">
				{aiPlayer.name}{aiEvent.drewCount > 0 ? ` drew ${aiEvent.drewCount} and` : ''} plays
			</div>
			<div class="ai-move-tile">
				<Tile domino={aiEvent.move.domino} size="hand" />
			</div>
		</div>
	{/if}
{/if}

{#if showSettings}
	<SettingsModal onClose={() => showSettings = false} />
{/if}

<style>
	.game-screen {
		display: flex;
		flex-direction: column;
		height: 100vh;
		position: relative;
	}

	.settings-btn {
		position: absolute;
		top: 12px;
		right: 12px;
		z-index: 10;
		background: rgba(0, 0, 0, 0.3);
		border: 1px solid rgba(255, 255, 255, 0.15);
		border-radius: 8px;
		padding: 8px;
		color: #e8dcc8;
		cursor: pointer;
		opacity: 0.6;
		transition: opacity 0.15s ease;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.settings-btn:hover {
		opacity: 1;
	}

	.opponents {
		display: flex;
		justify-content: center;
		gap: 40px;
		padding: 12px 20px;
	}

	.hint-panel {
		background: rgba(0, 0, 0, 0.35);
		border: 1px solid rgba(212, 168, 67, 0.3);
		border-radius: 8px;
		margin: 0 20px;
		padding: 10px 16px;
		max-width: 500px;
		align-self: center;
	}

	.hint-reason {
		color: #e8dcc8;
		font-size: 13px;
		margin: 0;
		padding: 4px 0;
		line-height: 1.4;
	}

	.hint-reason:last-child {
		color: #d4a843;
		font-weight: bold;
		padding-top: 8px;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
		margin-top: 4px;
	}

	.ai-move-overlay {
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		z-index: 50;
		animation: ai-move-in 0.5s ease-out;
		pointer-events: none;
	}

	.ai-move-label {
		color: #e8dcc8;
		font-size: 14px;
		background: rgba(0, 0, 0, 0.6);
		padding: 4px 14px;
		border-radius: 12px;
	}

	.ai-move-tile {
		animation: ai-tile-fly 0.5s ease-out;
	}

	@keyframes ai-move-in {
		0% { opacity: 0; }
		30% { opacity: 1; }
		80% { opacity: 1; }
		100% { opacity: 0; }
	}

	@keyframes ai-tile-fly {
		0% {
			transform: scale(0.3) translateY(-60px);
			opacity: 0;
		}
		40% {
			transform: scale(1.2) translateY(0);
			opacity: 1;
		}
		70% {
			transform: scale(1) translateY(0);
			opacity: 1;
		}
		100% {
			transform: scale(0.6) translateY(40px);
			opacity: 0;
		}
	}

	@media (max-width: 480px) {
		.opponents {
			flex-direction: column;
			gap: 8px;
			align-items: center;
		}
	}
</style>
