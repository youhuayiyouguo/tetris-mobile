// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createGame, hardDrop, moveHorizontal, setPaused, tick } from '../src/engine/engine';
import type { GameState } from '../src/engine/types';
import { bindAutoPause, type VisibilitySource } from '../src/input/visibility';

function setVisibility(value: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => value,
  });
}

function dispatchVisibility(): void {
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
  setVisibility('visible');
});

describe('visibilitychange auto pause [AC-004.1]', () => {
  it('calls the hidden callback when the document becomes hidden [AC-004.1]', () => {
    let hiddenCount = 0;
    const unbind = bindAutoPause(document, () => {
      hiddenCount++;
    });

    setVisibility('visible');
    dispatchVisibility();
    expect(hiddenCount).toBe(0);

    setVisibility('hidden');
    dispatchVisibility();
    expect(hiddenCount).toBe(1);

    setVisibility('visible');
    dispatchVisibility();
    expect(hiddenCount).toBe(1);

    setVisibility('hidden');
    dispatchVisibility();
    expect(hiddenCount).toBe(2);

    unbind();
    setVisibility('hidden');
    dispatchVisibility();
    expect(hiddenCount).toBe(2);
  });

  it('pauses a live game on hidden and refuses to resume automatically on visible [AC-004.1]', () => {
    let state: GameState = tick(createGame({ seed: 77 }), 400);
    const unbind = bindAutoPause(document, () => {
      state = setPaused(state, true);
    });

    const beforePause = structuredClone(state);
    setVisibility('hidden');
    dispatchVisibility();
    expect(state.status).toBe('paused');

    expect(tick(state, 5000)).toBe(state);
    expect(moveHorizontal(state, 1)).toBe(state);
    expect(hardDrop(state)).toBe(state);
    expect({ ...state, status: beforePause.status }).toEqual(beforePause);

    setVisibility('visible');
    dispatchVisibility();
    expect(state.status).toBe('paused');

    state = setPaused(state, false);
    expect(state.status).toBe('playing');
    expect(tick(state, 400).current!.y).toBe(beforePause.current!.y + 1);
    unbind();
  });

  it('supports any injectable visibility source without a DOM [AC-004.1]', () => {
    const listeners = new Set<() => void>();
    let visibility = 'visible';
    const source: VisibilitySource = {
      get visibilityState() {
        return visibility;
      },
      addEventListener: (type, listener) => {
        if (type === 'visibilitychange') listeners.add(listener);
      },
      removeEventListener: (type, listener) => {
        if (type === 'visibilitychange') listeners.delete(listener);
      },
    };

    let calls = 0;
    const unbind = bindAutoPause(source, () => {
      calls++;
    });
    expect(listeners.size).toBe(1);

    listeners.forEach((listener) => listener());
    expect(calls).toBe(0);

    visibility = 'hidden';
    listeners.forEach((listener) => listener());
    expect(calls).toBe(1);

    unbind();
    expect(listeners.size).toBe(0);
  });
});
