<script lang="ts">
	import type { Domino } from '$lib/engine/types';

	let {
		domino = null,
		size = 'hand',
		selected = false,
		highlighted = false,
		vertical = false,
		flipped = false
	}: {
		domino?: Domino | null;
		size?: 'hand' | 'board';
		selected?: boolean;
		highlighted?: boolean;
		vertical?: boolean;
		flipped?: boolean;
	} = $props();

	// When flipped, swap which half renders first vs second
	// Normal: first=low, second=high
	// Flipped: first=high, second=low
	const firstPip = $derived(domino ? (flipped ? domino.high : domino.low) : 0);
	const secondPip = $derived(domino ? (flipped ? domino.low : domino.high) : 0);

	// Pip positions for values 0-6 on a half-tile (3x3 grid)
	const pipPositions: Record<number, [number, number][]> = {
		0: [],
		1: [[1, 1]],
		2: [
			[0, 0],
			[2, 2]
		],
		3: [
			[0, 0],
			[1, 1],
			[2, 2]
		],
		4: [
			[0, 0],
			[2, 0],
			[0, 2],
			[2, 2]
		],
		5: [
			[0, 0],
			[2, 0],
			[1, 1],
			[0, 2],
			[2, 2]
		],
		6: [
			[0, 0],
			[2, 0],
			[0, 1],
			[2, 1],
			[0, 2],
			[2, 2]
		]
	};

	const scale = $derived(size === 'hand' ? 1 : 0.75);
	const width = $derived(vertical ? 40 * scale : 76 * scale);
	const height = $derived(vertical ? 76 * scale : 40 * scale);
</script>

{#if domino}
	<svg
		viewBox={vertical ? '0 0 40 76' : '0 0 76 40'}
		{width}
		{height}
		class="tile"
		class:selected
		class:highlighted
		role="img"
		aria-label="{domino.low}-{domino.high}"
	>
		<!-- Tile background -->
		<rect
			x="1"
			y="1"
			width={vertical ? 38 : 74}
			height={vertical ? 74 : 38}
			rx="4"
			ry="4"
			fill="#f5f0e6"
			stroke={highlighted ? '#d4a843' : selected ? '#d4a843' : '#c4b89a'}
			stroke-width={highlighted || selected ? 2 : 1}
		/>

		<!-- Divider line -->
		{#if vertical}
			<line x1="4" y1="38" x2="36" y2="38" stroke="#999" stroke-width="1" />
		{:else}
			<line x1="38" y1="4" x2="38" y2="36" stroke="#999" stroke-width="1" />
		{/if}

		<!-- Pips for first half (left or top) -->
		{#each pipPositions[firstPip] as [px, py]}
			<circle
				cx={8 + px * 10}
				cy={8 + py * 10}
				r="3"
				fill="#333"
			/>
		{/each}

		<!-- Pips for second half (right or bottom) -->
		{#each pipPositions[secondPip] as [px, py]}
			<circle
				cx={vertical ? 8 + px * 10 : 46 + px * 10}
				cy={vertical ? 46 + py * 10 : 8 + py * 10}
				r="3"
				fill="#333"
			/>
		{/each}
	</svg>
{:else}
	<!-- Face-down tile -->
	<svg
		viewBox={vertical ? '0 0 40 76' : '0 0 76 40'}
		{width}
		{height}
		class="tile face-down"
		role="img"
		aria-label="face-down tile"
	>
		<rect
			x="1"
			y="1"
			width={vertical ? 38 : 74}
			height={vertical ? 74 : 38}
			rx="4"
			ry="4"
			fill="#2a2a3a"
			stroke="#444"
			stroke-width="1"
		/>
		<!-- Decorative pattern -->
		<rect
			x="5"
			y="5"
			width={vertical ? 30 : 66}
			height={vertical ? 66 : 30}
			rx="2"
			ry="2"
			fill="none"
			stroke="#555"
			stroke-width="0.5"
		/>
	</svg>
{/if}

<style>
	.tile {
		cursor: pointer;
		transition: transform 0.15s ease;
		filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.3));
	}

	.tile.selected {
		transform: translateY(-8px);
		filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.4));
	}

	.tile.highlighted {
		filter: drop-shadow(0 0 8px rgba(212, 168, 67, 0.6));
	}

	.face-down {
		cursor: default;
	}
</style>
