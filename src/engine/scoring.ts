import {
  BASE_DROP_INTERVAL,
  LINE_SCORES,
  LINES_PER_LEVEL,
  MIN_DROP_INTERVAL,
  SPEED_FACTOR,
} from './constants';

/** Points for clearing `cleared` lines at the given level (0-4 lines supported). */
export function scoreForLines(cleared: number, level: number): number {
  const base = LINE_SCORES[cleared] ?? 0;
  return base * level;
}

/** Level derived from the cumulative number of cleared lines (level 1 from 0-9 lines). */
export function levelForLines(totalLines: number): number {
  return Math.floor(Math.max(0, totalLines) / LINES_PER_LEVEL) + 1;
}

/** Gravity interval in ms for a level: 800 * 0.85^(level-1), floored at 60ms. */
export function dropIntervalMs(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  const interval = BASE_DROP_INTERVAL * Math.pow(SPEED_FACTOR, safeLevel - 1);
  return Math.max(MIN_DROP_INTERVAL, interval);
}
