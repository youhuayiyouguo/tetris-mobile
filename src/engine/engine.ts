import { ROWS } from './constants';
import { clearFullLines, createBoard, isValidPosition, mergePiece } from './board';
import { getKickOffsets, spawnPiece } from './pieces';
import { shuffleBag } from './random';
import { dropIntervalMs, levelForLines, scoreForLines } from './scoring';
import type { CreateGameOptions, GameState, Piece, PieceType, Rotation } from './types';

function randomSeed(): number {
  return Math.floor(Math.random() * 0x100000000) >>> 0;
}

function refillQueue(state: GameState): void {
  if (state.queue.length > 0) return;
  const { bag, rngState } = shuffleBag(state.rngState);
  state.queue = bag;
  state.rngState = rngState;
}

/** Shallow copy of the mutable parts; the board is shared until a lock replaces it. */
function cloneState(state: GameState): GameState {
  return {
    ...state,
    current: state.current ? { ...state.current } : null,
    queue: state.queue.slice(),
  };
}

/** Creates a fresh playing game with an empty board and a shuffled first 7-bag. */
export function createGame(options: CreateGameOptions = {}): GameState {
  const seed = options.seed === undefined ? randomSeed() : options.seed >>> 0;
  const first = shuffleBag(seed);
  const firstType = first.bag[0];
  const queue = first.bag.slice(1);
  return {
    board: createBoard(),
    current: spawnPiece(firstType),
    next: queue[0],
    queue,
    rngState: first.rngState,
    seed,
    score: 0,
    lines: 0,
    level: 1,
    status: 'playing',
    dropElapsed: 0,
  };
}

/**
 * Draws the next piece from the queue (refilling a full 7-bag when empty) and
 * places it at spawn. Returns false when the spawn position is blocked.
 */
function spawnFromQueue(state: GameState): boolean {
  if (state.queue.length === 0) refillQueue(state);
  const type = state.queue.shift() as PieceType;
  if (state.queue.length === 0) refillQueue(state);
  state.next = state.queue[0];
  const piece = spawnPiece(type);
  state.current = piece;
  return isValidPosition(state.board, piece);
}

/**
 * Locks the current piece, clears full lines, applies scoring/levelling and
 * spawns the next piece. Sets status to 'gameover' if the next spawn collides.
 */
function lockAndSpawn(state: GameState): GameState {
  if (!state.current) return state;
  const merged = mergePiece(state.board, state.current);
  const { board, cleared } = clearFullLines(merged);
  state.board = board;
  if (cleared > 0) {
    state.score += scoreForLines(cleared, state.level);
    state.lines += cleared;
    state.level = levelForLines(state.lines);
  }
  state.dropElapsed = 0;
  const spawnOk = spawnFromQueue(state);
  if (!spawnOk) state.status = 'gameover';
  return state;
}

/** Advances gravity by `dtMs` milliseconds. Ignored when paused or finished. */
export function tick(state: GameState, dtMs: number): GameState {
  if (state.status !== 'playing' || !state.current) return state;
  if (!Number.isFinite(dtMs) || dtMs <= 0) return state;

  const next = cloneState(state);
  next.dropElapsed += dtMs;
  const interval = dropIntervalMs(next.level);
  const maxSteps = ROWS + 4;
  let steps = 0;

  while (next.dropElapsed >= interval && next.status === 'playing' && next.current && steps < maxSteps) {
    steps++;
    next.dropElapsed -= interval;
    const candidate: Piece = { ...next.current, y: next.current.y + 1 };
    if (isValidPosition(next.board, candidate)) {
      next.current = candidate;
    } else {
      return lockAndSpawn(next);
    }
  }
  return next;
}

/** Moves the current piece one column left (dx < 0) or right (dx > 0) if free. */
export function moveHorizontal(state: GameState, dx: number): GameState {
  if (state.status !== 'playing' || !state.current) return state;
  if (!Number.isFinite(dx) || dx === 0) return state;
  const step = dx > 0 ? 1 : -1;
  const moved: Piece = { ...state.current, x: state.current.x + step };
  if (!isValidPosition(state.board, moved)) return state;
  const next = cloneState(state);
  next.current = moved;
  return next;
}

/** Rotates the current piece 90 degrees clockwise, trying SRS wall kicks in order. */
export function rotateCW(state: GameState): GameState {
  if (state.status !== 'playing' || !state.current) return state;
  const piece = state.current;
  if (piece.type === 'O') return state;
  const target = ((piece.rotation + 1) % 4) as Rotation;
  const kicks = getKickOffsets(piece.type, piece.rotation, target);
  for (const [dx, dy] of kicks) {
    const candidate: Piece = { ...piece, rotation: target, x: piece.x + dx, y: piece.y + dy };
    if (isValidPosition(state.board, candidate)) {
      const next = cloneState(state);
      next.current = candidate;
      return next;
    }
  }
  return state;
}

/** Moves the piece down one row; locks it immediately when it cannot fall further. */
export function softDrop(state: GameState): GameState {
  if (state.status !== 'playing' || !state.current) return state;
  const moved: Piece = { ...state.current, y: state.current.y + 1 };
  if (isValidPosition(state.board, moved)) {
    const next = cloneState(state);
    next.current = moved;
    next.dropElapsed = 0;
    return next;
  }
  return lockAndSpawn(cloneState(state));
}

/** Computes the resting row for a piece on a board (pure query). */
export function computeGhostY(board: GameState['board'], piece: Piece): number {
  let y = piece.y;
  while (isValidPosition(board, { ...piece, y: y + 1 })) {
    y++;
  }
  return y;
}

/** Returns the ghost (landing preview) of the current piece without mutating state. */
export function getGhostPiece(state: GameState): Piece | null {
  if (!state.current) return null;
  return { ...state.current, y: computeGhostY(state.board, state.current) };
}

/** Number of rows the current piece would fall on a hard drop. */
export function getDropDistance(state: GameState): number {
  if (!state.current) return 0;
  return computeGhostY(state.board, state.current) - state.current.y;
}

/** Drops the piece to its ghost position and locks it immediately. */
export function hardDrop(state: GameState): GameState {
  if (state.status !== 'playing' || !state.current) return state;
  const next = cloneState(state);
  next.current = { ...next.current!, y: computeGhostY(next.board, next.current!) };
  return lockAndSpawn(next);
}

/** Sets paused state. Only playing -> paused and paused -> playing are allowed. */
export function setPaused(state: GameState, paused: boolean): GameState {
  if (paused) {
    if (state.status !== 'playing') return state;
    return { ...state, status: 'paused' };
  }
  if (state.status !== 'paused') return state;
  return { ...state, status: 'playing' };
}

/** Toggles between playing and paused; finished games stay finished. */
export function togglePause(state: GameState): GameState {
  if (state.status === 'playing') return setPaused(state, true);
  if (state.status === 'paused') return setPaused(state, false);
  return state;
}

/** Starts a completely fresh game (board/score/lines/level/queue/status reset). */
export function restartGame(_state: GameState, options: CreateGameOptions = {}): GameState {
  return createGame(options);
}
