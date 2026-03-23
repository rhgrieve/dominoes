<script lang="ts">
	import type { BoardState, Domino, BoardEnd } from '$lib/engine/types';
	import Tile from './Tile.svelte';

	let {
		board,
		selectedTile = null,
		validEnds = [],
		onPlaceAt
	}: {
		board: BoardState;
		selectedTile?: Domino | null;
		validEnds?: BoardEnd[];
		onPlaceAt: (end: BoardEnd) => void;
	} = $props();

	let boardEl: HTMLDivElement;

	$effect(() => {
		if (board.chain.length && boardEl) {
			// Auto-scroll to newest tile
			requestAnimationFrame(() => {
				boardEl.scrollLeft = boardEl.scrollWidth / 2 - boardEl.clientWidth / 2;
			});
		}
	});
</script>

<div class="board" bind:this={boardEl}>
	{#if board.chain.length === 0}
		<div class="empty-board">Play a tile to start</div>
	{:else}
		<div class="chain">
			<!-- Left end placement zone -->
			{#if selectedTile && validEnds.includes('left')}
				<button class="placement-zone" onclick={() => onPlaceAt('left')} aria-label="Place on left end">
					<div class="placement-indicator">+</div>
				</button>
			{/if}

			{#each board.chain as placed, i (placed.domino.id)}
				{@const needsFlip = (() => {
					if (placed.domino.isDouble) return false;
					if (placed.end === 'left') {
						return placed.exposedEnd === placed.domino.high;
					} else {
						return placed.exposedEnd === placed.domino.low;
					}
				})()}
				<div class="placed-tile">
					<Tile
						domino={placed.domino}
						size="board"
						vertical={placed.domino.isDouble}
						flipped={needsFlip}
					/>
				</div>
			{/each}

			<!-- Right end placement zone -->
			{#if selectedTile && validEnds.includes('right')}
				<button class="placement-zone" onclick={() => onPlaceAt('right')} aria-label="Place on right end">
					<div class="placement-indicator">+</div>
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.board {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 200px;
		overflow-x: auto;
		padding: 20px;
		-webkit-overflow-scrolling: touch;
	}

	.empty-board {
		color: #e8dcc8;
		opacity: 0.5;
		font-style: italic;
	}

	.chain {
		display: flex;
		align-items: center;
		gap: 2px;
		padding: 0 20px;
	}

	.placed-tile {
		flex-shrink: 0;
	}

	.placement-zone {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 60px;
		height: 60px;
		border: 2px dashed #d4a843;
		border-radius: 8px;
		background: rgba(212, 168, 67, 0.1);
		cursor: pointer;
		flex-shrink: 0;
		transition: background 0.15s ease;
	}

	.placement-zone:hover {
		background: rgba(212, 168, 67, 0.25);
	}

	.placement-indicator {
		font-size: 24px;
		color: #d4a843;
		font-weight: bold;
	}
</style>
