// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { bindHoldButton, type HoldButtonBinding } from '../src/input/holdButton';
import { HoldRepeat } from '../src/input/holdRepeat';

interface PointerInit {
  id?: number;
  button?: number;
  pointerType?: string;
}

function pointerEvent(type: string, init: PointerInit = {}): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    pointerId: { value: init.id ?? 1 },
    pointerType: { value: init.pointerType ?? 'touch' },
    button: { value: init.button ?? 0 },
  });
  return event;
}

describe('Hold button pointer ownership [AC-003.1]', () => {
  const created: Array<{ binding: HoldButtonBinding; button: HTMLButtonElement }> = [];

  function setup(das = 100, arr = 30): {
    button: HTMLButtonElement;
    repeat: HoldRepeat;
    binding: HoldButtonBinding;
    fires: () => number;
  } {
    const button = document.createElement('button');
    document.body.appendChild(button);
    const repeat = new HoldRepeat(das, arr);
    let count = 0;
    const binding = bindHoldButton(button, repeat, () => {
      count++;
    });
    created.push({ binding, button });
    return { button, repeat, binding, fires: () => count };
  }

  afterEach(() => {
    for (const { binding, button } of created.splice(0)) {
      binding.dispose();
      button.remove();
    }
  });

  it('fires once on press, marks the button pressed and starts DAS/ARR [AC-003.1]', () => {
    const { button, repeat, binding, fires } = setup();

    button.dispatchEvent(pointerEvent('pointerdown', { id: 1 }));

    expect(fires()).toBe(1);
    expect(binding.isActive).toBe(true);
    expect(binding.activePointerId).toBe(1);
    expect(button.classList.contains('pressed')).toBe(true);
    expect(repeat.isActive).toBe(true);
    expect(repeat.update(100, () => undefined)).toBe(1);
  });

  it('ignores releases from other pointers while the owning pointer stays active [AC-003.1]', () => {
    const { button, repeat, binding, fires } = setup();

    button.dispatchEvent(pointerEvent('pointerdown', { id: 1 }));
    window.dispatchEvent(pointerEvent('pointerup', { id: 2 }));
    window.dispatchEvent(pointerEvent('pointercancel', { id: 2 }));

    expect(binding.activePointerId).toBe(1);
    expect(binding.isActive).toBe(true);
    expect(button.classList.contains('pressed')).toBe(true);
    expect(repeat.isActive).toBe(true);
    expect(repeat.update(100, () => undefined)).toBe(1);
    expect(fires()).toBe(1);

    window.dispatchEvent(pointerEvent('pointerup', { id: 1 }));
    expect(binding.activePointerId).toBeNull();
    expect(binding.isActive).toBe(false);
    expect(button.classList.contains('pressed')).toBe(false);
    expect(repeat.isActive).toBe(false);
    expect(repeat.update(500, () => undefined)).toBe(0);
  });

  it('ignores a second pointer pressing the same button while it is already held [AC-003.1]', () => {
    const { button, binding, fires } = setup();

    button.dispatchEvent(pointerEvent('pointerdown', { id: 1 }));
    button.dispatchEvent(pointerEvent('pointerdown', { id: 2 }));

    expect(binding.activePointerId).toBe(1);
    expect(fires()).toBe(1);
  });

  it('handles left/right exclusivity through onBeforePress without leaving stale holds [AC-003.1]', () => {
    const leftButton = document.createElement('button');
    const rightButton = document.createElement('button');
    document.body.append(leftButton, rightButton);

    const leftRepeat = new HoldRepeat(100, 30);
    const rightRepeat = new HoldRepeat(100, 30);
    let leftFires = 0;
    let rightFires = 0;
    const refs: { left: HoldButtonBinding | null; right: HoldButtonBinding | null } = {
      left: null,
      right: null,
    };

    const left = bindHoldButton(
      leftButton,
      leftRepeat,
      () => {
        leftFires++;
      },
      { onBeforePress: () => refs.right?.reset() },
    );
    const right = bindHoldButton(
      rightButton,
      rightRepeat,
      () => {
        rightFires++;
      },
      { onBeforePress: () => refs.left?.reset() },
    );
    refs.left = left;
    refs.right = right;
    created.push({ binding: left, button: leftButton }, { binding: right, button: rightButton });

    leftButton.dispatchEvent(pointerEvent('pointerdown', { id: 1 }));
    expect(left.activePointerId).toBe(1);
    expect(leftButton.classList.contains('pressed')).toBe(true);

    rightButton.dispatchEvent(pointerEvent('pointerdown', { id: 2 }));
    expect(left.activePointerId).toBeNull();
    expect(left.isActive).toBe(false);
    expect(leftRepeat.isActive).toBe(false);
    expect(leftButton.classList.contains('pressed')).toBe(false);
    expect(right.activePointerId).toBe(2);
    expect(rightButton.classList.contains('pressed')).toBe(true);
    expect(leftFires).toBe(1);
    expect(rightFires).toBe(1);

    window.dispatchEvent(pointerEvent('pointerup', { id: 1 }));
    expect(right.activePointerId).toBe(2);
    expect(rightButton.classList.contains('pressed')).toBe(true);

    window.dispatchEvent(pointerEvent('pointerup', { id: 2 }));
    expect(right.activePointerId).toBeNull();
    expect(rightButton.classList.contains('pressed')).toBe(false);
    expect(rightRepeat.isActive).toBe(false);
  });

  it('releases on reset and stops reacting after dispose [AC-003.1]', () => {
    const { button, repeat, binding, fires } = setup();

    button.dispatchEvent(pointerEvent('pointerdown', { id: 3 }));
    binding.reset();
    expect(binding.activePointerId).toBeNull();
    expect(button.classList.contains('pressed')).toBe(false);
    expect(repeat.isActive).toBe(false);

    button.dispatchEvent(pointerEvent('pointerdown', { id: 4 }));
    expect(binding.activePointerId).toBe(4);
    binding.dispose();
    expect(binding.activePointerId).toBeNull();
    expect(repeat.isActive).toBe(false);

    button.dispatchEvent(pointerEvent('pointerdown', { id: 5 }));
    expect(binding.activePointerId).toBeNull();
    expect(fires()).toBe(2);
  });

  it('ignores non-primary mouse buttons [AC-003.1]', () => {
    const { button, binding, fires } = setup();

    button.dispatchEvent(pointerEvent('pointerdown', { id: 1, pointerType: 'mouse', button: 2 }));

    expect(binding.isActive).toBe(false);
    expect(fires()).toBe(0);
  });
});
