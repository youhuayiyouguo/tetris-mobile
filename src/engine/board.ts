import { COLS, ROWS } from './constants';
import { getCells } from './pieces';
import type { Board, Cell, Piece } from './types';

/** Creates an empty 20x10 board. */
export function createBoard(): Board {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
}

/** Shallow-copies every row so the result can be mutated independently. */
export function cloneBoard(board: Board): Board {
  return board.map((row) => row.slice());
}

/**
 * Returns true when every filled cell of the piece is inside the playfield
 * (0 <= x < COLS, 0 <= y < ROWS) and does not overlap a settled cell.
 * Rejecting negative rows guarantees a rotated/locked piece can never lose cells
 * above the board or be placed out of bounds.
 */
export function isValidPosition(board: Board, piece: Piece): boolean {
  for (const cell of getCells(piece)) {
    if (cell.x < 0 || cell.x >= COLS || cell.y < 0 || cell.y >= ROWS) return false;
    if (board[cell.y][cell.x] !== null) return false;
  }
  return true;
}

/** Returns a new board with the piece's cells written into it. */
export function mergePiece(board: Board, piece: Piece): Board {
  const next = cloneBoard(board);
  for (const cell of getCells(piece)) {
    if (cell.y >= 0 && cell.y < ROWS && cell.x >= 0 && cell.x < COLS) {
      next[cell.y][cell.x] = piece.type;
    }
  }
  return next;
}

/** Returns the row indices that are completely filled. */
export function findFullRows(board: Board): number[] {
  const rows: number[] = [];
  for (let y = 0; y < board.length; y++) {
    if (board[y].every((cell) => cell !== null)) rows.push(y);
  }
  return rows;
}

/** Removes every full row, shifts rows above down and prepends empty rows at the top. */
export function clearFullLines(board: Board): { board: Board; cleared: number } {
  const remaining = board.filter((row) => row.some((cell) => cell === null)).map((row) => row.slice());
  const cleared = board.length - remaining.length;
  while (remaining.length < board.length) {
    remaining.unshift(Array<Cell>(COLS).fill(null));
  }
  return { board: remaining, cleared };
}
