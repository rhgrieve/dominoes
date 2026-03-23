<script lang="ts">
	import type { BoardState, Domino, BoardEnd } from '$lib/engine/types';
	import Tile from './Tile.svelte';

	let {
		board,
		selectedTile = null,
		draggingTile = null,
		validEnds = [],
		dragValidEnds = [],
		hintEnd = null,
		lastPlayedId = null,
		onPlaceAt,
		onDropAt
	}: {
		board: BoardState;
		selectedTile?: Domino | null;
		draggingTile?: Domino | null;
		validEnds?: BoardEnd[];
		dragValidEnds?: BoardEnd[];
		hintEnd?: BoardEnd | null;
		lastPlayedId?: string | null;
		onPlaceAt: (end: BoardEnd) => void;
		onDropAt?: (end: BoardEnd) => void;
	} = $props();

	let boardEl: HTMLDivElement;

	$effect(() => {
		if (board.chain.length && boardEl) {
			requestAnimationFrame(() => {
				boardEl.scrollLeft = boardEl.scrollWidth / 2 - boardEl.clientWidth / 2;
			});
		}
	});

	// Show drop zones when dragging or when a tile is selected
	let showLeftZone = $derived(
		(selectedTile && validEnds.includes('left')) ||
		(draggingTile && dragValidEnds.includes('left'))
	);
	let showRightZone = $derived(
		(selectedTile && validEnds.includes('right')) ||
		(draggingTile && dragValidEnds.includes('right'))
	);

	function handleDragOver(e: DragEvent) {
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
	}

	function handleDrop(e: DragEvent, end: BoardEnd) {
		e.preventDefault();
		onDropAt?.(end);
	}
</script>

<div class="board" bind:this={boardEl}>
	{#if board.chain.length === 0}
		{#if showLeftZone}
			<button
				class="placement-zone empty-drop"
				onclick={() => onPlaceAt('left')}
				ondragover={handleDragOver}
				ondrop={(e) => handleDrop(e, 'left')}
				aria-label="Place tile here"
			>
				<div class="placement-indicator">Drop here</div>
			</button>
		{:else}
			<div class="empty-board">Play a tile to start</div>
		{/if}
	{:else}
		<div class="chain">
			<!-- Left end zone -->
			{#if showLeftZone}
				<button
					class="placement-zone"
					class:drag-hover={draggingTile && dragValidEnds.includes('left')}
					onclick={() => onPlaceAt('left')}
					ondragover={handleDragOver}
					ondrop={(e) => handleDrop(e, 'left')}
					aria-label="Place on left end"
				>
					<div class="placement-indicator">+</div>
				</button>
			{:else if hintEnd === 'left'}
				<div class="hint-zone" aria-label="Hint: play here">
					<div class="hint-indicator">&#x2190;</div>
				</div>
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
				<div
					class="placed-tile"
					class:just-played={lastPlayedId === placed.domino.id}
				>
					<Tile
						domino={placed.domino}
						size="board"
						vertical={placed.domino.isDouble}
						flipped={needsFlip}
					/>
				</div>
			{/each}

			<!-- Right end zone -->
			{#if showRightZone}
				<button
					class="placement-zone"
					class:drag-hover={draggingTile && dragValidEnds.includes('right')}
					onclick={() => onPlaceAt('right')}
					ondragover={handleDragOver}
					ondrop={(e) => handleDrop(e, 'right')}
					aria-label="Place on right end"
				>
					<div class="placement-indicator">+</div>
				</button>
			{:else if hintEnd === 'right'}
				<div class="hint-zone" aria-label="Hint: play here">
					<div class="hint-indicator">&#x2192;</div>
				</div>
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

	.placed-tile.just-played {
		animation: tile-appear 0.4s ease-out;
	}

	@keyframes tile-appear {
		0% {
			opacity: 0;
			transform: scale(0.5) translateY(-30px);
		}
		60% {
			opacity: 1;
			transform: scale(1.1) translateY(0);
		}
		100% {
			transform: scale(1) translateY(0);
		}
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
		transition: all 0.15s ease;
	}

	.placement-zone:hover,
	.placement-zone.drag-hover {
		background: rgba(212, 168, 67, 0.25);
		border-color: #e5bc5a;
		transform: scale(1.05);
	}

	.empty-drop {
		width: 120px;
		height: 80px;
	}

	.placement-indicator {
		font-size: 24px;
		color: #d4a843;
		font-weight: bold;
	}

	.hint-zone {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 50px;
		height: 50px;
		border: 2px solid rgba(212, 168, 67, 0.5);
		border-radius: 8px;
		background: rgba(212, 168, 67, 0.08);
		flex-shrink: 0;
		animation: hint-pulse 1.5s ease-in-out infinite;
	}

	.hint-indicator {
		font-size: 20px;
		color: #d4a843;
	}

	@keyframes hint-pulse {
		0%, 100% { opacity: 0.6; }
		50% { opacity: 1; }
	}
</style>
