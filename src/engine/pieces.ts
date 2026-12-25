import {
  KICKS_I,
  KICKS_JLSTZ,
  ROTATIONS,
  SHAPES,
  SPAWN_X,
  SPAWN_X_O,
  SPAWN_Y,
} from './constants';
import type { Piece, PieceType, Point, Rotation } from './types';

/** Returns a copy of a square matrix rotated 90 degrees clockwise. */
export function rotateMatrixCW(matrix: number[][]): number[][] {
  const size = matrix.length;
  const out: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(0));
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      out[c][size - 1 - r] = matrix[r][c];
    }
  }
  return out;
}

const ROTATED_SHAPES: Record<PieceType, number[][][]> = {} as Record<PieceType, number[][][]>;

for (const type of Object.keys(SHAPES) as PieceType[]) {
  const states: number[][][] = [SHAPES[type]];
  for (let rotation = 1; rotation < ROTATIONS.length; rotation++) {
    states.push(rotateMatrixCW(states[rotation - 1]));
  }
  ROTATED_SHAPES[type] = states;
}

/** Returns the filled-cell matrix for a piece type at a rotation state. */
export function getShape(type: PieceType, rotation: Rotation): number[][] {
  return ROTATED_SHAPES[type][rotation];
}

/** Returns the absolute board coordinates of every filled cell of a piece. */
export function getCells(piece: Piece): Point[] {
  const matrix = getShape(piece.type, piece.rotation);
  const cells: Point[] = [];
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c] === 1) {
        cells.push({ x: piece.x + c, y: piece.y + r });
      }
    }
  }
  return cells;
}

/** Creates a new piece at the standard spawn position. */
export function spawnPiece(type: PieceType): Piece {
  return {
    type,
    rotation: 0,
    x: type === 'O' ? SPAWN_X_O : SPAWN_X,
    y: SPAWN_Y,
  };
}

/** Returns SRS wall-kick offsets for a clockwise rotation from `from` to `to`. */
export function getKickOffsets(
  type: PieceType,
  from: Rotation,
  to: Rotation,
): ReadonlyArray<readonly [number, number]> {
  if (type === 'O') return [[0, 0]];
  const table = type === 'I' ? KICKS_I : KICKS_JLSTZ;
  return table[`${from}>${to}`] ?? [[0, 0]];
}
