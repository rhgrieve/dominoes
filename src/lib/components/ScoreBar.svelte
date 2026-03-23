<script lang="ts">
	import type { Player, GameMode, GameVariant } from '$lib/engine/types';

	let {
		players,
		roundNumber,
		variant = 'block',
		mode,
		targetScore,
		boneyardCount = 0
	}: {
		players: Player[];
		roundNumber: number;
		variant?: GameVariant;
		mode: GameMode;
		targetScore: number;
		boneyardCount?: number;
	} = $props();
</script>

<div class="score-bar">
	<span class="round-info">
		{#if mode === 'multi'}
			Round {roundNumber} | Target: {targetScore}
		{:else}
			Single Round
		{/if}
		{#if variant === 'draw'}
			 | Boneyard: {boneyardCount}
		{/if}
	</span>
	<span class="scores">
		{#each players as player, i}
			{#if i > 0} | {/if}
			{player.name}: {player.score}
		{/each}
	</span>
</div>

<style>
	.score-bar {
		background: rgba(0, 0, 0, 0.4);
		padding: 10px 20px;
		display: flex;
		justify-content: space-between;
		font-size: 12px;
		color: #e8dcc8;
	}

	.scores {
		text-align: right;
	}

	@media (max-width: 480px) {
		.score-bar {
			flex-direction: column;
			gap: 4px;
			text-align: center;
		}

		.scores {
			text-align: center;
		}
	}
</style>
