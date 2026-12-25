import type { HoldRepeat } from './holdRepeat';

export interface HoldButtonOptions {
  /** Called on an accepted press before the first action (e.g. to unlock audio). */
  unlock?: () => void;
  /** Called before a new press takes ownership (e.g. to cancel the opposite direction). */
  onBeforePress?: () => void;
  /** Event target that receives the release events; defaults to `window`. */
  releaseTarget?: EventTarget;
}

export interface HoldButtonBinding {
  /** Pointer currently holding the button, or null when released. */
  readonly activePointerId: number | null;
  readonly isActive: boolean;
  /** Immediately ends the hold (class, capture and auto-repeat) without waiting for pointerup. */
  reset(): void;
  /** Unbinds every listener and ends the hold. */
  dispose(): void;
}

/**
 * Binds a hold-to-repeat button. Each binding tracks the pointer that started the
 * hold so releases from other fingers (e.g. tapping rotate or the board with a
 * second finger) never cancel the active DAS/ARR repeat.
 */
export function bindHoldButton(
  button: HTMLElement,
  repeat: HoldRepeat,
  fire: () => void,
  options: HoldButtonOptions = {},
): HoldButtonBinding {
  const releaseTarget: EventTarget = options.releaseTarget ?? window;
  let activePointerId: number | null = null;

  const releaseCapture = (pointerId: number): void => {
    if (typeof button.hasPointerCapture !== 'function') return;
    if (typeof button.releasePointerCapture !== 'function') return;
    try {
      if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
    } catch (error) {
      void error;
    }
  };

  const reset = (): void => {
    const pointerId = activePointerId;
    activePointerId = null;
    button.classList.remove('pressed');
    repeat.release();
    if (pointerId !== null) releaseCapture(pointerId);
  };

  const press = (event: Event): void => {
    const pointer = event as PointerEvent;
    if (pointer.pointerType === 'mouse' && pointer.button !== 0) return;
    event.preventDefault();
    if (activePointerId !== null) return;
    options.onBeforePress?.();
    activePointerId = pointer.pointerId;
    options.unlock?.();
    button.classList.add('pressed');
    if (typeof button.setPointerCapture === 'function') {
      try {
        button.setPointerCapture(pointer.pointerId);
      } catch (error) {
        void error;
      }
    }
    fire();
    repeat.press();
  };

  const release = (event: Event): void => {
    const pointer = event as PointerEvent;
    if (pointer.pointerType === 'mouse' && pointer.button !== 0) return;
    if (activePointerId === null || pointer.pointerId !== activePointerId) return;
    reset();
  };

  button.addEventListener('pointerdown', press);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  releaseTarget.addEventListener('pointerup', release);
  releaseTarget.addEventListener('pointercancel', release);

  return {
    get activePointerId(): number | null {
      return activePointerId;
    },
    get isActive(): boolean {
      return activePointerId !== null;
    },
    reset,
    dispose(): void {
      reset();
      button.removeEventListener('pointerdown', press);
      button.removeEventListener('pointerup', release);
      button.removeEventListener('pointercancel', release);
      button.removeEventListener('lostpointercapture', release);
      releaseTarget.removeEventListener('pointerup', release);
      releaseTarget.removeEventListener('pointercancel', release);
    },
  };
}
