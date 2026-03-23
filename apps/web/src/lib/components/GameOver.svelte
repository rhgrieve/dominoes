<script lang="ts">
	import type { Player } from '$lib/engine/types';

	let {
		players,
		winnerId,
		onRematch,
		onMenu
	}: {
		players: Player[];
		winnerId: number;
		onRematch: () => void;
		onMenu: () => void;
	} = $props();

	const winner = $derived(players[winnerId]);
	const sortedPlayers = $derived([...players].sort((a, b) => b.score - a.score));
</script>

<div class="overlay">
	<div class="content">
		<h2>{winner.name} Wins!</h2>
		<p class="final-score">{winner.score} points</p>

		<div class="scoreboard">
			<h3>Final Standings</h3>
			{#each sortedPlayers as player, i}
				<div class="row" class:winner={player.id === winnerId}>
					<span class="rank">#{i + 1}</span>
					<span class="name">{player.name}</span>
					<span class="score">{player.score}</span>
				</div>
			{/each}
		</div>

		<div class="actions">
			<button class="primary-btn" onclick={onRematch}>Rematch</button>
			<button class="secondary-btn" onclick={onMenu}>Back to Menu</button>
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
		font-size: 36px;
		color: #d4a843;
		margin-bottom: 4px;
	}

	.final-score {
		font-size: 20px;
		margin-bottom: 32px;
	}

	.scoreboard {
		margin-bottom: 32px;
	}

	h3 {
		font-size: 14px;
		text-transform: uppercase;
		letter-spacing: 1px;
		opacity: 0.6;
		margin-bottom: 12px;
	}

	.row {
		display: flex;
		align-items: center;
		padding: 8px 12px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.row.winner {
		color: #d4a843;
	}

	.rank {
		width: 30px;
		text-align: left;
		opacity: 0.6;
	}

	.name {
		flex: 1;
		text-align: left;
	}

	.score {
		font-weight: bold;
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
