import { describe, expect, it } from 'vitest';
import { COLS, PIECE_TYPES, ROWS } from '../src/engine/constants';
import { clearFullLines, createBoard, findFullRows, isValidPosition, mergePiece } from '../src/engine/board';
import { spawnPiece } from '../src/engine/pieces';
import type { Board, Piece } from '../src/engine/types';

function fillRow(board: Board, row: number, value: Piece['type'] = 'J'): void {
  for (let x = 0; x < COLS; x++) board[row][x] = value;
}

describe('Board collision and line clearing [AC-002.1]', () => {
  it('creates a 20-row by 10-column empty board [AC-002.1]', () => {
    const board = createBoard();
    expect(board).toHaveLength(ROWS);
    expect(ROWS).toBe(20);
    expect(COLS).toBe(10);
    for (const row of board) {
      expect(row).toHaveLength(COLS);
      expect(row.every((cell) => cell === null)).toBe(true);
    }
  });

  it('rejects pieces outside the 10x20 playfield on every edge [AC-002.1]', () => {
    const board = createBoard();
    const o = (x: number, y: number): Piece => ({ type: 'O', rotation: 0, x, y });

    expect(isValidPosition(board, o(4, 0))).toBe(true);
    expect(isValidPosition(board, o(-1, 0))).toBe(false);
    expect(isValidPosition(board, o(9, 0))).toBe(false);
    expect(isValidPosition(board, o(8, 18))).toBe(true);
    expect(isValidPosition(board, o(8, 19))).toBe(false);
    expect(isValidPosition(board, o(4, -1))).toBe(false);

    const verticalI: Piece = { type: 'I', rotation: 1, x: -2, y: 0 };
    expect(isValidPosition(board, verticalI)).toBe(true);
    expect(isValidPosition(board, { ...verticalI, x: -3 })).toBe(false);
    expect(isValidPosition(board, { ...verticalI, x: 7 })).toBe(true);
    expect(isValidPosition(board, { ...verticalI, x: 8 })).toBe(false);
    expect(isValidPosition(board, { ...verticalI, y: 16 })).toBe(true);
    expect(isValidPosition(board, { ...verticalI, y: 17 })).toBe(false);
  });

  it('detects collisions against settled blocks [AC-002.1]', () => {
    const board = createBoard();
    board[1][4] = 'Z';
    const o = (x: number, y: number): Piece => ({ type: 'O', rotation: 0, x, y });

    expect(isValidPosition(board, o(4, 0))).toBe(false);
    expect(isValidPosition(board, o(3, 0))).toBe(false);
    expect(isValidPosition(board, o(2, 0))).toBe(true);
    expect(isValidPosition(board, o(5, 0))).toBe(true);
    expect(isValidPosition(board, o(4, 2))).toBe(true);
    expect(isValidPosition(board, o(4, -1))).toBe(false);
  });

  it('merges a piece into a new board without mutating the original [AC-002.1]', () => {
    const board = createBoard();
    const snapshot = structuredClone(board);
    const piece: Piece = { type: 'T', rotation: 0, x: 3, y: 5 };
    const merged = mergePiece(board, piece);

    expect(board).toEqual(snapshot);
    expect(merged).not.toBe(board);
    expect(merged[5][4]).toBe('T');
    expect(merged[6][3]).toBe('T');
    expect(merged[6][4]).toBe('T');
    expect(merged[6][5]).toBe('T');
    expect(merged[5][3]).toBeNull();
    expect(merged[7][4]).toBeNull();
    expect(isValidPosition(merged, piece)).toBe(false);
  });

  it('clears a single full bottom row, shifts rows above down and preserves cells [AC-002.1]', () => {
    const board = createBoard();
    board[19][0] = 'L';
    fillRow(board, 19, 'J');
    board[18][2] = 'S';
    const snapshot = structuredClone(board);

    const result = clearFullLines(board);
    expect(result.cleared).toBe(1);
    expect(board).toEqual(snapshot);
    expect(result.board).toHaveLength(ROWS);
    expect(findFullRows(result.board)).toEqual([]);
    expect(result.board[19][2]).toBe('S');
    expect(result.board[18].every((cell) => cell === null)).toBe(true);
  });

  it('clears multiple rows (1-4) and drops remaining rows by the cleared count [AC-002.1]', () => {
    for (let clearedRows = 1; clearedRows <= 4; clearedRows++) {
      const board = createBoard();
      board[ROWS - clearedRows - 1][0] = 'T';
      for (let r = ROWS - clearedRows; r < ROWS; r++) {
        fillRow(board, r, 'Z');
      }
      const { board: next, cleared } = clearFullLines(board);
      expect(cleared).toBe(clearedRows);
      expect(findFullRows(next)).toEqual([]);
      expect(next[ROWS - 1][0]).toBe('T');
      for (let r = 0; r < ROWS - clearedRows; r++) {
        expect(next[r].every((cell) => cell === null)).toBe(true);
      }
    }
  });

  it('clears non-adjacent full rows and preserves relative order of remaining rows [AC-002.1]', () => {
    const board = createBoard();
    fillRow(board, 4, 'I');
    board[5][0] = 'S';
    fillRow(board, 12, 'O');
    board[19][9] = 'L';

    const result = clearFullLines(board);
    expect(result.cleared).toBe(2);
    expect(findFullRows(result.board)).toEqual([]);
    expect(result.board[6][0]).toBe('S');
    expect(result.board[19][9]).toBe('L');
    expect(result.board[3].every((cell) => cell === null)).toBe(true);
  });

  it('reports zero cleared lines for an empty or partial board [AC-002.1]', () => {
    const board = createBoard();
    expect(findFullRows(board)).toEqual([]);
    const result = clearFullLines(board);
    expect(result.cleared).toBe(0);
    expect(result.board).toEqual(board);

    for (const type of PIECE_TYPES) {
      const merged = mergePiece(createBoard(), spawnPiece(type));
      expect(findFullRows(merged)).toEqual([]);
      expect(clearFullLines(merged).cleared).toBe(0);
    }
  });
});
