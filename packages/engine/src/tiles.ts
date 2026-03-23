import type { Domino } from './types';

export function shuffleTiles(tiles: readonly Domino[], random: () => number = Math.random): Domino[] {
	const shuffled = [...tiles];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
}

export function dealTiles(
	tiles: Domino[],
	playerCount: number
): { hands: Domino[][]; remaining: Domino[] } {
	const tilesPerPlayer = playerCount <= 2 ? 7 : 5;
	const hands: Domino[][] = [];

	for (let i = 0; i < playerCount; i++) {
		hands.push(tiles.slice(i * tilesPerPlayer, (i + 1) * tilesPerPlayer));
	}

	const remaining = tiles.slice(playerCount * tilesPerPlayer);
	return { hands, remaining };
}
