import { describe, expect, it } from 'vitest';
import { COLS, ROWS } from '../src/engine/constants';
import { createBoard, findFullRows } from '../src/engine/board';
import {
  createGame,
  hardDrop,
  moveHorizontal,
  restartGame,
  rotateCW,
  softDrop,
  tick,
} from '../src/engine/engine';
import { spawnPiece } from '../src/engine/pieces';
import { generatePieceSequence } from '../src/engine/random';
import { dropIntervalMs } from '../src/engine/scoring';
import type { Board, GameState, Piece, PieceType } from '../src/engine/types';

function withBoardAndPiece(board: Board, piece: Piece, seed = 11): GameState {
  return { ...createGame({ seed }), board, current: piece };
}

function gapBoard(rows: number, gapCol = 5, fill: PieceType = 'J'): Board {
  const board = createBoard();
  for (let y = ROWS - rows; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      board[y][x] = x === gapCol ? null : fill;
    }
  }
  return board;
}

function verticalI(): Piece {
  return { type: 'I', rotation: 1, x: 3, y: 0 };
}

describe('Gravity, locking and scoring in the engine [AC-002.2]', () => {
  it('moves the piece down one row only after a full gravity interval [AC-002.2]', () => {
    const start = createGame({ seed: 3 });
    const interval = dropIntervalMs(start.level);
    expect(interval).toBe(800);

    const almost = tick(start, interval - 1);
    expect(almost.current!.y).toBe(start.current!.y);
    expect(almost.dropElapsed).toBe(interval - 1);

    const moved = tick(almost, 1);
    expect(moved.current!.y).toBe(start.current!.y + 1);
    expect(moved.dropElapsed).toBe(0);
    expect(moved.board).toEqual(start.board);
  });

  it('applies several gravity steps for a large delta and ignores non-positive deltas [AC-002.2]', () => {
    const start = createGame({ seed: 4 });
    const moved = tick(start, 800 * 3);
    expect(moved.current!.y).toBe(3);
    expect(moved.dropElapsed).toBe(0);

    expect(tick(start, 0)).toBe(start);
    expect(tick(start, -100)).toBe(start);
    expect(tick(start, Number.NaN)).toBe(start);
    expect(tick(start, Number.POSITIVE_INFINITY)).toBe(start);
  });

  it('locks a resting piece when gravity cannot move it down and spawns the next piece [AC-002.2]', () => {
    const resting: Piece = { type: 'O', rotation: 0, x: 4, y: 18 };
    const state = withBoardAndPiece(createBoard(), resting);
    const after = tick(state, 800);

    expect(after.board[18][4]).toBe('O');
    expect(after.board[18][5]).toBe('O');
    expect(after.board[19][4]).toBe('O');
    expect(after.board[19][5]).toBe('O');
    expect(after.current).not.toEqual(resting);
    expect(after.current!.y).toBe(0);
    expect(after.current!.type).toBe(state.queue[0]);
    expect(after.status).toBe('playing');
    expect(after.dropElapsed).toBe(0);
  });

  it('softDrop moves down one row, resets the gravity timer, and locks at the floor [AC-002.2]', () => {
    const start = tick(createGame({ seed: 8 }), 500);
    const dropped = softDrop(start);
    expect(dropped.current!.y).toBe(start.current!.y + 1);
    expect(dropped.dropElapsed).toBe(0);

    const atFloor = withBoardAndPiece(createBoard(), { type: 'O', rotation: 0, x: 4, y: 18 });
    const locked = softDrop(atFloor);
    expect(locked.board[19][4]).toBe('O');
    expect(locked.current!.y).toBe(0);
    expect(locked.current!.type).toBe(atFloor.queue[0]);
    expect(locked.lines).toBe(0);
  });

  it('hardDrop lands the piece on the bottom row and spawns the next piece [AC-002.3]', () => {
    const start = withBoardAndPiece(createBoard(), { type: 'I', rotation: 0, x: 3, y: 0 });
    const after = hardDrop(start);
    expect(after.board[19][3]).toBe('I');
    expect(after.board[19][4]).toBe('I');
    expect(after.board[19][5]).toBe('I');
    expect(after.board[19][6]).toBe('I');
    expect(after.board[18][3]).toBeNull();
    expect(after.current!.type).toBe(start.queue[0]);
    expect(after.current!.y).toBe(0);
    expect(after.next).toBe(after.queue[0]);
  });

  it('scores 1/2/3/4 line clears with 100/300/500/800 times level [AC-002.2]', () => {
    const expectations: Array<[number, number]> = [
      [1, 100],
      [2, 300],
      [3, 500],
      [4, 800],
    ];
    for (const [rows, expectedScore] of expectations) {
      const state = withBoardAndPiece(gapBoard(rows), verticalI(), 21);
      expect(state.score).toBe(0);
      const after = hardDrop(state);
      expect(after.status).toBe('playing');
      expect(after.lines).toBe(rows);
      expect(after.score).toBe(expectedScore);
      expect(after.level).toBe(1);
      expect(findFullRows(after.board)).toEqual([]);
      expect(after.board).toHaveLength(ROWS);
    }
  });

  it('multiplies line clear score by the level active before the clear [AC-002.2]', () => {
    const state: GameState = {
      ...withBoardAndPiece(gapBoard(4), verticalI(), 22),
      lines: 10,
      level: 2,
      score: 500,
    };
    const after = hardDrop(state);
    expect(after.lines).toBe(14);
    expect(after.level).toBe(2);
    expect(after.score).toBe(500 + 800 * 2);
  });

  it('levels up after 10 cumulative lines and uses the pre-clear level for that clear [AC-002.2]', () => {
    const beforeLevelUp: GameState = {
      ...withBoardAndPiece(gapBoard(4), verticalI(), 23),
      lines: 9,
      level: 1,
    };
    const after = hardDrop(beforeLevelUp);
    expect(after.lines).toBe(13);
    expect(after.level).toBe(2);
    expect(after.score).toBe(800);

    const levelTwoClear: GameState = {
      ...beforeLevelUp,
      board: gapBoard(1),
      current: verticalI(),
      lines: 10,
      level: 2,
      score: 800,
    };
    const afterTwo = hardDrop(levelTwoClear);
    expect(afterTwo.lines).toBe(11);
    expect(afterTwo.level).toBe(2);
    expect(afterTwo.score).toBe(800 + 100 * 2);
  });

  it('does not change score when no lines are cleared [AC-002.2]', () => {
    const start = createGame({ seed: 31 });
    const after = hardDrop(start);
    expect(after.lines).toBe(0);
    expect(after.score).toBe(0);
    expect(after.level).toBe(1);
  });

  it('blocks horizontal movement at the left and right walls without mutating state [AC-002.1]', () => {
    let state = createGame({ seed: 5 });
    state = { ...state, current: { type: 'T', rotation: 0, x: 3, y: 5 } };
    const snapshot = structuredClone(state);
    const blockedRight = moveHorizontal({ ...state, current: { ...state.current!, x: 7 } }, 1);
    expect(blockedRight.current!.x).toBe(7);
    const blockedLeft = moveHorizontal({ ...state, current: { ...state.current!, x: 0 } }, -1);
    expect(blockedLeft.current!.x).toBe(0);

    const moved = moveHorizontal(state, -1);
    expect(moved.current!.x).toBe(2);
    expect(state).toEqual(snapshot);
  });

  it('rotation is a no-op when blocked and never mutates the input state [AC-002.1]', () => {
    const state = createGame({ seed: 6 });
    const snapshot = structuredClone(state);
    const rotated = rotateCW(state);
    expect(rotated.current!.rotation).toBe(state.current!.type === 'O' ? 0 : 1);
    expect(state).toEqual(snapshot);
  });

  it('does not mutate the previous state when ticking or hard dropping [AC-002.2]', () => {
    const start = withBoardAndPiece(gapBoard(1), verticalI(), 24);
    const snapshot = structuredClone(start);
    const dropped = hardDrop(start);
    expect(start).toEqual(snapshot);
    expect(dropped).not.toEqual(snapshot);
  });
});

describe('Game over and restart [AC-002.2]', () => {
  function topOutSetup(): GameState {
    const board = createBoard();
    board[2][3] = 'J';
    board[2][4] = 'J';
    board[2][5] = 'J';
    const state = withBoardAndPiece(board, { type: 'T', rotation: 0, x: 3, y: 0 }, 41);
    return state;
  }

  it('enters game over when the next piece cannot spawn after a hard drop [AC-002.2]', () => {
    const state = topOutSetup();
    expect(state.status).toBe('playing');
    const after = hardDrop(state);
    expect(after.status).toBe('gameover');
    expect(after.board[0][4]).toBe('T');
    expect(after.board[1][3]).toBe('T');
    expect(after.board[1][4]).toBe('T');
    expect(after.board[1][5]).toBe('T');
    expect(after.current).not.toBeNull();
    expect(after.current!.y).toBe(0);
    expect(after.next).toBe(after.queue[0]);
  });

  it('enters game over when gravity locks a piece at the top and the next spawn collides [AC-002.2]', () => {
    const state = topOutSetup();
    const after = tick(state, 800);
    expect(after.status).toBe('gameover');
    expect(after.board[1][4]).toBe('T');
  });

  it('ignores every action once the game is over [AC-002.2]', () => {
    const over = hardDrop(topOutSetup());
    expect(over.status).toBe('gameover');
    expect(tick(over, 5000)).toBe(over);
    expect(moveHorizontal(over, 1)).toBe(over);
    expect(moveHorizontal(over, -1)).toBe(over);
    expect(rotateCW(over)).toBe(over);
    expect(softDrop(over)).toBe(over);
    expect(hardDrop(over)).toBe(over);
  });

  it('resets board, score, lines, level, current, next, drop timer and status on restart [AC-002.2]', () => {
    const dirty: GameState = {
      ...withBoardAndPiece(gapBoard(1), verticalI(), 42),
      score: 12345,
      lines: 27,
      level: 3,
      dropElapsed: 456,
      status: 'gameover',
    };
    const seed = 777;
    const expected = generatePieceSequence(seed, 28);
    const fresh = restartGame(dirty, { seed });

    expect(fresh.status).toBe('playing');
    expect(fresh.score).toBe(0);
    expect(fresh.lines).toBe(0);
    expect(fresh.level).toBe(1);
    expect(fresh.dropElapsed).toBe(0);
    expect(fresh.seed).toBe(seed);
    expect(fresh.board).toEqual(createBoard());
    expect(fresh.board).toHaveLength(ROWS);
    expect(fresh.board.flat().every((cell) => cell === null)).toBe(true);
    expect(fresh.current).toEqual(spawnPiece(expected[0]));
    expect(fresh.next).toBe(fresh.queue[0]);
    const upcoming = [fresh.current!.type, ...fresh.queue];
    expect(upcoming).toHaveLength(7);
    expect(upcoming).toEqual(expected.slice(0, 7));
    expect(fresh).not.toBe(dirty);
    expect(dirty.score).toBe(12345);
  });

  it('restart also clears the paused state and restores play [AC-002.2]', () => {
    const paused: GameState = {
      ...createGame({ seed: 43 }),
      score: 300,
      lines: 4,
      status: 'paused',
      dropElapsed: 200,
    };
    const fresh = restartGame(paused, { seed: 99 });
    expect(fresh.status).toBe('playing');
    expect(fresh.score).toBe(0);
    expect(fresh.lines).toBe(0);
    expect(fresh.dropElapsed).toBe(0);
    expect(tick(fresh, 800).current!.y).toBe(1);
  });

  it('restart without a seed produces a fresh playing game with a full first bag [AC-002.2]', () => {
    const fresh = restartGame(createGame({ seed: 1 }));
    expect(fresh.status).toBe('playing');
    expect(fresh.score).toBe(0);
    expect(fresh.level).toBe(1);
    expect(fresh.board.flat().every((cell) => cell === null)).toBe(true);
    const upcoming = [fresh.current!.type, ...fresh.queue.slice(0, 6)];
    expect(new Set(upcoming).size).toBe(7);
  });
});
