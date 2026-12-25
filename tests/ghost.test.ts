import { describe, expect, it } from 'vitest';
import { COLS, PIECE_TYPES, ROWS } from '../src/engine/constants';
import { clearFullLines, createBoard, isValidPosition, mergePiece } from '../src/engine/board';
import { createGame, getDropDistance, getGhostPiece, hardDrop, softDrop } from '../src/engine/engine';
import { getCells, spawnPiece } from '../src/engine/pieces';
import { nextRandom } from '../src/engine/random';
import type { Board, GameState, Piece, PieceType } from '../src/engine/types';

function stateFor(board: Board, piece: Piece, seed = 1): GameState {
  return { ...createGame({ seed }), board, current: piece };
}

function inBounds(piece: Piece): boolean {
  return getCells(piece).every(({ x, y }) => x >= 0 && x < COLS && y >= 0 && y < ROWS);
}

function randomStackBoard(seed: number): Board {
  const board = createBoard();
  let rngState = seed;
  const heights: number[] = [];
  for (let x = 0; x < COLS; x++) {
    const r = nextRandom(rngState);
    rngState = r.state;
    heights.push(Math.floor(r.value * 12));
  }
  for (let x = 0; x < COLS; x++) {
    for (let h = 0; h < heights[x]; h++) {
      const r = nextRandom(rngState);
      rngState = r.state;
      if (r.value < 0.85) {
        board[ROWS - 1 - h][x] = PIECE_TYPES[Math.floor(r.value * 97) % PIECE_TYPES.length];
      }
    }
  }
  return board;
}

describe('Ghost piece equals hard drop landing [AC-002.3]', () => {
  it('projects every piece to the bottom of an empty board at the expected rows [AC-002.3]', () => {
    const board = createBoard();
    const expectedY: Record<PieceType, number> = { I: 18, O: 18, T: 18, S: 18, Z: 18, J: 18, L: 18 };
    for (const type of PIECE_TYPES) {
      const state = stateFor(board, spawnPiece(type));
      const ghost = getGhostPiece(state);
      expect(ghost).not.toBeNull();
      expect(ghost!.y).toBe(expectedY[type]);
      expect(ghost!.type).toBe(type);
      expect(ghost!.rotation).toBe(0);
      expect(ghost!.x).toBe(state.current!.x);
      expect(inBounds(ghost!)).toBe(true);
      expect(isValidPosition(board, ghost!)).toBe(true);
      expect(isValidPosition(board, { ...ghost!, y: ghost!.y + 1 })).toBe(false);
    }

    const vertical = stateFor(board, { type: 'I', rotation: 1, x: 3, y: 0 });
    expect(getGhostPiece(vertical)!.y).toBe(16);
    expect(getDropDistance(vertical)).toBe(16);
  });

  it('returns a ghost at the current position when the piece is already resting [AC-002.3]', () => {
    const board = createBoard();
    const resting: Piece = { type: 'O', rotation: 0, x: 4, y: 18 };
    const state = stateFor(board, resting);
    const ghost = getGhostPiece(state)!;
    expect(ghost).toEqual(resting);
    expect(getDropDistance(state)).toBe(0);
    expect(getGhostPiece({ ...state, current: null })).toBeNull();
  });

  it('does not mutate state or the board when computing the ghost [AC-002.3]', () => {
    const state = stateFor(randomStackBoard(17), { type: 'L', rotation: 0, x: 3, y: 0 });
    const snapshot = structuredClone(state);
    const ghost = getGhostPiece(state);
    expect(ghost).not.toBeNull();
    expect(state).toEqual(snapshot);
  });

  it('hardDrop settles the piece at exactly the ghost position for every piece type [AC-002.3]', () => {
    for (const type of PIECE_TYPES) {
      for (const [x, y] of [
        [3, 0],
        [0, 4],
        [6, 6],
      ] as const) {
        const piece: Piece = { type, rotation: 0, x, y };
        const board = createBoard();
        if (!isValidPosition(board, piece)) continue;
        const state = stateFor(board, piece, 2);
        const ghost = getGhostPiece(state)!;
        const expectedBoard = clearFullLines(mergePiece(board, ghost)).board;
        const after = hardDrop(state);
        expect(getCells(ghost).every(({ x: cx, y: cy }) => board[cy][cx] === null)).toBe(true);
        expect(after.board).toEqual(expectedBoard);
      }
    }
  });

  it('hardDrop final position matches the ghost on random stacks and varied placements [AC-002.3]', () => {
    let compared = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const board = randomStackBoard(seed * 101);
      for (let t = 0; t < PIECE_TYPES.length; t++) {
        const type = PIECE_TYPES[(seed + t) % PIECE_TYPES.length];
        for (const [x, y] of [
          [0, 0],
          [3, 0],
          [4, 0],
          [6, 2],
          [2, 6],
        ] as const) {
          const piece: Piece = { type, rotation: 0, x, y };
          if (!isValidPosition(board, piece)) continue;
          const state = stateFor(board, piece, seed);
          const ghost = getGhostPiece(state)!;
          expect(ghost.y).toBeGreaterThanOrEqual(piece.y);
          expect(inBounds(ghost)).toBe(true);
          expect(isValidPosition(board, ghost)).toBe(true);
          expect(isValidPosition(board, { ...ghost, y: ghost.y + 1 })).toBe(false);
          expect(getDropDistance(state)).toBe(ghost.y - piece.y);

          const expected = clearFullLines(mergePiece(board, ghost));
          const after = hardDrop(state);
          expect(after.board).toEqual(expected.board);
          expect(after.lines - state.lines).toBe(expected.cleared);
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(200);
  });

  it('ghost tracks the current piece after horizontal moves and soft drops [AC-002.3]', () => {
    let state = stateFor(randomStackBoard(55), { type: 'T', rotation: 0, x: 3, y: 0 });
    const firstGhost = getGhostPiece(state)!;
    state = softDrop(state);
    const secondGhost = getGhostPiece(state)!;
    expect(secondGhost.y).toBe(firstGhost.y);
    expect(state.current!.y).toBe(1);

    const expected = clearFullLines(mergePiece(state.board, secondGhost)).board;
    expect(hardDrop(state).board).toEqual(expected);
  });
});
