import { describe, expect, it } from 'vitest';
import { HoldRepeat } from '../src/input/holdRepeat';

describe('HoldRepeat DAS/ARR controller [AC-003.1]', () => {
  it('does nothing until pressed and fires the first repeat exactly at DAS [AC-003.1]', () => {
    const repeat = new HoldRepeat(170, 40);
    let fires = 0;
    const fire = (): void => {
      fires++;
    };

    expect(repeat.isActive).toBe(false);
    expect(repeat.update(1000, fire)).toBe(0);
    expect(fires).toBe(0);

    repeat.press();
    expect(repeat.isActive).toBe(true);
    expect(repeat.update(169, fire)).toBe(0);
    expect(repeat.update(0.5, fire)).toBe(0);
    expect(repeat.update(0.5, fire)).toBe(1);
    expect(fires).toBe(1);
  });

  it('repeats every ARR after DAS for movement buttons [AC-003.1]', () => {
    const repeat = new HoldRepeat(170, 40);
    const timestamps: number[] = [];
    let elapsed = 0;
    const fire = (): void => {
      timestamps.push(elapsed);
    };

    repeat.press();
    for (let frame = 0; frame < 40; frame++) {
      elapsed += 10;
      repeat.update(10, fire);
    }
    expect(timestamps).toEqual([170, 210, 250, 290, 330, 370]);
  });

  it('handles large frame deltas by firing every due repeat in one update [AC-003.1]', () => {
    const repeat = new HoldRepeat(170, 40);
    let fires = 0;
    const fire = (): void => {
      fires++;
    };

    repeat.press();
    expect(repeat.update(170 + 40 * 3 + 39, fire)).toBe(4);
    expect(fires).toBe(4);
    expect(repeat.update(1, fire)).toBe(1);
    expect(fires).toBe(5);
  });

  it('supports faster soft drop DAS/ARR timings [AC-003.1]', () => {
    const repeat = new HoldRepeat(180, 45);
    const fires: number[] = [];
    let elapsed = 0;
    repeat.press();
    for (let ms = 0; ms < 600; ms++) {
      elapsed += 1;
      repeat.update(1, () => fires.push(elapsed));
    }
    expect(fires).toEqual([180, 225, 270, 315, 360, 405, 450, 495, 540, 585]);
  });

  it('stops firing immediately on release and restarts timing on a new press [AC-003.1]', () => {
    const repeat = new HoldRepeat(100, 30);
    let fires = 0;
    const fire = (): void => {
      fires++;
    };

    repeat.press();
    expect(repeat.update(100, fire)).toBe(1);
    expect(repeat.update(30, fire)).toBe(1);
    repeat.release();
    expect(repeat.isActive).toBe(false);
    expect(repeat.update(500, fire)).toBe(0);
    expect(fires).toBe(2);

    repeat.press();
    expect(repeat.update(99, fire)).toBe(0);
    expect(repeat.update(1, fire)).toBe(1);
    expect(repeat.update(30, fire)).toBe(1);
    expect(fires).toBe(4);
  });

  it('ignores non-positive and non-finite deltas while held [AC-003.1]', () => {
    const repeat = new HoldRepeat(50, 20);
    let fires = 0;
    const fire = (): void => {
      fires++;
    };
    repeat.press();
    expect(repeat.update(0, fire)).toBe(0);
    expect(repeat.update(-10, fire)).toBe(0);
    expect(repeat.update(Number.NaN, fire)).toBe(0);
    expect(repeat.update(Number.POSITIVE_INFINITY, fire)).toBe(0);
    expect(fires).toBe(0);
    expect(repeat.update(50, fire)).toBe(1);
  });

  it('rejects invalid dash/repeat configuration [AC-003.1]', () => {
    expect(() => new HoldRepeat(-1, 40)).toThrow(RangeError);
    expect(() => new HoldRepeat(100, 0)).toThrow(RangeError);
    expect(() => new HoldRepeat(Number.NaN, 40)).toThrow(RangeError);
  });
});
