// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COLS, ROWS } from '../src/engine/constants';
import { createBoard } from '../src/engine/board';
import { createGame, getGhostPiece, softDrop } from '../src/engine/engine';
import type { GameState } from '../src/engine/types';
import { STORAGE_KEYS, saveBestScore, type KeyValueStorage } from '../src/storage/preferences';
import { bootApp, type AppHandle } from '../src/ui/app';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

class MemoryStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  setCalls: Array<[string, string]> = [];

  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.setCalls.push([key, value]);
    this.data.set(key, value);
  }
}

interface PointerInit {
  id?: number;
  x?: number;
  y?: number;
  time?: number;
  button?: number;
  pointerType?: string;
}

function pointerEvent(type: string, init: PointerInit = {}): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    pointerId: { value: init.id ?? 1 },
    pointerType: { value: init.pointerType ?? 'touch' },
    button: { value: init.button ?? 0 },
    clientX: { value: init.x ?? 0 },
    clientY: { value: init.y ?? 0 },
    timeStamp: { value: init.time ?? 0 },
  });
  return event;
}

function loadMarkup(): void {
  const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
  const match = html.match(/<body[^>]*>([\s\S]*?)<\/body>/);
  if (!match) throw new Error('index.html body not found');
  document.body.innerHTML = match[1].replace(/<script[\s\S]*?<\/script>/g, '');
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`missing #${id}`);
  return element as T;
}

/** Board and piece set up so one hard drop clears exactly one line for 100 points. */
function oneLineClearState(seed = 11): GameState {
  const base = createGame({ seed });
  const board = createBoard();
  for (let x = 1; x < COLS; x++) board[ROWS - 1][x] = 'Z';
  return {
    ...base,
    board,
    current: { type: 'I', rotation: 1, x: -2, y: 16 },
    score: 0,
    lines: 0,
    level: 1,
  };
}

/** Same clearable row plus blocked top rows so the post-clear spawn triggers Game Over. */
function lineClearThenGameOverState(seed = 13): GameState {
  const base = oneLineClearState(seed);
  const board = base.board.map((row) => row.slice());
  for (let y = 0; y <= 3; y++) {
    for (let x = 1; x < COLS; x++) board[y][x] = 'Z';
  }
  return { ...base, board };
}

describe('App controller regression tests [AC-003.1] [AC-004.1]', () => {
  let storage: MemoryStorage;
  let handle: AppHandle | null = null;
  let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    storage = new MemoryStorage();
    loadMarkup();
    originalGetContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: () => null,
    });
  });

  afterEach(() => {
    handle?.destroy();
    handle = null;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: originalGetContext,
    });
    document.body.innerHTML = '';
  });

  it('does not hard drop the newly spawned piece when a fling starts near the floor [AC-003.1]', () => {
    const base = createGame({ seed: 42 });
    const ghost = getGhostPiece(base);
    expect(ghost).not.toBeNull();
    const restingY = ghost!.y;
    expect(restingY).toBeGreaterThan(1);
    const nearFloor: GameState = { ...base, current: { ...base.current!, y: restingY - 1 } };
    const expected = softDrop({ ...nearFloor, current: { ...nearFloor.current!, y: restingY } });

    handle = bootApp({ initialState: nearFloor, storage });
    const canvas = byId<HTMLCanvasElement>('board');

    canvas.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 100, time: 1000 }));
    canvas.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 100, y: 126, time: 1010 }));
    canvas.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 100, y: 152, time: 1020 }));
    canvas.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 100, y: 175, time: 1050 }));

    const state = handle.getState();
    expect(state.board).toEqual(expected.board);
    expect(state.current).toEqual(expected.current);
    expect(state.current?.y).toBe(0);
    expect(state.board.flat().filter((cell) => cell !== null)).toHaveLength(4);
    expect(state.status).toBe('playing');
  });

  it('keeps a held button active when another pointer releases elsewhere [AC-003.1]', () => {
    handle = bootApp({ storage });
    const btnLeft = byId<HTMLButtonElement>('btn-left');

    btnLeft.dispatchEvent(pointerEvent('pointerdown', { id: 1, time: 1000 }));
    expect(btnLeft.classList.contains('pressed')).toBe(true);

    window.dispatchEvent(pointerEvent('pointerup', { id: 2, time: 1030 }));
    expect(btnLeft.classList.contains('pressed')).toBe(true);

    window.dispatchEvent(pointerEvent('pointercancel', { id: 2, time: 1040 }));
    expect(btnLeft.classList.contains('pressed')).toBe(true);

    btnLeft.dispatchEvent(pointerEvent('pointerup', { id: 1, time: 1060 }));
    expect(btnLeft.classList.contains('pressed')).toBe(false);
  });

  it('cancels the opposite direction hold when left and right are pressed together [AC-003.1]', () => {
    handle = bootApp({ storage });
    const btnLeft = byId<HTMLButtonElement>('btn-left');
    const btnRight = byId<HTMLButtonElement>('btn-right');

    btnLeft.dispatchEvent(pointerEvent('pointerdown', { id: 1, time: 1000 }));
    expect(btnLeft.classList.contains('pressed')).toBe(true);

    btnRight.dispatchEvent(pointerEvent('pointerdown', { id: 2, time: 1010 }));
    expect(btnLeft.classList.contains('pressed')).toBe(false);
    expect(btnRight.classList.contains('pressed')).toBe(true);

    window.dispatchEvent(pointerEvent('pointerup', { id: 1, time: 1020 }));
    expect(btnRight.classList.contains('pressed')).toBe(true);

    window.dispatchEvent(pointerEvent('pointerup', { id: 2, time: 1030 }));
    expect(btnRight.classList.contains('pressed')).toBe(false);
  });

  it('persists a live record immediately and keeps it across restart and reload [AC-004.1]', () => {
    saveBestScore(storage, 50);
    handle = bootApp({ initialState: oneLineClearState(), storage });

    byId<HTMLButtonElement>('btn-drop').dispatchEvent(pointerEvent('pointerdown', { id: 5, time: 2000 }));

    let state = handle.getState();
    expect(state.score).toBe(100);
    expect(state.lines).toBe(1);
    expect(state.status).toBe('playing');
    expect(storage.getItem(STORAGE_KEYS.bestScore)).toBe('100');
    expect(byId('best').textContent).toBe('100');

    byId<HTMLButtonElement>('btn-restart').click();
    state = handle.getState();
    expect(state.score).toBe(0);
    expect(state.lines).toBe(0);
    expect(state.level).toBe(1);
    expect(state.status).toBe('playing');
    expect(state.board.every((row) => row.every((cell) => cell === null))).toBe(true);
    expect(storage.getItem(STORAGE_KEYS.bestScore)).toBe('100');
    expect(byId('best').textContent).toBe('100');

    handle.destroy();
    handle = bootApp({ storage });
    expect(byId('best').textContent).toBe('100');
    expect(storage.getItem(STORAGE_KEYS.bestScore)).toBe('100');
  });

  it('shows the new-record badge on Game Over after a live record and resets fully on replay [AC-004.1]', () => {
    saveBestScore(storage, 50);
    handle = bootApp({ initialState: lineClearThenGameOverState(), storage });

    byId<HTMLButtonElement>('btn-drop').dispatchEvent(pointerEvent('pointerdown', { id: 6, time: 3000 }));

    let state = handle.getState();
    expect(state.status).toBe('gameover');
    expect(state.score).toBe(100);
    expect(byId('overlay').classList.contains('hidden')).toBe(false);
    expect(byId('overlay-title').textContent).toBe('游戏结束');
    expect(byId('final-score').textContent).toBe('100');
    expect(byId('final-best').textContent).toBe('100');
    expect(byId('record-badge').classList.contains('hidden')).toBe(false);
    expect(storage.getItem(STORAGE_KEYS.bestScore)).toBe('100');

    byId<HTMLButtonElement>('btn-again').click();
    state = handle.getState();
    expect(state.status).toBe('playing');
    expect(state.score).toBe(0);
    expect(state.lines).toBe(0);
    expect(state.level).toBe(1);
    expect(state.board.every((row) => row.every((cell) => cell === null))).toBe(true);
    expect(byId('overlay').classList.contains('hidden')).toBe(true);
    expect(byId('best').textContent).toBe('100');
    expect(storage.getItem(STORAGE_KEYS.bestScore)).toBe('100');
  });

  it('still hard drops the current piece on a quick downward fling [AC-003.1]', () => {
    handle = bootApp({ initialState: createGame({ seed: 5 }), storage });
    const canvas = byId<HTMLCanvasElement>('board');

    canvas.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 100, time: 1000 }));
    canvas.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 100, y: 190, time: 1050 }));

    const state = handle.getState();
    expect(state.status).toBe('playing');
    expect(state.board.flat().filter((cell) => cell !== null)).toHaveLength(4);
    expect(state.current?.y).toBe(0);
  });

  it('lets a horizontal drag reverse without lifting the finger and fine-tune the piece [AC-003.1]', () => {
    const base = createGame({ seed: 9 });
    const startX = base.current!.x;
    handle = bootApp({ initialState: base, storage });
    const canvas = byId<HTMLCanvasElement>('board');

    canvas.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 300, time: 1000 }));
    canvas.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 148, y: 301, time: 1040 }));
    expect(handle.getState().current?.x).toBe(startX + 2);
    canvas.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 124, y: 301, time: 1080 }));
    expect(handle.getState().current?.x).toBe(startX + 1);
    canvas.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 124, y: 301, time: 1120 }));
    expect(handle.getState().current?.x).toBe(startX + 1);
  });
});
