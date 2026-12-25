/** Standard tetromino identifiers. */
export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

/** A settled cell on the board: the piece type that owns it, or null when empty. */
export type Cell = PieceType | null;

/** Row-major board: board[y][x], with y = 0 at the top. */
export type Board = Cell[][];

/** Clockwise rotation states: 0 = spawn, 1 = right, 2 = 180, 3 = left. */
export type Rotation = 0 | 1 | 2 | 3;

export interface Point {
  x: number;
  y: number;
}

export interface Piece {
  type: PieceType;
  rotation: Rotation;
  x: number;
  y: number;
}

export type GameStatus = 'playing' | 'paused' | 'gameover';

export interface GameState {
  board: Board;
  current: Piece | null;
  /** Upcoming piece preview; always equal to queue[0]. */
  next: PieceType;
  /** Upcoming pieces in draw order (the current 7-bag remainder plus any refilled bag). */
  queue: PieceType[];
  /** mulberry32 state, kept in the state so the engine stays pure and reproducible. */
  rngState: number;
  /** Seed used by the most recent createGame/restartGame call. */
  seed: number;
  score: number;
  lines: number;
  level: number;
  status: GameStatus;
  /** Milliseconds accumulated toward the next gravity step. */
  dropElapsed: number;
}

export interface CreateGameOptions {
  seed?: number;
}
