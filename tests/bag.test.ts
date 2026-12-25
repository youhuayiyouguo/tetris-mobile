import { describe, expect, it } from 'vitest';
import { PIECE_TYPES } from '../src/engine/constants';
import { createGame, hardDrop, moveHorizontal } from '../src/engine/engine';
import { generatePieceSequence, nextRandom, shuffleBag } from '../src/engine/random';
import type { GameState, PieceType } from '../src/engine/types';

function isFullBag(pieces: PieceType[]): boolean {
  if (pieces.length !== 7) return false;
  const unique = new Set(pieces);
  return unique.size === 7 && PIECE_TYPES.every((type) => unique.has(type));
}

function spreadAndDrop(state: GameState, index: number): GameState {
  let next = state;
  for (let i = 0; i < 10; i++) next = moveHorizontal(next, -1);
  for (let i = 0; i < index % 9; i++) next = moveHorizontal(next, 1);
  return hardDrop(next);
}

describe('7-Bag randomizer [AC-002.1]', () => {
  it('marks every consecutive bag of 7 pieces as a full permutation of all 7 tetrominoes [AC-002.1]', () => {
    const bags = 200;
    const sequence = generatePieceSequence(0xc0ffee, bags * 7);
    expect(sequence).toHaveLength(bags * 7);
    for (let bagIndex = 0; bagIndex < bags; bagIndex++) {
      const bag = sequence.slice(bagIndex * 7, bagIndex * 7 + 7);
      expect(isFullBag(bag)).toBe(true);
    }
  });

  it('is deterministic for the same seed and differs for different seeds [AC-002.1]', () => {
    const first = generatePieceSequence(42, 70);
    const second = generatePieceSequence(42, 70);
    const other = generatePieceSequence(43, 70);
    expect(first).toEqual(second);
    expect(first).not.toEqual(other);
    expect(isFullBag(first.slice(0, 7))).toBe(true);
    expect(isFullBag(other.slice(0, 7))).toBe(true);
  });

  it('produces mulberry32 values in [0, 1) and advances the state every call [AC-002.1]', () => {
    let state = 12345;
    const seenValues = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const result = nextRandom(state);
      expect(result.value).toBeGreaterThanOrEqual(0);
      expect(result.value).toBeLessThan(1);
      expect(result.state).not.toBe(state);
      seenValues.add(result.value);
      state = result.state;
    }
    expect(seenValues.size).toBeGreaterThan(900);
  });

  it('shuffleBag returns a full bag without mutating the shared piece list [AC-002.1]', () => {
    const snapshot = [...PIECE_TYPES];
    const first = shuffleBag(999);
    const second = shuffleBag(first.rngState);
    expect(isFullBag(first.bag)).toBe(true);
    expect(isFullBag(second.bag)).toBe(true);
    expect(first.rngState).not.toBe(999);
    expect(first.rngState).not.toBe(second.rngState);
    expect(PIECE_TYPES).toEqual(snapshot);
  });

  it('starts a new game with the first bag exposed as current plus upcoming queue [AC-002.1]', () => {
    for (const seed of [1, 7, 1234, 987654321]) {
      const state = createGame({ seed });
      expect(state.current).not.toBeNull();
      const upcoming = [state.current!.type, ...state.queue];
      expect(upcoming).toHaveLength(7);
      expect(isFullBag(upcoming)).toBe(true);
      expect(state.next).toBe(state.queue[0]);
      expect(upcoming).toEqual(generatePieceSequence(seed, 7));
    }
  });

  it('keeps dealing complete 7-piece bags while the game spawns new pieces [AC-002.1]', () => {
    const seed = 20251225;
    let state = createGame({ seed });
    const expected = generatePieceSequence(seed, 28);
    const seen: PieceType[] = [state.current!.type];

    for (let i = 0; i < 14; i++) {
      state = spreadAndDrop(state, i);
      expect(state.status).toBe('playing');
      expect(state.next).toBe(state.queue[0]);
      seen.push(state.current!.type);
    }

    expect(seen).toEqual(expected.slice(0, 15));
    expect(isFullBag(seen.slice(0, 7))).toBe(true);
    expect(isFullBag(seen.slice(7, 14))).toBe(true);
    const thirdBag = [state.current!.type, ...state.queue];
    expect(isFullBag(thirdBag)).toBe(true);
    expect(thirdBag).toEqual(expected.slice(14, 21));
  });
});
