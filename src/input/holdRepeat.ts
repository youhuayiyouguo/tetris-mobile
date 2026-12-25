/**
 * Delayed Auto Shift / Auto Repeat controller for held buttons and keys.
 * The first action on press is fired by the caller; this class fires repeats
 * after `dasMs` and then every `arrMs` while the control stays held.
 */
export class HoldRepeat {
  private active = false;
  private elapsed = 0;
  private autoStarted = false;

  constructor(
    private readonly dasMs: number,
    private readonly arrMs: number,
  ) {
    if (!Number.isFinite(dasMs) || dasMs < 0) {
      throw new RangeError('HoldRepeat dasMs must be a non-negative finite number');
    }
    if (!Number.isFinite(arrMs) || arrMs <= 0) {
      throw new RangeError('HoldRepeat arrMs must be a positive finite number');
    }
  }

  get isActive(): boolean {
    return this.active;
  }

  /** Begins a hold; resets any previous timing. */
  press(): void {
    this.active = true;
    this.elapsed = 0;
    this.autoStarted = false;
  }

  /** Stops the hold immediately. */
  release(): void {
    this.active = false;
    this.elapsed = 0;
    this.autoStarted = false;
  }

  /** Advances the timer and invokes `fire` for each repeat due. Returns fire count. */
  update(dtMs: number, fire: () => void): number {
    if (!this.active) return 0;
    if (!Number.isFinite(dtMs) || dtMs <= 0) return 0;

    this.elapsed += dtMs;
    let fires = 0;

    if (!this.autoStarted) {
      if (this.elapsed < this.dasMs) return 0;
      this.elapsed -= this.dasMs;
      this.autoStarted = true;
      fire();
      fires++;
    }

    while (this.elapsed >= this.arrMs) {
      this.elapsed -= this.arrMs;
      fire();
      fires++;
    }
    return fires;
  }
}
