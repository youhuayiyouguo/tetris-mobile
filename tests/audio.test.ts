import { describe, expect, it } from 'vitest';
import {
  SFX_NAMES,
  createSfx,
  type AudioContextLike,
  type SfxName,
} from '../src/audio/sfx';

class FakeParam {
  events: Array<{ method: 'set' | 'exp'; value: number; time: number }> = [];

  setValueAtTime(value: number, time: number): void {
    this.events.push({ method: 'set', value, time });
  }

  exponentialRampToValueAtTime(value: number, time: number): void {
    this.events.push({ method: 'exp', value, time });
  }
}

class FakeOscillator {
  type = 'sine';
  frequency = new FakeParam();
  connected: unknown[] = [];
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  connect(destination: unknown): unknown {
    this.connected.push(destination);
    return destination;
  }

  start(time = 0): void {
    this.startedAt = time;
  }

  stop(time = 0): void {
    this.stoppedAt = time;
  }
}

class FakeGain {
  gain = new FakeParam();
  connected: unknown[] = [];

  connect(destination: unknown): unknown {
    this.connected.push(destination);
    return destination;
  }
}

class FakeAudioContext {
  currentTime = 2;
  state: AudioContextState = 'running';
  destination = { kind: 'destination' } as unknown as AudioDestinationNode;
  oscillators: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  resumeCalls = 0;

  createOscillator(): OscillatorNode {
    const osc = new FakeOscillator();
    this.oscillators.push(osc);
    return osc as unknown as OscillatorNode;
  }

  createGain(): GainNode {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain as unknown as GainNode;
  }

  resume(): Promise<void> {
    this.resumeCalls++;
    this.state = 'running';
    return Promise.resolve();
  }
}

function asContext(ctx: FakeAudioContext): AudioContextLike {
  return ctx as unknown as AudioContextLike;
}

describe('Web Audio synthesized sound effects [AC-004.2]', () => {
  it('creates the AudioContext lazily on first playback and reuses it [AC-004.2]', () => {
    const ctx = new FakeAudioContext();
    let factoryCalls = 0;
    const sfx = createSfx({
      getMuted: () => false,
      contextFactory: () => {
        factoryCalls++;
        return asContext(ctx);
      },
    });

    expect(factoryCalls).toBe(0);
    expect(sfx.isSupported()).toBe(true);

    sfx.play('move');
    expect(factoryCalls).toBe(1);
    expect(ctx.oscillators).toHaveLength(1);

    sfx.play('rotate');
    expect(factoryCalls).toBe(1);
    expect(ctx.oscillators).toHaveLength(2);
  });

  it('synthesizes every required sound with valid frequencies and envelopes [AC-004.2]', () => {
    for (const name of SFX_NAMES) {
      const ctx = new FakeAudioContext();
      const sfx = createSfx({ getMuted: () => false, contextFactory: () => asContext(ctx) });
      sfx.play(name);

      expect(ctx.oscillators.length).toBeGreaterThanOrEqual(1);
      expect(ctx.gains.length).toBe(ctx.oscillators.length);

      ctx.oscillators.forEach((osc, index) => {
        const gain = ctx.gains[index];
        expect(osc.connected[0]).toBe(gain);
        expect(gain.connected[0]).toBe(ctx.destination);
        expect(osc.startedAt).not.toBeNull();
        expect(osc.stoppedAt).not.toBeNull();
        expect(osc.stoppedAt as number).toBeGreaterThan(osc.startedAt as number);

        const setFreq = osc.frequency.events.find((event) => event.method === 'set');
        const rampFreq = osc.frequency.events.find((event) => event.method === 'exp');
        expect(setFreq).toBeDefined();
        expect(rampFreq).toBeDefined();
        expect(setFreq!.value).toBeGreaterThan(20);
        expect(rampFreq!.value).toBeGreaterThan(20);
        expect(rampFreq!.value).toBeLessThan(5000);
        expect(rampFreq!.time).toBeGreaterThan(setFreq!.time);

        const gainEvents = gain.gain.events;
        expect(gainEvents.length).toBeGreaterThanOrEqual(3);
        expect(gainEvents[0].value).toBeGreaterThan(0);
        expect(gainEvents[0].value).toBeLessThan(0.01);
        const peak = Math.max(...gainEvents.map((event) => event.value));
        expect(peak).toBeGreaterThan(0.01);
        expect(peak).toBeLessThan(0.2);
        expect(gainEvents[gainEvents.length - 1].value).toBeLessThan(0.01);
      });
    }
  });

  it('plays an ascending three-note arpeggio for a line clear [AC-004.2]', () => {
    const ctx = new FakeAudioContext();
    const sfx = createSfx({ getMuted: () => false, contextFactory: () => asContext(ctx) });
    sfx.play('clear');

    expect(ctx.oscillators).toHaveLength(3);
    const starts = ctx.oscillators.map(
      (osc) => osc.frequency.events.find((event) => event.method === 'set')!.value,
    );
    expect(starts[0]).toBeLessThan(starts[1]);
    expect(starts[1]).toBeLessThan(starts[2]);
    const startTimes = ctx.oscillators.map((osc) => osc.startedAt as number);
    expect(startTimes[0]).toBeLessThan(startTimes[1]);
    expect(startTimes[1]).toBeLessThan(startTimes[2]);
  });

  it('plays a descending sequence for game over [AC-004.2]', () => {
    const ctx = new FakeAudioContext();
    const sfx = createSfx({ getMuted: () => false, contextFactory: () => asContext(ctx) });
    sfx.play('gameover');

    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(3);
    const starts = ctx.oscillators.map(
      (osc) => osc.frequency.events.find((event) => event.method === 'set')!.value,
    );
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i]).toBeLessThan(starts[i - 1]);
    }
  });

  it('uses distinct waveforms for move, rotate and lock [AC-004.2]', () => {
    const ctx = new FakeAudioContext();
    const sfx = createSfx({ getMuted: () => false, contextFactory: () => asContext(ctx) });
    sfx.play('move');
    sfx.play('rotate');
    sfx.play('lock');

    expect(ctx.oscillators.map((osc) => osc.type)).toEqual(['square', 'triangle', 'square']);
    expect(ctx.oscillators).toHaveLength(3);
  });

  it('produces no audio and no context while muted [AC-004.2]', () => {
    const ctx = new FakeAudioContext();
    let factoryCalls = 0;
    let muted = true;
    const sfx = createSfx({
      getMuted: () => muted,
      contextFactory: () => {
        factoryCalls++;
        return asContext(ctx);
      },
    });

    for (const name of SFX_NAMES) sfx.play(name as SfxName);
    expect(factoryCalls).toBe(0);
    expect(ctx.oscillators).toHaveLength(0);

    muted = false;
    sfx.play('move');
    expect(factoryCalls).toBe(1);
    expect(ctx.oscillators).toHaveLength(1);
  });

  it('resumes a suspended context on play and unlock [AC-004.2]', () => {
    const ctx = new FakeAudioContext();
    ctx.state = 'suspended';
    let factoryCalls = 0;
    const sfx = createSfx({
      getMuted: () => false,
      contextFactory: () => {
        factoryCalls++;
        return asContext(ctx);
      },
    });

    sfx.play('lock');
    expect(ctx.resumeCalls).toBe(1);
    expect(ctx.oscillators).toHaveLength(1);

    sfx.play('move');
    expect(ctx.resumeCalls).toBe(1);
  });

  it('unlock warms up the context without playing any sound [AC-004.2]', () => {
    const ctx = new FakeAudioContext();
    ctx.state = 'suspended';
    let factoryCalls = 0;
    const sfx = createSfx({
      getMuted: () => true,
      contextFactory: () => {
        factoryCalls++;
        return asContext(ctx);
      },
    });

    sfx.unlock();
    expect(factoryCalls).toBe(1);
    expect(ctx.resumeCalls).toBe(1);
    expect(ctx.oscillators).toHaveLength(0);
  });

  it('degrades safely when audio is unsupported or construction fails [AC-004.2]', () => {
    const unsupported = createSfx({ getMuted: () => false, contextFactory: () => null });
    expect(() => unsupported.play('move')).not.toThrow();
    expect(() => unsupported.unlock()).not.toThrow();
    expect(unsupported.isSupported()).toBe(false);

    let attempts = 0;
    const throwing = createSfx({
      getMuted: () => false,
      contextFactory: () => {
        attempts++;
        throw new Error('audio blocked');
      },
    });
    expect(() => throwing.play('gameover')).not.toThrow();
    expect(() => throwing.play('clear')).not.toThrow();
    expect(attempts).toBe(1);
    expect(throwing.isSupported()).toBe(false);
  });
});
