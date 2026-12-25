export type GestureAction = 'rotate' | 'moveLeft' | 'moveRight' | 'softDrop' | 'hardDrop';

export interface GestureConfig {
  tapMaxDurationMs: number;
  tapMaxDistancePx: number;
  lockThresholdPx: number;
  moveStepPx: number;
  softDropStepPx: number;
  flingMinDistancePx: number;
  flingVelocityPxPerMs: number;
  flingMaxDurationMs: number;
}

export const DEFAULT_GESTURE_CONFIG: GestureConfig = {
  tapMaxDurationMs: 220,
  tapMaxDistancePx: 10,
  lockThresholdPx: 10,
  moveStepPx: 24,
  softDropStepPx: 24,
  flingMinDistancePx: 60,
  flingVelocityPxPerMs: 1.2,
  flingMaxDurationMs: 180,
};

type Axis = 'none' | 'h' | 'v';

/**
 * Pure single-pointer gesture state machine for the board canvas.
 *
 * - Tap (no axis lock, small move, short duration) -> rotate
 * - Horizontal drag -> moveLeft / moveRight every `moveStepPx`, reversible mid-drag
 * - Slow downward drag -> softDrop every `softDropStepPx`
 * - Fast downward flick -> hardDrop on release
 *
 * Only the first active pointer is tracked so extra fingers never conflict.
 */
export class GestureRecognizer {
  private pointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private startTime = 0;
  private axis: Axis = 'none';
  private signedHorizontalSteps = 0;
  private verticalSteps = 0;
  private emitted: GestureAction[] = [];

  constructor(private readonly config: GestureConfig = DEFAULT_GESTURE_CONFIG) {}

  get isTracking(): boolean {
    return this.pointerId !== null;
  }

  pointerDown(pointerId: number, x: number, y: number, time: number): void {
    if (this.pointerId !== null) return;
    this.pointerId = pointerId;
    this.startX = x;
    this.startY = y;
    this.startTime = time;
    this.axis = 'none';
    this.signedHorizontalSteps = 0;
    this.verticalSteps = 0;
    this.emitted = [];
  }

  pointerMove(pointerId: number, x: number, y: number, _time: number): GestureAction[] {
    if (this.pointerId !== pointerId) return [];
    const dx = x - this.startX;
    const dy = y - this.startY;
    const absX = Math.abs(dx);

    const actions: GestureAction[] = [];

    if (this.axis === 'none') {
      if (absX >= this.config.lockThresholdPx && absX >= Math.abs(dy)) {
        this.axis = 'h';
      } else if (dy >= this.config.lockThresholdPx && dy > absX) {
        this.axis = 'v';
      }
    }

    if (this.axis === 'h') {
      // Signed steps let a drag reverse direction without lifting the finger:
      // dragging right two cells and pulling back one emits moveRight×2, then moveLeft×1.
      const targetSteps = Math.trunc(dx / this.config.moveStepPx);
      while (this.signedHorizontalSteps < targetSteps) {
        this.signedHorizontalSteps++;
        actions.push('moveRight');
        this.emitted.push('moveRight');
      }
      while (this.signedHorizontalSteps > targetSteps) {
        this.signedHorizontalSteps--;
        actions.push('moveLeft');
        this.emitted.push('moveLeft');
      }
    } else if (this.axis === 'v') {
      const targetSteps = Math.floor(dy / this.config.softDropStepPx);
      while (this.verticalSteps < targetSteps) {
        this.verticalSteps++;
        actions.push('softDrop');
        this.emitted.push('softDrop');
      }
    }

    return actions;
  }

  pointerUp(pointerId: number, x: number, y: number, time: number): GestureAction[] {
    if (this.pointerId !== pointerId) return [];
    this.pointerId = null;

    const dx = x - this.startX;
    const dy = y - this.startY;
    const duration = Math.max(0, time - this.startTime);
    const distance = Math.hypot(dx, dy);
    const actions: GestureAction[] = [];

    const downward = dy > 0 && dy > Math.abs(dx);
    const speed = downward ? dy / Math.max(1, duration) : 0;
    const isFling =
      downward &&
      dy >= this.config.flingMinDistancePx &&
      speed >= this.config.flingVelocityPxPerMs &&
      duration <= this.config.flingMaxDurationMs;

    if (isFling) {
      actions.push('hardDrop');
    } else if (
      this.axis === 'none' &&
      this.emitted.length === 0 &&
      distance <= this.config.tapMaxDistancePx &&
      duration <= this.config.tapMaxDurationMs
    ) {
      actions.push('rotate');
    }

    this.reset();
    return actions;
  }

  pointerCancel(pointerId: number): void {
    if (this.pointerId !== pointerId) return;
    this.reset();
  }

  reset(): void {
    this.pointerId = null;
    this.axis = 'none';
    this.signedHorizontalSteps = 0;
    this.verticalSteps = 0;
    this.emitted = [];
  }
}
