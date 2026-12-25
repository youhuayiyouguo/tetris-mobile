export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface Preferences {
  bestScore: number;
  muted: boolean;
}

export const STORAGE_KEYS = {
  bestScore: 'tetris.bestScore.v1',
  muted: 'tetris.muted.v1',
} as const;

export const DEFAULT_PREFERENCES: Preferences = { bestScore: 0, muted: false };

function safeGet(storage: KeyValueStorage | null | undefined, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch (error) {
    void error;
    return null;
  }
}

function safeSet(storage: KeyValueStorage | null | undefined, key: string, value: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch (error) {
    void error;
  }
}

/** Returns window.localStorage when accessible, or null in restricted environments. */
export function getDefaultStorage(): KeyValueStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch (error) {
    void error;
    return null;
  }
}

/** Reads persisted preferences, falling back to safe defaults on missing or invalid data. */
export function loadPreferences(storage: KeyValueStorage | null | undefined): Preferences {
  const rawScore = safeGet(storage, STORAGE_KEYS.bestScore);
  let bestScore = 0;
  if (rawScore !== null && rawScore.trim() !== '') {
    const parsed = Number(rawScore);
    if (Number.isFinite(parsed) && parsed > 0) {
      bestScore = Math.floor(parsed);
    }
  }

  const rawMuted = safeGet(storage, STORAGE_KEYS.muted);
  const muted = rawMuted === 'true' || rawMuted === '1';

  return { bestScore, muted };
}

function normalizeScore(score: number): number {
  return Number.isFinite(score) && score > 0 ? Math.floor(score) : 0;
}

export function saveBestScore(storage: KeyValueStorage | null | undefined, score: number): void {
  safeSet(storage, STORAGE_KEYS.bestScore, String(normalizeScore(score)));
}

export function saveMuted(storage: KeyValueStorage | null | undefined, muted: boolean): void {
  safeSet(storage, STORAGE_KEYS.muted, muted ? 'true' : 'false');
}

/**
 * Records a finished game's score. The stored best only changes when the new
 * score is strictly greater than the existing best.
 */
export function submitScore(
  storage: KeyValueStorage | null | undefined,
  score: number,
): { best: number; isNewRecord: boolean } {
  const current = loadPreferences(storage).bestScore;
  const candidate = normalizeScore(score);
  if (candidate > current) {
    saveBestScore(storage, candidate);
    return { best: candidate, isNewRecord: true };
  }
  return { best: current, isNewRecord: false };
}

/**
 * Tracks the best score across a live run. A new record is persisted the moment
 * the live score beats the stored best, so a mid-run refresh or restart can never
 * lose it. `beginRun()` snapshots the baseline at the start of each run so Game
 * Over can decide whether to show the "new record" badge.
 */
export class ScoreTracker {
  private best: number;
  private runStartBest: number;

  constructor(
    private readonly storage: KeyValueStorage | null | undefined,
    initialBest?: number,
  ) {
    const loaded = initialBest === undefined ? loadPreferences(storage).bestScore : normalizeScore(initialBest);
    this.best = loaded;
    this.runStartBest = loaded;
  }

  get bestScore(): number {
    return this.best;
  }

  get startBest(): number {
    return this.runStartBest;
  }

  /** Persists immediately when the live score exceeds the stored best. */
  recordLive(score: number): boolean {
    const candidate = normalizeScore(score);
    if (candidate > this.best) {
      this.best = candidate;
      saveBestScore(this.storage, candidate);
      return true;
    }
    return false;
  }

  /** Snapshots the current best as the baseline for a new run. */
  beginRun(): void {
    this.runStartBest = this.best;
  }

  /** Finalizes a run: persists any record and reports whether it beat the run-start best. */
  finish(score: number): { best: number; isNewRecord: boolean } {
    const candidate = normalizeScore(score);
    this.recordLive(candidate);
    return { best: this.best, isNewRecord: candidate > this.runStartBest };
  }
}
