export type SfxName = 'move' | 'rotate' | 'lock' | 'clear' | 'gameover';

export const SFX_NAMES: readonly SfxName[] = ['move', 'rotate', 'lock', 'clear', 'gameover'];

export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: AudioContextState;
  readonly destination: AudioDestinationNode;
  createOscillator(): OscillatorNode;
  createGain(): GainNode;
  resume(): Promise<void>;
}

export interface SfxOptions {
  getMuted: () => boolean;
  contextFactory?: () => AudioContextLike | null;
}

export interface Sfx {
  play(name: SfxName): void;
  unlock(): void;
  isSupported(): boolean;
}

interface NoteSpec {
  type: OscillatorType;
  from: number;
  to: number;
  duration: number;
  gain: number;
  delay: number;
}

const SFX_NOTES: Record<SfxName, readonly NoteSpec[]> = {
  move: [{ type: 'square', from: 240, to: 180, duration: 0.045, gain: 0.03, delay: 0 }],
  rotate: [{ type: 'triangle', from: 460, to: 720, duration: 0.065, gain: 0.045, delay: 0 }],
  lock: [{ type: 'square', from: 170, to: 90, duration: 0.08, gain: 0.05, delay: 0 }],
  clear: [
    { type: 'triangle', from: 523.25, to: 659.25, duration: 0.09, gain: 0.05, delay: 0 },
    { type: 'triangle', from: 659.25, to: 783.99, duration: 0.09, gain: 0.055, delay: 0.055 },
    { type: 'triangle', from: 783.99, to: 1046.5, duration: 0.12, gain: 0.06, delay: 0.11 },
  ],
  gameover: [
    { type: 'sawtooth', from: 392, to: 311.13, duration: 0.16, gain: 0.055, delay: 0 },
    { type: 'sawtooth', from: 311.13, to: 233.08, duration: 0.16, gain: 0.055, delay: 0.12 },
    { type: 'sawtooth', from: 233.08, to: 155.56, duration: 0.18, gain: 0.06, delay: 0.24 },
    { type: 'sawtooth', from: 155.56, to: 98, duration: 0.26, gain: 0.06, delay: 0.36 },
  ],
};

type AudioContextCtor = new () => AudioContextLike;

function hasNativeAudioContext(): boolean {
  const scope = globalThis as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return typeof (scope.AudioContext ?? scope.webkitAudioContext) === 'function';
}

function defaultContextFactory(): AudioContextLike | null {
  const scope = globalThis as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  return new Ctor();
}

/**
 * Synthesises all game sounds with Web Audio oscillators (no audio files).
 * The AudioContext is created lazily on the first user gesture / sound.
 */
export function createSfx(options: SfxOptions): Sfx {
  const factory = options.contextFactory ?? defaultContextFactory;
  let context: AudioContextLike | null = null;
  let failed = false;

  const ensureContext = (): AudioContextLike | null => {
    if (context !== null) return context;
    if (failed) return null;
    try {
      context = factory();
    } catch (error) {
      void error;
      context = null;
    }
    if (context === null) failed = true;
    return context;
  };

  const resumeIfNeeded = (ctx: AudioContextLike): void => {
    if (ctx.state !== 'suspended') return;
    try {
      const result = ctx.resume();
      if (result && typeof result.catch === 'function') {
        result.catch((error: unknown) => {
          void error;
        });
      }
    } catch (error) {
      void error;
    }
  };

  const play = (name: SfxName): void => {
    if (options.getMuted()) return;
    const ctx = ensureContext();
    if (!ctx) return;
    resumeIfNeeded(ctx);

    const notes = SFX_NOTES[name];
    if (!notes) return;
    const baseTime = ctx.currentTime + 0.001;

    try {
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = baseTime + note.delay;
        const end = start + note.duration;
        const attackEnd = start + Math.min(0.012, note.duration / 3);

        osc.type = note.type;
        osc.frequency.setValueAtTime(note.from, start);
        osc.frequency.exponentialRampToValueAtTime(note.to, end);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(note.gain, attackEnd);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(end + 0.01);
      }
    } catch (error) {
      void error;
    }
  };

  const unlock = (): void => {
    const ctx = ensureContext();
    if (ctx) resumeIfNeeded(ctx);
  };

  return {
    play,
    unlock,
    isSupported: () => !failed && (context !== null || options.contextFactory !== undefined || hasNativeAudioContext()),
  };
}
