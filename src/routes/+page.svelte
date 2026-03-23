<script lang="ts">
	import { gameStore } from '$lib/stores/game-store';
	import { getValidMoves } from '$lib/engine/game';
	import { getHint, type HintResult } from '$lib/ai/hard';
	import type { Domino, BoardEnd, GameConfig, PlayMove } from '$lib/engine/types';

	import Menu from '$lib/components/Menu.svelte';
	import Board from '$lib/components/Board.svelte';
	import Hand from '$lib/components/Hand.svelte';
	import OpponentHand from '$lib/components/OpponentHand.svelte';
	import TurnIndicator from '$lib/components/TurnIndicator.svelte';
	import ScoreBar from '$lib/components/ScoreBar.svelte';
	import PassPlayScreen from '$lib/components/PassPlayScreen.svelte';
	import RoundEnd from '$lib/components/RoundEnd.svelte';
	import GameOver from '$lib/components/GameOver.svelte';

	let selectedTile = $state<Domino | null>(null);
	let showPassPlay = $state(false);
	let lastConfig = $state<GameConfig | null>(null);
	let readyForTurn = $state(true);
	let prevHumanIndex = $state(-1);
	let hint = $state<HintResult | null>(null);

	// Subscribe to the game store
	let state = $derived($gameStore);
	let currentPlayer = $derived(state ? state.players[state.currentPlayerIndex] : null);
	let isCurrentHuman = $derived(currentPlayer?.type === 'human');

	// Compute valid moves for the current human player
	let validMoves = $derived(
		state && isCurrentHuman && readyForTurn
			? getValidMoves(state, state.currentPlayerIndex)
			: []
	);

	let canPlay = $derived(validMoves.some((m) => m.type === 'play'));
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

	// Other players (not the current player)
	let opponents = $derived(
		state ? state.players.filter((_, i) => i !== state!.currentPlayerIndex) : []
	);

	// In pass-and-play: detect when turn changes to a different human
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

	function handleStart(config: GameConfig) {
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

		// Auto-place if only one valid end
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
		gameStore.makeMove({ type: 'play', domino: selectedTile, end });
		selectedTile = null;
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
	<!-- Playing phase -->
	{#if showPassPlay && currentPlayer}
		<PassPlayScreen playerName={currentPlayer.name} onReady={handleReady} />
	{/if}

	<div class="game-screen">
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
			{validEnds}
			hintEnd={hintEnd}
			onPlaceAt={handlePlaceAt}
		/>

		{#if currentPlayer}
			<TurnIndicator
				playerName={currentPlayer.name}
				isHuman={isCurrentHuman}
				{canPlay}
				{showHintButton}
				hintActive={hint !== null}
				onPass={handlePass}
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
			/>
		{/if}

		<ScoreBar
			players={state.players}
			roundNumber={state.roundNumber}
			mode={state.mode}
			targetScore={state.targetScore}
		/>
	</div>
{/if}

<style>
	.game-screen {
		display: flex;
		flex-direction: column;
		height: 100vh;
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

	@media (max-width: 480px) {
		.opponents {
			flex-direction: column;
			gap: 8px;
			align-items: center;
		}
	}
</style>
