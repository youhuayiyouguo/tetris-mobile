import { PIECE_TYPES } from './constants';
import type { PieceType } from './types';

/**
 * mulberry32 step: deterministic 32-bit PRNG kept as a plain number so the
 * engine state stays serialisable and pure.
 */
export function nextRandom(state: number): { value: number; state: number } {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: nextState };
}

/** Shuffles one full 7-bag with Fisher-Yates using the supplied PRNG state. */
export function shuffleBag(rngState: number): { bag: PieceType[]; rngState: number } {
  const bag = [...PIECE_TYPES];
  let state = rngState >>> 0;
  for (let i = bag.length - 1; i > 0; i--) {
    const random = nextRandom(state);
    state = random.state;
    const j = Math.floor(random.value * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return { bag, rngState: state };
}

/**
 * Produces the exact piece stream the engine would deal from a given seed,
 * used for deterministic assertions and debugging.
 */
export function generatePieceSequence(seed: number, count: number): PieceType[] {
  const pieces: PieceType[] = [];
  let state = seed >>> 0;
  while (pieces.length < count) {
    const next = shuffleBag(state);
    pieces.push(...next.bag);
    state = next.rngState;
  }
  return pieces.slice(0, count);
}
