// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  STORAGE_KEYS,
  getDefaultStorage,
  loadPreferences,
  saveBestScore,
  saveMuted,
  ScoreTracker,
  submitScore,
  type KeyValueStorage,
} from '../src/storage/preferences';

class MemoryStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  setCalls: Array<[string, string]> = [];

  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.setCalls.push([key, value]);
    this.data.set(key, value);
  }
}

class ThrowingStorage implements KeyValueStorage {
  getItem(): string | null {
    throw new Error('storage read blocked');
  }

  setItem(): void {
    throw new Error('storage write blocked');
  }
}

describe('localStorage persistence for best score and mute preference [AC-004.1] [AC-004.2]', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('returns safe defaults when nothing is stored [AC-004.1]', () => {
    const storage = new MemoryStorage();
    expect(loadPreferences(storage)).toEqual(DEFAULT_PREFERENCES);
    expect(loadPreferences(null)).toEqual({ bestScore: 0, muted: false });
    expect(loadPreferences(undefined)).toEqual({ bestScore: 0, muted: false });
  });

  it('saves and reloads the best score and mute preference [AC-004.1] [AC-004.2]', () => {
    const storage = new MemoryStorage();
    saveBestScore(storage, 4200);
    saveMuted(storage, true);
    expect(storage.data.get(STORAGE_KEYS.bestScore)).toBe('4200');
    expect(storage.data.get(STORAGE_KEYS.muted)).toBe('true');

    const reloaded = loadPreferences(storage);
    expect(reloaded).toEqual({ bestScore: 4200, muted: true });

    saveMuted(storage, false);
    expect(loadPreferences(storage)).toEqual({ bestScore: 4200, muted: false });
  });

  it('falls back to defaults for corrupt or invalid stored values [AC-004.1]', () => {
    const invalidValues = ['abc', '-50', '', '   ', 'NaN', 'Infinity', '1e999'];
    for (const value of invalidValues) {
      const storage = new MemoryStorage();
      storage.setItem(STORAGE_KEYS.bestScore, value);
      expect(loadPreferences(storage).bestScore).toBe(0);
    }

    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.bestScore, '123.9');
    expect(loadPreferences(storage).bestScore).toBe(123);

    storage.setItem(STORAGE_KEYS.muted, 'true');
    expect(loadPreferences(storage).muted).toBe(true);
    storage.setItem(STORAGE_KEYS.muted, '1');
    expect(loadPreferences(storage).muted).toBe(true);
    for (const value of ['false', '0', 'yes', '', 'null']) {
      storage.setItem(STORAGE_KEYS.muted, value);
      expect(loadPreferences(storage).muted).toBe(false);
    }
  });

  it('updates the stored best only when a strictly higher score is submitted [AC-004.1]', () => {
    const storage = new MemoryStorage();

    expect(submitScore(storage, 0)).toEqual({ best: 0, isNewRecord: false });
    expect(storage.setCalls).toHaveLength(0);

    expect(submitScore(storage, 120)).toEqual({ best: 120, isNewRecord: true });
    expect(storage.setCalls).toHaveLength(1);
    expect(loadPreferences(storage).bestScore).toBe(120);

    expect(submitScore(storage, 80)).toEqual({ best: 120, isNewRecord: false });
    expect(submitScore(storage, 120)).toEqual({ best: 120, isNewRecord: false });
    expect(storage.setCalls).toHaveLength(1);
    expect(loadPreferences(storage).bestScore).toBe(120);

    expect(submitScore(storage, 500)).toEqual({ best: 500, isNewRecord: true });
    expect(storage.setCalls).toHaveLength(2);
    expect(loadPreferences(storage).bestScore).toBe(500);

    expect(submitScore(storage, Number.NaN)).toEqual({ best: 500, isNewRecord: false });
    expect(submitScore(storage, -100)).toEqual({ best: 500, isNewRecord: false });
    expect(storage.setCalls).toHaveLength(2);
  });

  it('keeps the previous best when a lower score is submitted after a reload [AC-004.1]', () => {
    const storage = new MemoryStorage();
    submitScore(storage, 900);
    const afterReload: KeyValueStorage = {
      getItem: (key) => storage.getItem(key),
      setItem: (key, value) => storage.setItem(key, value),
    };
    expect(submitScore(afterReload, 300)).toEqual({ best: 900, isNewRecord: false });
    expect(submitScore(afterReload, 901)).toEqual({ best: 901, isNewRecord: true });
  });

  it('does not throw when storage access fails and still reports the in-memory record [AC-004.1]', () => {
    const storage = new ThrowingStorage();
    expect(loadPreferences(storage)).toEqual({ bestScore: 0, muted: false });
    expect(() => saveBestScore(storage, 100)).not.toThrow();
    expect(() => saveMuted(storage, true)).not.toThrow();
    expect(submitScore(storage, 100)).toEqual({ best: 100, isNewRecord: true });
  });

  it('persists across reloads through the real browser localStorage [AC-004.1] [AC-004.2]', () => {
    const first = getDefaultStorage();
    expect(first).not.toBeNull();

    saveMuted(first, true);
    expect(submitScore(first, 750)).toEqual({ best: 750, isNewRecord: true });

    const reloaded = loadPreferences(getDefaultStorage());
    expect(reloaded).toEqual({ bestScore: 750, muted: true });
    expect(window.localStorage.getItem(STORAGE_KEYS.bestScore)).toBe('750');
    expect(window.localStorage.getItem(STORAGE_KEYS.muted)).toBe('true');

    expect(submitScore(window.localStorage, 600)).toEqual({ best: 750, isNewRecord: false });
    expect(loadPreferences(window.localStorage).bestScore).toBe(750);

    expect(submitScore(window.localStorage, 800)).toEqual({ best: 800, isNewRecord: true });
    expect(loadPreferences(window.localStorage).bestScore).toBe(800);
  });
});

describe('ScoreTracker live best-score persistence [AC-004.1]', () => {
  it('persists a new record the moment the live score beats the stored best [AC-004.1]', () => {
    const storage = new MemoryStorage();
    saveBestScore(storage, 500);
    const tracker = new ScoreTracker(storage);
    tracker.beginRun();

    expect(tracker.recordLive(300)).toBe(false);
    expect(storage.setCalls).toHaveLength(1);
    expect(tracker.bestScore).toBe(500);

    expect(tracker.recordLive(700)).toBe(true);
    expect(storage.data.get(STORAGE_KEYS.bestScore)).toBe('700');
    expect(tracker.bestScore).toBe(700);

    expect(tracker.recordLive(700)).toBe(false);
    expect(tracker.recordLive(650)).toBe(false);
    expect(storage.data.get(STORAGE_KEYS.bestScore)).toBe('700');
  });

  it('keeps the live record across a reload without reaching Game Over [AC-004.1]', () => {
    const storage = new MemoryStorage();
    saveBestScore(storage, 100);
    const tracker = new ScoreTracker(storage);
    tracker.beginRun();
    expect(tracker.recordLive(450)).toBe(true);

    const reloaded = new ScoreTracker(storage);
    expect(reloaded.bestScore).toBe(450);
    expect(loadPreferences(storage).bestScore).toBe(450);

    reloaded.beginRun();
    expect(reloaded.finish(300)).toEqual({ best: 450, isNewRecord: false });
    expect(storage.data.get(STORAGE_KEYS.bestScore)).toBe('450');
  });

  it('still reports a new record at Game Over when the record was already saved live [AC-004.1]', () => {
    const storage = new MemoryStorage();
    saveBestScore(storage, 500);
    const tracker = new ScoreTracker(storage);
    tracker.beginRun();
    tracker.recordLive(900);

    expect(tracker.finish(900)).toEqual({ best: 900, isNewRecord: true });
    expect(tracker.startBest).toBe(500);
    expect(storage.data.get(STORAGE_KEYS.bestScore)).toBe('900');
    expect(storage.setCalls).toHaveLength(2);
  });

  it('starts the next run from the updated best after a mid-run restart [AC-004.1]', () => {
    const storage = new MemoryStorage();
    saveBestScore(storage, 500);
    const tracker = new ScoreTracker(storage);
    tracker.beginRun();
    tracker.recordLive(900);

    tracker.beginRun();
    expect(tracker.startBest).toBe(900);
    expect(tracker.finish(800)).toEqual({ best: 900, isNewRecord: false });
    expect(tracker.finish(950)).toEqual({ best: 950, isNewRecord: true });
    expect(storage.data.get(STORAGE_KEYS.bestScore)).toBe('950');
  });

  it('never treats a zero or invalid final score as a new record on a fresh best [AC-004.1]', () => {
    const storage = new MemoryStorage();
    const tracker = new ScoreTracker(storage);
    tracker.beginRun();

    expect(tracker.finish(0)).toEqual({ best: 0, isNewRecord: false });
    expect(tracker.finish(Number.NaN)).toEqual({ best: 0, isNewRecord: false });
    expect(tracker.finish(-20)).toEqual({ best: 0, isNewRecord: false });
    expect(storage.data.has(STORAGE_KEYS.bestScore)).toBe(false);

    expect(tracker.finish(120)).toEqual({ best: 120, isNewRecord: true });
    expect(storage.data.get(STORAGE_KEYS.bestScore)).toBe('120');
  });
});
