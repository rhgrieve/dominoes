import type { AIDifficulty, GameState, Move } from '@domino/engine';
import { getPlayMoves, playMove } from '@domino/engine';
import { easyStrategy } from './easy';
import { mediumStrategy } from './medium';
import { hardStrategy } from './hard';

/**
 * Get the AI's move. In draw mode, draws tiles first until playable.
 * Returns the final move and the state after any draws.
 * Pass `randomFn` as `ctx.random` in SpacetimeDB reducers (Math.random is forbidden).
 */
export function getServerAIMove(
  state: GameState,
  playerIndex: number,
  difficulty: AIDifficulty,
  randomFn: () => number = Math.random,
): { move: Move; stateAfterDraws: GameState } {
  let currentState = state;

  // In draw mode, draw until we can play or boneyard is empty
  if (state.variant === 'draw') {
    while (true) {
      const plays = getPlayMoves(currentState, playerIndex);
      if (plays.length > 0 || currentState.boneyard.length === 0) break;
      currentState = playMove(currentState, { type: 'draw' });
    }
  }

  let move: Move;
  if (difficulty === 'easy') {
    move = easyStrategy(currentState, playerIndex, randomFn);
  } else if (difficulty === 'medium') {
    move = mediumStrategy(currentState, playerIndex);
  } else {
    move = hardStrategy(currentState, playerIndex);
  }
  return { move, stateAfterDraws: currentState };
}
