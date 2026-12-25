import type { PieceType, Rotation } from './types';

export const COLS = 10;
export const ROWS = 20;

export const PIECE_TYPES: readonly PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export const SPAWN_Y = 0;
export const SPAWN_X = 3;
export const SPAWN_X_O = 4;

/** Base score for clearing 0/1/2/3/4 lines at level 1. */
export const LINE_SCORES: readonly number[] = [0, 100, 300, 500, 800];
export const LINES_PER_LEVEL = 10;

/** Gravity curve: 800ms at level 1, multiplied by 0.85 per level, floored at 60ms. */
export const BASE_DROP_INTERVAL = 800;
export const SPEED_FACTOR = 0.85;
export const MIN_DROP_INTERVAL = 60;

/** Neon palette for the dark theme. */
export const PIECE_COLORS: Record<PieceType, string> = {
  I: '#22E5FF',
  O: '#FFE14D',
  T: '#C35BFF',
  S: '#3DFF8B',
  Z: '#FF4D6D',
  J: '#4D7CFF',
  L: '#FF9A3D',
};

/**
 * Spawn-state shape matrices following SRS.
 * I uses a 4x4 box, O a 2x2 box and J/L/S/T/Z a 3x3 box.
 */
export const SHAPES: Record<PieceType, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

/**
 * SRS wall-kick candidates in screen coordinates (x right, y down).
 * Converted from the official SRS tables (where y points up) by negating y.
 * Key format: `${fromRotation}>${toRotation}`.
 */
export type KickTable = Record<string, ReadonlyArray<readonly [number, number]>>;

export const KICKS_JLSTZ: KickTable = {
  '0>1': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '1>0': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
  '1>2': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
  '2>1': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '2>3': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  '3>2': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '3>0': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '0>3': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
};

export const KICKS_I: KickTable = {
  '0>1': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, 1],
    [1, -2],
  ],
  '1>0': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, -1],
    [-1, 2],
  ],
  '1>2': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, -2],
    [2, 1],
  ],
  '2>1': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, 2],
    [-2, -1],
  ],
  '2>3': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, -1],
    [-1, 2],
  ],
  '3>2': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, 1],
    [1, -2],
  ],
  '3>0': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, 2],
    [-2, -1],
  ],
  '0>3': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, -2],
    [2, 1],
  ],
};

export const ROTATIONS: readonly Rotation[] = [0, 1, 2, 3];
