<script lang="ts">
	import type { Player, RoundResult } from '@domino/engine';

	let {
		result,
		players,
		isMultiRound,
		onNextRound,
		onNewGame,
		onMenu,
		backLabel = 'Back to Menu'
	}: {
		result: RoundResult;
		players: Player[];
		isMultiRound: boolean;
		onNextRound: () => void;
		onNewGame: () => void;
		onMenu: () => void;
		backLabel?: string;
	} = $props();

	const winner = $derived(result.winnerId !== null ? players[result.winnerId] : null);
</script>

<div class="overlay">
	<div class="content">
		{#if result.blocked}
			<h2>Blocked!</h2>
		{:else}
			<h2>{winner?.name} went out!</h2>
		{/if}

		{#if winner}
			<p class="points">+{result.points} points to {winner.name}</p>
		{:else}
			<p class="points">Tie — no points awarded</p>
		{/if}

		<div class="remaining">
			<h3>Remaining Tiles</h3>
			{#each players as player}
				<div class="player-pips">
					<span class="name">{player.name}</span>
					<span class="pips">{result.remainingPips.get(player.id) ?? 0} pips</span>
				</div>
			{/each}
		</div>

		<div class="actions">
			{#if isMultiRound}
				<button class="primary-btn" onclick={onNextRound}>Next Round</button>
			{/if}
			<button class="secondary-btn" onclick={onNewGame}>New Game</button>
			<button class="secondary-btn" onclick={onMenu}>{backLabel}</button>
		</div>
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(10, 30, 10, 0.9);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}

	.content {
		text-align: center;
		color: #e8dcc8;
		max-width: 400px;
		padding: 20px;
	}

	h2 {
		font-size: 28px;
		color: #d4a843;
		margin-bottom: 8px;
	}

	.points {
		font-size: 18px;
		margin-bottom: 24px;
	}

	.remaining {
		margin-bottom: 32px;
	}

	h3 {
		font-size: 14px;
		text-transform: uppercase;
		letter-spacing: 1px;
		opacity: 0.6;
		margin-bottom: 12px;
	}

	.player-pips {
		display: flex;
		justify-content: space-between;
		padding: 6px 0;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.primary-btn {
		padding: 14px;
		background: #d4a843;
		color: #1a3a1a;
		border: none;
		border-radius: 6px;
		font-size: 16px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
	}

	.primary-btn:hover {
		background: #e5bc5a;
	}

	.secondary-btn {
		padding: 10px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		color: #e8dcc8;
		border-radius: 6px;
		font-size: 14px;
		font-family: Georgia, serif;
		cursor: pointer;
	}

	.secondary-btn:hover {
		background: rgba(255, 255, 255, 0.1);
	}
</style>
