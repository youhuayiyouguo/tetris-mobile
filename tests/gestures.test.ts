import { describe, expect, it } from 'vitest';
import { DEFAULT_GESTURE_CONFIG, GestureRecognizer } from '../src/input/gestures';

describe('Board gesture recognizer [AC-003.1] [AC-001.2]', () => {
  it('recognizes a short tap with tiny jitter as a single rotate [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(1, 100, 100, 0);
    const move = recognizer.pointerMove(1, 106, 103, 30);
    expect(move).toEqual([]);
    const up = recognizer.pointerUp(1, 106, 103, 90);
    expect(up).toEqual(['rotate']);
    expect(recognizer.isTracking).toBe(false);
  });

  it('does not rotate on a long press without movement [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(1, 100, 100, 0);
    const up = recognizer.pointerUp(1, 100, 100, DEFAULT_GESTURE_CONFIG.tapMaxDurationMs + 40);
    expect(up).toEqual([]);
  });

  it('does not rotate when the finger moved beyond the tap distance [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(1, 100, 100, 0);
    const move = recognizer.pointerMove(1, 112, 100, 20);
    expect(move).toEqual([]);
    const up = recognizer.pointerUp(1, 112, 100, 60);
    expect(up).toEqual([]);
  });

  it('emits moveRight every 24px of horizontal drag and no tap on release [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(2, 100, 200, 0);

    const first = recognizer.pointerMove(2, 123, 201, 30);
    expect(first).toEqual([]);
    const second = recognizer.pointerMove(2, 124, 201, 40);
    expect(second).toEqual(['moveRight']);
    const third = recognizer.pointerMove(2, 175, 203, 90);
    expect(third).toEqual(['moveRight', 'moveRight']);
    const up = recognizer.pointerUp(2, 175, 203, 120);
    expect(up).toEqual([]);
  });

  it('emits moveLeft for leftward drags [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(3, 200, 200, 0);
    const move = recognizer.pointerMove(3, 150, 204, 50);
    expect(move).toEqual(['moveLeft', 'moveLeft']);
    const up = recognizer.pointerUp(3, 140, 204, 80);
    expect(up).toEqual([]);
  });

  it('locks to the dominant horizontal axis for diagonal drags [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(4, 100, 100, 0);
    const move = recognizer.pointerMove(4, 130, 109, 40);
    expect(move).toEqual(['moveRight']);
    const up = recognizer.pointerUp(4, 130, 109, 70);
    expect(up).toEqual([]);
  });

  it('emits softDrop every 24px of a slow downward drag without hard dropping [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(5, 150, 100, 0);

    expect(recognizer.pointerMove(5, 151, 123, 100)).toEqual([]);
    expect(recognizer.pointerMove(5, 152, 124, 120)).toEqual(['softDrop']);
    expect(recognizer.pointerMove(5, 152, 172, 300)).toEqual(['softDrop', 'softDrop']);
    const up = recognizer.pointerUp(5, 152, 174, 420);
    expect(up).toEqual([]);
  });

  it('hard drops on a fast downward flick [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(6, 150, 100, 0);
    const up = recognizer.pointerUp(6, 152, 170, 50);
    expect(up).toEqual(['hardDrop']);
  });

  it('hard drops on a fast flick even after intermediate move events emitted soft drops [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(7, 150, 100, 0);
    const move = recognizer.pointerMove(7, 151, 140, 30);
    expect(move).toEqual(['softDrop']);
    const up = recognizer.pointerUp(7, 151, 180, 60);
    expect(up).toEqual(['hardDrop']);
  });

  it('treats a long slow downward drag past 60px as soft drops, never a hard drop [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(8, 150, 100, 0);
    const move = recognizer.pointerMove(8, 150, 150, 300);
    expect(move).toEqual(['softDrop', 'softDrop']);
    const up = recognizer.pointerUp(8, 150, 170, 600);
    expect(up).toEqual([]);
  });

  it('does not hard drop a short quick downward swipe below the fling distance [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(9, 150, 100, 0);
    const move = recognizer.pointerMove(9, 150, 140, 20);
    expect(move).toEqual(['softDrop']);
    const up = recognizer.pointerUp(9, 150, 140, 30);
    expect(up).toEqual([]);
  });

  it('never hard drops or rotates on a horizontal flick [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(10, 100, 100, 0);
    const moveA = recognizer.pointerMove(10, 140, 104, 20);
    expect(moveA).toEqual(['moveRight']);
    const moveB = recognizer.pointerMove(10, 200, 108, 40);
    expect(moveB).toEqual(['moveRight', 'moveRight', 'moveRight']);
    const up = recognizer.pointerUp(10, 200, 108, 50);
    expect(up).toEqual([]);
  });

  it('ignores upward flicks completely [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(11, 100, 200, 0);
    expect(recognizer.pointerMove(11, 100, 150, 40)).toEqual([]);
    expect(recognizer.pointerUp(11, 100, 120, 70)).toEqual([]);
  });

  it('tracks only the first pointer so extra fingers cannot trigger actions [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(1, 100, 100, 0);
    recognizer.pointerDown(2, 300, 300, 10);
    expect(recognizer.pointerMove(2, 400, 300, 20)).toEqual([]);
    expect(recognizer.pointerUp(2, 400, 300, 30)).toEqual([]);
    expect(recognizer.isTracking).toBe(true);

    expect(recognizer.pointerMove(1, 124, 100, 40)).toEqual(['moveRight']);
    expect(recognizer.pointerUp(1, 124, 100, 60)).toEqual([]);
    expect(recognizer.isTracking).toBe(false);
  });

  it('drops in-flight actions when the pointer is cancelled [AC-001.2]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(12, 100, 100, 0);
    expect(recognizer.pointerMove(12, 124, 100, 30)).toEqual(['moveRight']);
    recognizer.pointerCancel(12);
    expect(recognizer.isTracking).toBe(false);
    expect(recognizer.pointerUp(12, 124, 100, 40)).toEqual([]);
  });

  it('resets cleanly so consecutive taps each produce exactly one rotate [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(13, 100, 100, 0);
    expect(recognizer.pointerUp(13, 101, 101, 50)).toEqual(['rotate']);
    recognizer.pointerDown(14, 120, 120, 100);
    expect(recognizer.pointerUp(14, 118, 119, 140)).toEqual(['rotate']);
  });

  it('ignores pointer events that were never started [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    expect(recognizer.pointerMove(99, 10, 10, 0)).toEqual([]);
    expect(recognizer.pointerUp(99, 10, 10, 10)).toEqual([]);
    recognizer.pointerCancel(99);
    expect(recognizer.isTracking).toBe(false);
  });

  it('respects custom gesture configuration thresholds [AC-003.1]', () => {
    const recognizer = new GestureRecognizer({
      ...DEFAULT_GESTURE_CONFIG,
      moveStepPx: 10,
      softDropStepPx: 12,
      tapMaxDurationMs: 100,
    });
    recognizer.pointerDown(1, 0, 0, 0);
    expect(recognizer.pointerMove(1, 21, 0, 20)).toEqual(['moveRight', 'moveRight']);
    recognizer.pointerUp(1, 21, 0, 30);

    recognizer.pointerDown(2, 0, 0, 0);
    expect(recognizer.pointerMove(2, 0, 25, 20)).toEqual(['softDrop', 'softDrop']);
    recognizer.pointerUp(2, 0, 25, 30);

    recognizer.pointerDown(3, 0, 0, 0);
    expect(recognizer.pointerUp(3, 0, 0, 150)).toEqual([]);
  });

  it('reverses horizontal drag direction without lifting the finger so players can fine-tune [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(20, 100, 200, 0);
    expect(recognizer.pointerMove(20, 150, 201, 40)).toEqual(['moveRight', 'moveRight']);
    expect(recognizer.pointerMove(20, 126, 201, 80)).toEqual(['moveLeft']);
    expect(recognizer.pointerMove(20, 100, 201, 120)).toEqual(['moveLeft']);
    expect(recognizer.pointerUp(20, 99, 201, 150)).toEqual([]);
  });

  it('moves symmetrically when dragging left then pulling back right [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(21, 200, 200, 0);
    expect(recognizer.pointerMove(21, 150, 200, 40)).toEqual(['moveLeft', 'moveLeft']);
    expect(recognizer.pointerMove(21, 176, 200, 80)).toEqual(['moveRight']);
    expect(recognizer.pointerUp(21, 176, 200, 100)).toEqual([]);
  });

  it('drops pending pointer actions after reset so a finished gesture cannot fling the next piece [AC-003.1]', () => {
    const recognizer = new GestureRecognizer();
    recognizer.pointerDown(22, 100, 100, 0);
    expect(recognizer.pointerMove(22, 100, 126, 10)).toEqual(['softDrop']);
    recognizer.reset();
    expect(recognizer.isTracking).toBe(false);
    expect(recognizer.pointerMove(22, 100, 152, 20)).toEqual([]);
    expect(recognizer.pointerUp(22, 100, 175, 50)).toEqual([]);
  });
});
