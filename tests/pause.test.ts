import { describe, expect, it } from 'vitest';
import { createGame, hardDrop, moveHorizontal, rotateCW, setPaused, softDrop, tick, togglePause } from '../src/engine/engine';
import type { GameState } from '../src/engine/types';

function advance(state: GameState): GameState {
  let next = tick(state, 950);
  next = moveHorizontal(next, -1);
  next = moveHorizontal(next, 1);
  next = rotateCW(next);
  next = softDrop(next);
  return next;
}

describe('Pause freezes the game completely [AC-004.1]', () => {
  it('setPaused switches betweeen playing and paused only on valid transitions [AC-004.1]', () => {
    const playing = createGame({ seed: 12 });
    const paused = setPaused(playing, true);
    expect(paused.status).toBe('paused');
    expect(playing.status).toBe('playing');
    expect(setPaused(paused, true)).toBe(paused);
    const resumed = setPaused(paused, false);
    expect(resumed.status).toBe('playing');
    expect(setPaused(resumed, false)).toBe(resumed);
    expect(togglePause(playing).status).toBe('paused');
    expect(togglePause(paused).status).toBe('playing');
  });

  it('togglePause never pauses or alters a finished game [AC-004.1]', () => {
    const over: GameState = { ...createGame({ seed: 13 }), status: 'gameover' };
    expect(togglePause(over)).toBe(over);
    expect(setPaused(over, true)).toBe(over);
    expect(setPaused(over, false)).toBe(over);
  });

  it('freezes gravity, drop timer and all player inputs while paused [AC-004.1]', () => {
    const active = advance(createGame({ seed: 14 }));
    const paused = setPaused(active, true);
    const snapshot = structuredClone(paused);

    expect(tick(paused, 60_000)).toBe(paused);
    expect(moveHorizontal(paused, -1)).toBe(paused);
    expect(moveHorizontal(paused, 1)).toBe(paused);
    expect(rotateCW(paused)).toBe(paused);
    expect(softDrop(paused)).toBe(paused);
    expect(hardDrop(paused)).toBe(paused);
    expect(togglePause(paused).status).toBe('playing');

    expect(paused).toEqual(snapshot);
    expect(paused.dropElapsed).toBe(active.dropElapsed);
    expect(paused.board).toEqual(active.board);
    expect(paused.score).toBe(active.score);
  });

  it('preserves the exact drop timer and resumes gravity from the same point [AC-004.1]', () => {
    const base = tick(createGame({ seed: 15 }), 500);
    expect(base.dropElapsed).toBe(500);
    const paused = setPaused(base, true);
    expect(paused.dropElapsed).toBe(500);
    expect(tick(paused, 10_000).dropElapsed).toBe(500);

    const resumed = setPaused(paused, false);
    expect(resumed.current).toEqual(base.current);
    const before = tick(resumed, 299);
    expect(before.current!.y).toBe(base.current!.y);
    expect(before.dropElapsed).toBe(799);
    const after = tick(before, 1);
    expect(after.current!.y).toBe(base.current!.y + 1);
    expect(after.dropElapsed).toBe(0);
  });

  it('drops inputs that arrive while paused without touching board state [AC-004.1]', () => {
    const paused = setPaused(createGame({ seed: 16 }), true);
    const boardBefore = structuredClone(paused.board);
    const result = advance(paused);
    expect(result).toBe(paused);
    expect(result.board).toEqual(boardBefore);
    expect(result.score).toBe(0);
    expect(result.lines).toBe(0);
    expect(result.level).toBe(1);
    expect(result.status).toBe('paused');
  });
});
