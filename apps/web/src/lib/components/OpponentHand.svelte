<script lang="ts">
	import Tile from './Tile.svelte';

	let {
		name,
		tileCount,
		isCurrentPlayer = false
	}: {
		name: string;
		tileCount: number;
		isCurrentPlayer?: boolean;
	} = $props();
</script>

<div class="opponent" class:active={isCurrentPlayer}>
	<div class="name">{name}</div>
	<div class="tiles">
		{#each Array(tileCount) as _}
			<Tile domino={null} size="board" />
		{/each}
	</div>
</div>

<style>
	.opponent {
		text-align: center;
		padding: 8px;
	}

	.opponent.active {
		background: rgba(212, 168, 67, 0.1);
		border-radius: 8px;
	}

	.name {
		font-size: 13px;
		opacity: 0.7;
		color: #e8dcc8;
		margin-bottom: 6px;
	}

	.active .name {
		opacity: 1;
		color: #d4a843;
	}

	.tiles {
		display: flex;
		gap: 3px;
		justify-content: center;
	}
</style>
