import { describe, expect, it } from 'vitest';
import {
  BASE_DROP_INTERVAL,
  LINE_SCORES,
  LINES_PER_LEVEL,
  MIN_DROP_INTERVAL,
} from '../src/engine/constants';
import { dropIntervalMs, levelForLines, scoreForLines } from '../src/engine/scoring';

describe('Scoring, levels and gravity curve [AC-002.2]', () => {
  it('uses the 100/300/500/800 table for 1-4 cleared lines [AC-002.2]', () => {
    expect(LINE_SCORES).toEqual([0, 100, 300, 500, 800]);
    expect(scoreForLines(0, 1)).toBe(0);
    expect(scoreForLines(1, 1)).toBe(100);
    expect(scoreForLines(2, 1)).toBe(300);
    expect(scoreForLines(3, 1)).toBe(500);
    expect(scoreForLines(4, 1)).toBe(800);
    expect(scoreForLines(5, 1)).toBe(0);
  });

  it('multiplies line scores by the current level [AC-002.2]', () => {
    for (const level of [1, 2, 3, 5, 10]) {
      expect(scoreForLines(1, level)).toBe(100 * level);
      expect(scoreForLines(2, level)).toBe(300 * level);
      expect(scoreForLines(3, level)).toBe(500 * level);
      expect(scoreForLines(4, level)).toBe(800 * level);
    }
    expect(scoreForLines(4, 2)).toBe(1600);
    expect(scoreForLines(3, 4)).toBe(2000);
  });

  it('promotes to the next level after every 10 total cleared lines [AC-002.2]', () => {
    expect(LINES_PER_LEVEL).toBe(10);
    const expected: Array<[number, number]> = [
      [0, 1],
      [1, 1],
      [9, 1],
      [10, 2],
      [11, 2],
      [19, 2],
      [20, 3],
      [29, 3],
      [30, 4],
      [99, 10],
      [100, 11],
    ];
    for (const [lines, level] of expected) {
      expect(levelForLines(lines)).toBe(level);
    }
    expect(levelForLines(-5)).toBe(1);
  });

  it('starts at 800ms at level 1 and gets strictly faster with each level [AC-002.2]', () => {
    expect(BASE_DROP_INTERVAL).toBe(800);
    expect(MIN_DROP_INTERVAL).toBe(60);
    expect(dropIntervalMs(1)).toBe(800);
    for (let level = 1; level < 16; level++) {
      expect(dropIntervalMs(level + 1)).toBeLessThan(dropIntervalMs(level));
    }
    expect(dropIntervalMs(2)).toBeCloseTo(680, 5);
    expect(dropIntervalMs(3)).toBeCloseTo(578, 5);
  });

  it('clamps the gravity interval at a 60ms floor and never increases [AC-002.2]', () => {
    expect(dropIntervalMs(17)).toBe(60);
    for (const level of [17, 18, 20, 50, 100, 1000]) {
      expect(dropIntervalMs(level)).toBe(60);
    }
    for (let level = 1; level < 100; level++) {
      expect(dropIntervalMs(level + 1)).toBeLessThanOrEqual(dropIntervalMs(level));
      expect(dropIntervalMs(level)).toBeGreaterThanOrEqual(MIN_DROP_INTERVAL);
    }
    expect(dropIntervalMs(0)).toBe(800);
  });
});
