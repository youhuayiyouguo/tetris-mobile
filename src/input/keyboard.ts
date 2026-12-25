export interface KeyboardHandlers {
  onLeft: () => void;
  onRight: () => void;
  onLeftEnd?: () => void;
  onRightEnd?: () => void;
  onRotate: () => void;
  onSoftDropStart: () => void;
  onSoftDropEnd: () => void;
  onHardDrop: () => void;
  onPause: () => void;
  onRestart?: () => void;
}

export interface KeyboardTarget {
  addEventListener(type: 'keydown' | 'keyup', listener: (event: KeyboardEvent) => void): void;
  removeEventListener(type: 'keydown' | 'keyup', listener: (event: KeyboardEvent) => void): void;
}

const HANDLED_CODES = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'KeyX',
  'KeyP',
  'KeyR',
]);

/**
 * Binds desktop keyboard controls: arrows move/soft-drop/rotate, Space hard
 * drops, P pauses. Native key repeat is ignored so HoldRepeat owns DAS/ARR.
 */
export function bindKeyboard(target: KeyboardTarget, handlers: KeyboardHandlers): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    const code = event.code;
    if (!HANDLED_CODES.has(code)) return;

    if (event.repeat) {
      event.preventDefault();
      return;
    }

    switch (code) {
      case 'ArrowLeft':
        event.preventDefault();
        handlers.onLeft();
        break;
      case 'ArrowRight':
        event.preventDefault();
        handlers.onRight();
        break;
      case 'ArrowDown':
        event.preventDefault();
        handlers.onSoftDropStart();
        break;
      case 'ArrowUp':
      case 'KeyX':
        event.preventDefault();
        handlers.onRotate();
        break;
      case 'Space':
        event.preventDefault();
        handlers.onHardDrop();
        break;
      case 'KeyP':
        event.preventDefault();
        handlers.onPause();
        break;
      case 'KeyR':
        if (handlers.onRestart) {
          event.preventDefault();
          handlers.onRestart();
        }
        break;
      default:
        break;
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'ArrowDown':
        event.preventDefault();
        handlers.onSoftDropEnd();
        break;
      case 'ArrowLeft':
        if (handlers.onLeftEnd) {
          event.preventDefault();
          handlers.onLeftEnd();
        }
        break;
      case 'ArrowRight':
        if (handlers.onRightEnd) {
          event.preventDefault();
          handlers.onRightEnd();
        }
        break;
      default:
        break;
    }
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);

  return () => {
    target.removeEventListener('keydown', onKeyDown);
    target.removeEventListener('keyup', onKeyUp);
  };
}
