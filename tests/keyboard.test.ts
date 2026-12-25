import { describe, expect, it } from 'vitest';
import { bindKeyboard, type KeyboardHandlers, type KeyboardTarget } from '../src/input/keyboard';

type Listener = (event: KeyboardEvent) => void;

class FakeKeyboardTarget implements KeyboardTarget {
  private readonly listeners: Record<'keydown' | 'keyup', Set<Listener>> = {
    keydown: new Set(),
    keyup: new Set(),
  };

  addEventListener(type: 'keydown' | 'keyup', listener: Listener): void {
    this.listeners[type].add(listener);
  }

  removeEventListener(type: 'keydown' | 'keyup', listener: Listener): void {
    this.listeners[type].delete(listener);
  }

  listenerCount(type: 'keydown' | 'keyup'): number {
    return this.listeners[type].size;
  }

  dispatch(type: 'keydown' | 'keyup', code: string, repeat = false): { prevented: boolean } {
    const event = {
      code,
      repeat,
      prevented: false,
      preventDefault(): void {
        this.prevented = true;
      },
    };
    for (const listener of this.listeners[type]) {
      listener(event as unknown as KeyboardEvent);
    }
    return { prevented: event.prevented };
  }
}

function createHandlers(): { handlers: KeyboardHandlers; calls: string[] } {
  const calls: string[] = [];
  const handlers: KeyboardHandlers = {
    onLeft: () => calls.push('left'),
    onRight: () => calls.push('right'),
    onLeftEnd: () => calls.push('leftEnd'),
    onRightEnd: () => calls.push('rightEnd'),
    onRotate: () => calls.push('rotate'),
    onSoftDropStart: () => calls.push('softStart'),
    onSoftDropEnd: () => calls.push('softEnd'),
    onHardDrop: () => calls.push('hardDrop'),
    onPause: () => calls.push('pause'),
    onRestart: () => calls.push('restart'),
  };
  return { handlers, calls };
}

describe('Desktop keyboard controls [AC-002.3]', () => {
  it('maps arrow keys, space and P to the matching game actions [AC-002.3]', () => {
    const target = new FakeKeyboardTarget();
    const { handlers, calls } = createHandlers();
    bindKeyboard(target, handlers);

    expect(target.dispatch('keydown', 'ArrowLeft').prevented).toBe(true);
    expect(target.dispatch('keydown', 'ArrowRight').prevented).toBe(true);
    expect(target.dispatch('keydown', 'ArrowUp').prevented).toBe(true);
    expect(target.dispatch('keydown', 'ArrowDown').prevented).toBe(true);
    expect(target.dispatch('keydown', 'Space').prevented).toBe(true);
    expect(target.dispatch('keydown', 'KeyP').prevented).toBe(true);
    expect(target.dispatch('keydown', 'KeyX').prevented).toBe(true);
    expect(target.dispatch('keydown', 'KeyR').prevented).toBe(true);

    expect(calls).toEqual([
      'left',
      'right',
      'rotate',
      'softStart',
      'hardDrop',
      'pause',
      'rotate',
      'restart',
    ]);

    expect(target.dispatch('keyup', 'ArrowDown').prevented).toBe(true);
    expect(target.dispatch('keyup', 'ArrowLeft').prevented).toBe(true);
    expect(target.dispatch('keyup', 'ArrowRight').prevented).toBe(true);
    expect(calls.slice(8)).toEqual(['softEnd', 'leftEnd', 'rightEnd']);
  });

  it('ignores native key repeat so HoldRepeat owns DAS/ARR [AC-003.1]', () => {
    const target = new FakeKeyboardTarget();
    const { handlers, calls } = createHandlers();
    bindKeyboard(target, handlers);

    target.dispatch('keydown', 'ArrowLeft');
    expect(target.dispatch('keydown', 'ArrowLeft', true)).toEqual({ prevented: true });
    target.dispatch('keydown', 'ArrowDown');
    expect(target.dispatch('keydown', 'ArrowDown', true)).toEqual({ prevented: true });
    expect(target.dispatch('keydown', 'Space', true)).toEqual({ prevented: true });
    expect(calls).toEqual(['left', 'softStart']);
  });

  it('leaves unrelated keys untouched and does nothing on their keyup [AC-002.3]', () => {
    const target = new FakeKeyboardTarget();
    const { handlers, calls } = createHandlers();
    bindKeyboard(target, handlers);

    expect(target.dispatch('keydown', 'KeyA')).toEqual({ prevented: false });
    expect(target.dispatch('keydown', 'Digit1')).toEqual({ prevented: false });
    expect(target.dispatch('keyup', 'KeyA')).toEqual({ prevented: false });
    expect(target.dispatch('keyup', 'Space')).toEqual({ prevented: false });
    expect(calls).toEqual([]);
  });

  it('treats R as optional and does not prevent it when no restart handler exists [AC-002.3]', () => {
    const target = new FakeKeyboardTarget();
    const calls: string[] = [];
    bindKeyboard(target, {
      onLeft: () => calls.push('left'),
      onRight: () => calls.push('right'),
      onRotate: () => calls.push('rotate'),
      onSoftDropStart: () => calls.push('soft'),
      onSoftDropEnd: () => calls.push('softEnd'),
      onHardDrop: () => calls.push('hard'),
      onPause: () => calls.push('pause'),
    });

    expect(target.dispatch('keydown', 'KeyR')).toEqual({ prevented: false });
    expect(calls).toEqual([]);
    expect(target.dispatch('keydown', 'Space').prevented).toBe(true);
    expect(calls).toEqual(['hard']);
  });

  it('removes both listeners when unbound [AC-002.3]', () => {
    const target = new FakeKeyboardTarget();
    const { handlers, calls } = createHandlers();
    const unbind = bindKeyboard(target, handlers);
    expect(target.listenerCount('keydown')).toBe(1);
    expect(target.listenerCount('keyup')).toBe(1);

    unbind();
    expect(target.listenerCount('keydown')).toBe(0);
    expect(target.listenerCount('keyup')).toBe(0);
    expect(target.dispatch('keydown', 'ArrowLeft')).toEqual({ prevented: false });
    expect(target.dispatch('keyup', 'ArrowDown')).toEqual({ prevented: false });
    expect(calls).toEqual([]);
  });
});
