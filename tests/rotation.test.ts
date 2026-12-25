import { describe, expect, it } from 'vitest';
import { COLS, PIECE_TYPES, ROWS } from '../src/engine/constants';
import { createBoard, isValidPosition } from '../src/engine/board';
import { createGame, rotateCW } from '../src/engine/engine';
import { getCells, getKickOffsets, getShape, rotateMatrixCW, spawnPiece } from '../src/engine/pieces';
import { nextRandom } from '../src/engine/random';
import type { Board, GameState, Piece, PieceType, Rotation } from '../src/engine/types';

function stateWith(board: Board, current: Piece): GameState {
  const base = createGame({ seed: 1 });
  return { ...base, board, current };
}

function inBounds(piece: Piece): boolean {
  return getCells(piece).every(({ x, y }) => x >= 0 && x < COLS && y >= 0 && y < ROWS);
}

function fits(board: Board, piece: Piece): boolean {
  return getCells(piece).every(
    ({ x, y }) => x >= 0 && x < COLS && y >= 0 && y < ROWS && board[y][x] === null,
  );
}

function fullRandomBoard(seed: number, density: number): Board {
  const board = createBoard();
  let rngState = seed;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const r = nextRandom(rngState);
      rngState = r.state;
      if (r.value < density) {
        board[y][x] = PIECE_TYPES[Math.floor(r.value * 1000) % PIECE_TYPES.length];
      }
    }
  }
  return board;
}

describe('Tetromino shapes and clockwise rotation [AC-002.1]', () => {
  it('defines all 7 standard tetrominoes with 4 cells in every rotation state [AC-002.1]', () => {
    const expectedSizes: Record<PieceType, number> = { I: 4, O: 2, T: 3, S: 3, Z: 3, J: 3, L: 3 };
    expect([...PIECE_TYPES].sort()).toEqual(['I', 'J', 'L', 'O', 'S', 'T', 'Z']);
    for (const type of PIECE_TYPES) {
      for (const rotation of [0, 1, 2, 3] as Rotation[]) {
        const matrix = getShape(type, rotation);
        expect(matrix).toHaveLength(expectedSizes[type]);
        for (const row of matrix) expect(row).toHaveLength(expectedSizes[type]);
        const cells = matrix.flat().filter((v) => v === 1);
        expect(cells).toHaveLength(4);
      }
    }
  });

  it('rotates the T matrix 90 degrees clockwise through four distinct orientations [AC-002.1]', () => {
    expect(getShape('T', 0)).toEqual([
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ]);
    expect(getShape('T', 1)).toEqual([
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ]);
    expect(getShape('T', 2)).toEqual([
      [0, 0, 0],
      [1, 1, 1],
      [0, 1, 0],
    ]);
    expect(getShape('T', 3)).toEqual([
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ]);
    expect(rotateMatrixCW(rotateMatrixCW(getShape('T', 0)))).toEqual(getShape('T', 2));
    expect(rotateMatrixCW(getShape('I', 0))).toEqual([
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ]);
  });

  it('spawns pieces at the standard top-center position with in-bounds cells [AC-002.1]', () => {
    for (const type of PIECE_TYPES) {
      const piece = spawnPiece(type);
      expect(piece.rotation).toBe(0);
      expect(piece.y).toBe(0);
      expect(piece.x).toBe(type === 'O' ? 4 : 3);
      expect(inBounds(piece)).toBe(true);
    }
  });

  it('cycles all rotations back to the spawn position on an open board [AC-002.1]', () => {
    for (const type of PIECE_TYPES) {
      let state = stateWith(createBoard(), spawnPiece(type));
      const start = { ...state.current! };
      if (type === 'O') {
        const after = rotateCW(state);
        expect(after.current).toEqual(start);
        continue;
      }
      for (let step = 1; step <= 4; step++) {
        state = rotateCW(state);
        expect(state.current!.rotation).toBe(step % 4);
        expect(inBounds(state.current!)).toBe(true);
      }
      expect(state.current).toEqual(start);
    }
  });

  it('rotates the O piece as a no-op without moving it [AC-002.1]', () => {
    const state = stateWith(createBoard(), { type: 'O', rotation: 0, x: 4, y: 5 });
    const after = rotateCW(state);
    expect(after).toEqual(state);
  });

  it('kicks a wall-adjacent I piece back inside the board [AC-002.1]', () => {
    const leftState = stateWith(createBoard(), { type: 'I', rotation: 1, x: -1, y: 5 });
    expect(isValidPosition(leftState.board, leftState.current!)).toBe(true);
    const afterLeft = rotateCW(leftState);
    expect(afterLeft.current!.rotation).toBe(2);
    expect(afterLeft.current!.x).toBe(1);
    expect(afterLeft.current!.y).toBe(5);
    expect(inBounds(afterLeft.current!)).toBe(true);
    expect(fits(afterLeft.board, afterLeft.current!)).toBe(true);

    const rightState = stateWith(createBoard(), { type: 'I', rotation: 1, x: 7, y: 5 });
    expect(isValidPosition(rightState.board, rightState.current!)).toBe(true);
    const afterRight = rotateCW(rightState);
    expect(afterRight.current!.rotation).toBe(2);
    expect(afterRight.current!.x).toBe(6);
    expect(afterRight.current!.y).toBe(5);
    expect(inBounds(afterRight.current!)).toBe(true);
    expect(fits(afterRight.board, afterRight.current!)).toBe(true);
  });

  it('kicks a wall-adjacent T piece away from the left wall [AC-002.1]', () => {
    const state = stateWith(createBoard(), { type: 'T', rotation: 1, x: -1, y: 4 });
    expect(isValidPosition(state.board, state.current!)).toBe(true);
    const after = rotateCW(state);
    expect(after.current!.rotation).toBe(2);
    expect(after.current!.x).toBe(0);
    expect(after.current!.y).toBe(4);
    expect(inBounds(after.current!)).toBe(true);
    expect(fits(after.board, after.current!)).toBe(true);
  });

  it('applies an upward floor kick when rotating a T piece resting on the floor [AC-002.1]', () => {
    const state = stateWith(createBoard(), { type: 'T', rotation: 0, x: 3, y: 18 });
    expect(isValidPosition(state.board, state.current!)).toBe(true);
    const after = rotateCW(state);
    expect(after.current!.rotation).toBe(1);
    expect(after.current!.y).toBe(17);
    expect(after.current!.x).toBe(2);
    expect(inBounds(after.current!)).toBe(true);
    expect(fits(after.board, after.current!)).toBe(true);
  });

  it('rotates a vertical I piece resting on the floor without leaving the board [AC-002.1]', () => {
    const state = stateWith(createBoard(), { type: 'I', rotation: 1, x: 3, y: 16 });
    const after = rotateCW(state);
    expect(after.current!.rotation).toBe(2);
    expect(inBounds(after.current!)).toBe(true);
    expect(fits(after.board, after.current!)).toBe(true);
    expect(after.current!.y).toBeLessThanOrEqual(18);
  });

  it('leaves the piece unchanged when every kick candidate is blocked [AC-002.1]', () => {
    const board = createBoard();
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < COLS; x++) board[y][x] = 'Z';
    }
    board[0][4] = null;
    board[1][3] = null;
    board[1][4] = null;
    board[1][5] = null;
    const state = stateWith(board, { type: 'T', rotation: 0, x: 3, y: 0 });
    const after = rotateCW(state);
    expect(after).toBe(state);
    expect(after.current).toEqual({ type: 'T', rotation: 0, x: 3, y: 0 });
  });

  it('has complete SRS kick tables with 5 candidates for every transition [AC-002.1]', () => {
    for (const type of ['I', 'J', 'L', 'S', 'T', 'Z'] as PieceType[]) {
      for (const from of [0, 1, 2, 3] as Rotation[]) {
        const to = ((from + 1) % 4) as Rotation;
        const kicks = getKickOffsets(type, from, to);
        expect(kicks).toHaveLength(5);
        expect(kicks[0]).toEqual([0, 0]);
      }
    }
    expect(getKickOffsets('O', 0, 1)).toEqual([[0, 0]]);
  });

  it('never rotates a piece out of bounds or into settled blocks across exhaustive placements [AC-002.1]', () => {
    const empty = createBoard();
    let checked = 0;
    for (const type of PIECE_TYPES) {
      for (const rotation of [0, 1, 2, 3] as Rotation[]) {
        for (let y = 0; y < ROWS; y++) {
          for (let x = -2; x < COLS + 1; x++) {
            const piece: Piece = { type, rotation, x, y };
            if (!isValidPosition(empty, piece)) continue;
            const after = rotateCW(stateWith(empty, piece));
            expect(inBounds(after.current!)).toBe(true);
            expect(fits(empty, after.current!)).toBe(true);
            if (type === 'O') {
              expect(after.current).toEqual(piece);
            } else {
              expect(after.current!.rotation).toBe((rotation + 1) % 4);
            }
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('never rotates into settled blocks on random stacks [AC-002.1]', () => {
    let successes = 0;
    let failures = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const board = fullRandomBoard(seed * 7919, 0.22);
      for (const type of PIECE_TYPES) {
        for (const rotation of [0, 1, 2, 3] as Rotation[]) {
          for (const [x, y] of [
            [0, 8],
            [3, 12],
            [4, 14],
            [6, 10],
            [3, 16],
          ] as const) {
            const piece: Piece = { type, rotation, x, y };
            if (!fits(board, piece)) continue;
            const before = stateWith(board, piece);
            const after = rotateCW(before);
            expect(inBounds(after.current!)).toBe(true);
            expect(fits(board, after.current!)).toBe(true);
            const changed = after.current!.rotation !== rotation || after.current!.x !== x || after.current!.y !== y;
            if (changed) successes++;
            else {
              failures++;
              expect(after).toBe(before);
            }
          }
        }
      }
    }
    expect(successes).toBeGreaterThan(50);
    expect(failures).toBeGreaterThanOrEqual(0);
  });
});
