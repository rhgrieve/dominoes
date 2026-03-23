export interface Domino {
	readonly id: string;
	readonly high: number;
	readonly low: number;
	readonly isDouble: boolean;
	readonly pipSum: number;
}

export function createDomino(a: number, b: number): Domino {
	const high = Math.max(a, b);
	const low = Math.min(a, b);
	return {
		id: `${low}-${high}`,
		high,
		low,
		isDouble: high === low,
		pipSum: high + low
	};
}

export const DOUBLE_SIX_SET: readonly Domino[] = (() => {
	const tiles: Domino[] = [];
	for (let high = 0; high <= 6; high++) {
		for (let low = 0; low <= high; low++) {
			tiles.push(createDomino(low, high));
		}
	}
	return tiles;
})();

export type PlayerType = 'human' | 'ai';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type BoardEnd = 'left' | 'right';
export type GamePhase = 'menu' | 'playing' | 'round-end' | 'game-over';
export type GameMode = 'single' | 'multi';
export type GameVariant = 'block' | 'draw';

export interface Player {
	readonly id: number;
	readonly name: string;
	readonly type: PlayerType;
	readonly difficulty: AIDifficulty | null;
	hand: Domino[];
	score: number;
}

export interface BoardState {
	readonly chain: PlacedTile[];
	readonly leftEnd: number | null;
	readonly rightEnd: number | null;
}

export interface PlacedTile {
	readonly domino: Domino;
	readonly exposedEnd: number;
	readonly end: BoardEnd;
}

export interface PlayMove {
	readonly type: 'play';
	readonly domino: Domino;
	readonly end: BoardEnd;
}

export interface PassMove {
	readonly type: 'pass';
}

export interface DrawMove {
	readonly type: 'draw';
}

export type Move = PlayMove | PassMove | DrawMove;

export interface GameConfig {
	readonly players: {
		name: string;
		type: PlayerType;
		difficulty: AIDifficulty | null;
	}[];
	readonly variant: GameVariant;
	readonly mode: GameMode;
	readonly targetScore: number;
}

export interface RoundResult {
	readonly winnerId: number | null;
	readonly points: number;
	readonly remainingPips: Map<number, number>;
	readonly blocked: boolean;
}

export interface GameState {
	readonly players: Player[];
	readonly board: BoardState;
	readonly boneyard: Domino[];
	readonly currentPlayerIndex: number;
	readonly phase: GamePhase;
	readonly variant: GameVariant;
	readonly mode: GameMode;
	readonly targetScore: number;
	readonly roundNumber: number;
	readonly consecutivePasses: number;
	readonly roundResult: RoundResult | null;
	readonly winnerId: number | null;
}
