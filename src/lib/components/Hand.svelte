<script lang="ts">
	import type { Domino, Move } from '$lib/engine/types';
	import Tile from './Tile.svelte';

	let {
		tiles,
		validMoves,
		selectedTile = null,
		hintTile = null,
		onSelect
	}: {
		tiles: Domino[];
		validMoves: Move[];
		selectedTile?: Domino | null;
		hintTile?: Domino | null;
		onSelect: (domino: Domino) => void;
	} = $props();

	function isPlayable(domino: Domino): boolean {
		return validMoves.some((m) => m.type === 'play' && m.domino.id === domino.id);
	}
</script>

<div class="hand">
	{#each tiles as domino (domino.id)}
		<button
			class="hand-tile"
			class:playable={isPlayable(domino)}
			class:unplayable={!isPlayable(domino)}
			disabled={!isPlayable(domino)}
			onclick={() => onSelect(domino)}
			aria-label="Domino {domino.low}-{domino.high}"
		>
			<Tile {domino} size="hand" selected={selectedTile?.id === domino.id} highlighted={hintTile?.id === domino.id} />
		</button>
	{/each}
</div>

<style>
	.hand {
		display: flex;
		justify-content: center;
		gap: 8px;
		padding: 16px 20px 24px;
		overflow-x: auto;
		-webkit-overflow-scrolling: touch;
	}

	.hand-tile {
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
		transition: opacity 0.15s ease;
	}

	.hand-tile.unplayable {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.hand-tile.playable:hover {
		transform: translateY(-4px);
	}
</style>
