import { createSfx, type Sfx } from '../audio/sfx';
import {
  createGame,
  hardDrop,
  moveHorizontal,
  restartGame,
  rotateCW,
  setPaused,
  softDrop,
  tick,
} from '../engine/engine';
import type { GameState } from '../engine/types';
import { DEFAULT_GESTURE_CONFIG, GestureRecognizer, type GestureAction } from '../input/gestures';
import { bindHoldButton, type HoldButtonBinding } from '../input/holdButton';
import { HoldRepeat } from '../input/holdRepeat';
import { bindKeyboard } from '../input/keyboard';
import { bindAutoPause, type VisibilitySource } from '../input/visibility';
import {
  getDefaultStorage,
  loadPreferences,
  saveMuted,
  ScoreTracker,
  type KeyValueStorage,
  type Preferences,
} from '../storage/preferences';
import { BoardRenderer } from './renderer';

const DAS_MOVE_MS = 170;
const ARR_MOVE_MS = 40;
const DAS_SOFT_MS = 180;
const ARR_SOFT_MS = 45;
const MAX_FRAME_DT_MS = 100;

interface Elements {
  app: HTMLElement;
  stage: HTMLElement;
  board: HTMLCanvasElement;
  nextCanvas: HTMLCanvasElement;
  score: HTMLElement;
  best: HTMLElement;
  level: HTMLElement;
  overlay: HTMLElement;
  overlayKicker: HTMLElement;
  overlayTitle: HTMLElement;
  overlayStats: HTMLElement;
  finalScore: HTMLElement;
  finalBest: HTMLElement;
  recordBadge: HTMLElement;
  btnResume: HTMLButtonElement;
  btnAgain: HTMLButtonElement;
  btnRestartOverlay: HTMLButtonElement;
  btnPause: HTMLButtonElement;
  btnRestart: HTMLButtonElement;
  btnMute: HTMLButtonElement;
  btnLeft: HTMLButtonElement;
  btnRotate: HTMLButtonElement;
  btnRight: HTMLButtonElement;
  btnSoft: HTMLButtonElement;
  btnDrop: HTMLButtonElement;
}

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing required element #${id}`);
  return element as T;
}

function collectElements(): Elements {
  return {
    app: requireElement<HTMLElement>('app'),
    stage: requireElement<HTMLElement>('stage'),
    board: requireElement<HTMLCanvasElement>('board'),
    nextCanvas: requireElement<HTMLCanvasElement>('next-canvas'),
    score: requireElement<HTMLElement>('score'),
    best: requireElement<HTMLElement>('best'),
    level: requireElement<HTMLElement>('level'),
    overlay: requireElement<HTMLElement>('overlay'),
    overlayKicker: requireElement<HTMLElement>('overlay-kicker'),
    overlayTitle: requireElement<HTMLElement>('overlay-title'),
    overlayStats: requireElement<HTMLElement>('overlay-stats'),
    finalScore: requireElement<HTMLElement>('final-score'),
    finalBest: requireElement<HTMLElement>('final-best'),
    recordBadge: requireElement<HTMLElement>('record-badge'),
    btnResume: requireElement<HTMLButtonElement>('btn-resume'),
    btnAgain: requireElement<HTMLButtonElement>('btn-again'),
    btnRestartOverlay: requireElement<HTMLButtonElement>('btn-restart-overlay'),
    btnPause: requireElement<HTMLButtonElement>('btn-pause'),
    btnRestart: requireElement<HTMLButtonElement>('btn-restart'),
    btnMute: requireElement<HTMLButtonElement>('btn-mute'),
    btnLeft: requireElement<HTMLButtonElement>('btn-left'),
    btnRotate: requireElement<HTMLButtonElement>('btn-rotate'),
    btnRight: requireElement<HTMLButtonElement>('btn-right'),
    btnSoft: requireElement<HTMLButtonElement>('btn-soft'),
    btnDrop: requireElement<HTMLButtonElement>('btn-drop'),
  };
}

type OverlayMode = 'paused' | 'gameover';

export interface AppOptions {
  /** Optional pre-built game state (used by tests for deterministic scenarios). */
  initialState?: GameState;
  /** Seed used when creating a fresh game without `initialState`. */
  seed?: number;
  /** Storage override; defaults to window.localStorage. */
  storage?: KeyValueStorage | null;
}

export interface AppHandle {
  getState(): GameState;
  destroy(): void;
}

/** Boots the game inside the existing DOM and returns a handle for tests/teardown. */
export function bootApp(options: AppOptions = {}): AppHandle {
  const el = collectElements();
  const storage: KeyValueStorage | null = options.storage !== undefined ? options.storage : getDefaultStorage();
  let prefs: Preferences = loadPreferences(storage);
  let state: GameState = options.initialState ?? createGame({ seed: options.seed });
  const tracker = new ScoreTracker(storage, prefs.bestScore);
  tracker.beginRun();
  const cleanups: Array<() => void> = [];
  let running = true;
  let rafId = 0;

  const renderer = new BoardRenderer(el.board, el.nextCanvas);
  const sfx: Sfx = createSfx({ getMuted: () => prefs.muted });
  const gesture = new GestureRecognizer(DEFAULT_GESTURE_CONFIG);

  const leftRepeat = new HoldRepeat(DAS_MOVE_MS, ARR_MOVE_MS);
  const rightRepeat = new HoldRepeat(DAS_MOVE_MS, ARR_MOVE_MS);
  const softRepeat = new HoldRepeat(DAS_SOFT_MS, ARR_SOFT_MS);
  const keyLeftRepeat = new HoldRepeat(DAS_MOVE_MS, ARR_MOVE_MS);
  const keyRightRepeat = new HoldRepeat(DAS_MOVE_MS, ARR_MOVE_MS);
  const keySoftRepeat = new HoldRepeat(DAS_SOFT_MS, ARR_SOFT_MS);

  let lastFrame = performance.now();
  const hudCache = { score: -1, best: -1, level: -1, muted: null as boolean | null, status: '' };
  const muteOnIcon = el.btnMute.querySelector<SVGElement>('.icon-sound-on');
  const muteOffIcon = el.btnMute.querySelector<SVGElement>('.icon-sound-off');

  // ---------- HUD & overlays ----------

  function syncHud(): void {
    if (hudCache.score !== state.score) {
      el.score.textContent = String(state.score);
      hudCache.score = state.score;
    }
    if (tracker.recordLive(state.score)) {
      prefs = { ...prefs, bestScore: tracker.bestScore };
    }
    const shownBest = Math.max(prefs.bestScore, state.score);
    if (hudCache.best !== shownBest) {
      el.best.textContent = String(shownBest);
      hudCache.best = shownBest;
    }
    if (hudCache.level !== state.level) {
      el.level.textContent = String(state.level);
      hudCache.level = state.level;
    }
    if (hudCache.muted !== prefs.muted) {
      muteOnIcon?.classList.toggle('hidden', prefs.muted);
      muteOffIcon?.classList.toggle('hidden', !prefs.muted);
      el.btnMute.setAttribute('aria-pressed', String(prefs.muted));
      el.btnMute.setAttribute('aria-label', prefs.muted ? '取消静音' : '静音');
      hudCache.muted = prefs.muted;
    }
    if (hudCache.status !== state.status) {
      const paused = state.status === 'paused';
      el.btnPause.textContent = paused ? '▶' : 'Ⅱ';
      el.btnPause.setAttribute('aria-label', paused ? '继续游戏' : '暂停游戏');
      el.btnPause.setAttribute('aria-pressed', String(paused));
      hudCache.status = state.status;
    }
  }

  function showOverlay(mode: OverlayMode): void {
    el.overlay.classList.remove('hidden');
    if (mode === 'paused') {
      el.overlayKicker.textContent = 'PAUSED';
      el.overlayTitle.textContent = '已暂停';
      el.overlayStats.classList.add('hidden');
      el.btnResume.classList.remove('hidden');
      el.btnAgain.classList.add('hidden');
      el.btnRestartOverlay.classList.remove('hidden');
    } else {
      el.overlayKicker.textContent = 'GAME OVER';
      el.overlayTitle.textContent = '游戏结束';
      el.overlayStats.classList.remove('hidden');
      el.btnResume.classList.add('hidden');
      el.btnAgain.classList.remove('hidden');
      el.btnRestartOverlay.classList.add('hidden');
    }
  }

  function hideOverlay(): void {
    el.overlay.classList.add('hidden');
  }

  // ---------- Holds ----------

  const holdBindings: HoldButtonBinding[] = [];
  const holdRefs: { left: HoldButtonBinding | null; right: HoldButtonBinding | null } = {
    left: null,
    right: null,
  };

  function releaseAllHolds(): void {
    for (const binding of holdBindings) binding.reset();
    keyLeftRepeat.release();
    keyRightRepeat.release();
    keySoftRepeat.release();
    for (const button of [el.btnLeft, el.btnRight, el.btnRotate, el.btnSoft, el.btnDrop]) {
      button.classList.remove('pressed');
    }
  }

  // ---------- Game actions ----------

  function outcomeOf(prev: GameState, next: GameState): 'gameover' | 'clear' | 'lock' | null {
    if (next.status === 'gameover' && prev.status !== 'gameover') return 'gameover';
    if (next.lines > prev.lines) return 'clear';
    if (next.board !== prev.board) return 'lock';
    return null;
  }

  function handleLockOutcome(prev: GameState, next: GameState): 'gameover' | 'clear' | 'lock' | null {
    const outcome = outcomeOf(prev, next);
    if (outcome === null) return null;
    if (outcome === 'gameover') {
      sfx.play('gameover');
      finishGame(next);
      return outcome;
    }
    // The active piece locked or cleared lines: terminate any in-flight board
    // gesture right away so the remaining pointer events (e.g. the pointerup of
    // a fling) can never be applied to the newly spawned piece.
    gesture.reset();
    if (outcome === 'clear') sfx.play('clear');
    else sfx.play('lock');
    // Persist a live record immediately instead of waiting for Game Over.
    syncHud();
    return outcome;
  }

  function finishGame(finalState: GameState): void {
    releaseAllHolds();
    gesture.reset();
    const result = tracker.finish(finalState.score);
    prefs = { ...prefs, bestScore: result.best };
    el.finalScore.textContent = String(finalState.score);
    el.finalBest.textContent = String(result.best);
    el.recordBadge.classList.toggle('hidden', !result.isNewRecord);
    showOverlay('gameover');
    syncHud();
  }

  function performMove(dir: -1 | 1): void {
    if (state.status !== 'playing') return;
    const prev = state;
    const next = moveHorizontal(state, dir);
    if (next !== prev) {
      state = next;
      sfx.play('move');
    }
  }

  function performRotate(): void {
    if (state.status !== 'playing') return;
    const prev = state;
    const next = rotateCW(state);
    if (next !== prev) {
      state = next;
      sfx.play('rotate');
    }
  }

  function performSoftDrop(): boolean {
    if (state.status !== 'playing') return false;
    const prev = state;
    const next = softDrop(state);
    if (next === prev) return false;
    state = next;
    return handleLockOutcome(prev, next) !== null;
  }

  function performHardDrop(): boolean {
    if (state.status !== 'playing') return false;
    const prev = state;
    const next = hardDrop(state);
    state = next;
    return handleLockOutcome(prev, next) !== null;
  }

  function pauseGame(): void {
    if (state.status !== 'playing') return;
    state = setPaused(state, true);
    releaseAllHolds();
    gesture.reset();
    showOverlay('paused');
    syncHud();
  }

  function resumeGame(): void {
    if (state.status !== 'paused') return;
    state = setPaused(state, false);
    lastFrame = performance.now();
    hideOverlay();
    syncHud();
  }

  function togglePause(): void {
    if (state.status === 'playing') pauseGame();
    else if (state.status === 'paused') resumeGame();
  }

  function restart(): void {
    releaseAllHolds();
    gesture.reset();
    state = restartGame(state);
    tracker.beginRun();
    lastFrame = performance.now();
    hideOverlay();
    syncHud();
  }

  function toggleMute(): void {
    prefs = { ...prefs, muted: !prefs.muted };
    saveMuted(storage, prefs.muted);
    syncHud();
    if (!prefs.muted) sfx.play('rotate');
  }

  // ---------- Board sizing ----------

  function resizeBoard(): void {
    const rect = el.stage.getBoundingClientRect();
    const availW = Math.floor(rect.width);
    const availH = Math.floor(rect.height);
    if (availW <= 0 || availH <= 0) return;
    const cssWidth = Math.max(140, Math.min(availW, Math.floor(availH / 2)));
    const cssHeight = cssWidth * 2;
    renderer.resize(cssWidth, cssHeight, window.devicePixelRatio || 1);
  }

  // ---------- Input wiring ----------

  function runGestureActions(actions: GestureAction[]): void {
    for (const action of actions) {
      if (state.status !== 'playing') break;
      let locked = false;
      switch (action) {
        case 'rotate':
          performRotate();
          break;
        case 'moveLeft':
          performMove(-1);
          break;
        case 'moveRight':
          performMove(1);
          break;
        case 'softDrop':
          locked = performSoftDrop();
          break;
        case 'hardDrop':
          locked = performHardDrop();
          break;
        default:
          break;
      }
      // Once the piece locks the gesture has been reset; never apply the
      // remaining actions of the same event to the freshly spawned piece.
      if (locked) break;
    }
  }

  function bindBoardPointer(canvas: HTMLCanvasElement): void {
    const stamp = (event: PointerEvent): number =>
      Number.isFinite(event.timeStamp) && event.timeStamp > 0 ? event.timeStamp : performance.now();

    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      sfx.unlock();
      if (state.status !== 'playing') {
        gesture.reset();
        return;
      }
      if (typeof canvas.setPointerCapture === 'function') {
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch (error) {
          void error;
        }
      }
      gesture.pointerDown(event.pointerId, event.clientX, event.clientY, stamp(event));
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!gesture.isTracking) return;
      event.preventDefault();
      runGestureActions(gesture.pointerMove(event.pointerId, event.clientX, event.clientY, stamp(event)));
    });

    const onPointerUp = (event: PointerEvent): void => {
      if (!gesture.isTracking) return;
      event.preventDefault();
      runGestureActions(gesture.pointerUp(event.pointerId, event.clientX, event.clientY, stamp(event)));
    };
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', (event) => gesture.pointerCancel(event.pointerId));
    canvas.addEventListener('lostpointercapture', (event) => gesture.pointerCancel(event.pointerId));
  }

  function bindTapButton(button: HTMLButtonElement, fire: () => void): void {
    button.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      sfx.unlock();
      button.classList.add('pressed');
      if (typeof button.setPointerCapture === 'function') {
        try {
          button.setPointerCapture(event.pointerId);
        } catch (error) {
          void error;
        }
      }
      fire();
    });
    const clear = (): void => {
      button.classList.remove('pressed');
    };
    button.addEventListener('pointerup', clear);
    button.addEventListener('pointercancel', clear);
    button.addEventListener('lostpointercapture', clear);
  }

  function preventBrowserGestures(root: HTMLElement): void {
    root.addEventListener('contextmenu', (event) => event.preventDefault());
    root.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });
    root.addEventListener('dblclick', (event) => event.preventDefault());
    root.addEventListener('gesturestart', (event) => event.preventDefault());
  }

  // ---------- Wiring ----------

  preventBrowserGestures(el.app);
  bindBoardPointer(el.board);

  const leftBinding = bindHoldButton(el.btnLeft, leftRepeat, () => performMove(-1), {
    unlock: () => sfx.unlock(),
    onBeforePress: () => holdRefs.right?.reset(),
  });
  const rightBinding = bindHoldButton(el.btnRight, rightRepeat, () => performMove(1), {
    unlock: () => sfx.unlock(),
    onBeforePress: () => holdRefs.left?.reset(),
  });
  const softBinding = bindHoldButton(el.btnSoft, softRepeat, () => performSoftDrop(), {
    unlock: () => sfx.unlock(),
  });
  holdRefs.left = leftBinding;
  holdRefs.right = rightBinding;
  holdBindings.push(leftBinding, rightBinding, softBinding);
  cleanups.push(
    () => leftBinding.dispose(),
    () => rightBinding.dispose(),
    () => softBinding.dispose(),
  );
  bindTapButton(el.btnRotate, () => performRotate());
  bindTapButton(el.btnDrop, () => performHardDrop());

  el.btnPause.addEventListener('click', () => {
    sfx.unlock();
    togglePause();
  });
  el.btnRestart.addEventListener('click', () => {
    sfx.unlock();
    restart();
  });
  el.btnMute.addEventListener('click', () => {
    toggleMute();
  });
  el.btnResume.addEventListener('click', () => {
    sfx.unlock();
    resumeGame();
  });
  el.btnAgain.addEventListener('click', () => {
    sfx.unlock();
    restart();
  });
  el.btnRestartOverlay.addEventListener('click', () => {
    sfx.unlock();
    restart();
  });

  cleanups.push(
    bindKeyboard(window, {
      onLeft: () => {
        sfx.unlock();
        performMove(-1);
        keyLeftRepeat.press();
      },
      onRight: () => {
        sfx.unlock();
        performMove(1);
        keyRightRepeat.press();
      },
      onLeftEnd: () => keyLeftRepeat.release(),
      onRightEnd: () => keyRightRepeat.release(),
      onRotate: () => {
        sfx.unlock();
        performRotate();
      },
      onSoftDropStart: () => {
        sfx.unlock();
        performSoftDrop();
        keySoftRepeat.press();
      },
      onSoftDropEnd: () => keySoftRepeat.release(),
      onHardDrop: () => {
        sfx.unlock();
        performHardDrop();
      },
      onPause: () => {
        sfx.unlock();
        togglePause();
      },
      onRestart: () => {
        sfx.unlock();
        restart();
      },
    }),
  );

  const onWindowBlur = (): void => {
    releaseAllHolds();
    gesture.reset();
  };
  window.addEventListener('blur', onWindowBlur);
  cleanups.push(() => window.removeEventListener('blur', onWindowBlur));

  cleanups.push(
    bindAutoPause(document as unknown as VisibilitySource, () => {
      if (state.status === 'playing') pauseGame();
    }),
  );

  // ---------- Main loop ----------

  function frame(now: number): void {
    if (!running) return;
    const rawDt = now - lastFrame;
    lastFrame = now;
    const dt = Math.min(Math.max(0, Number.isFinite(rawDt) ? rawDt : 0), MAX_FRAME_DT_MS);

    if (state.status === 'playing') {
      leftRepeat.update(dt, () => performMove(-1));
      rightRepeat.update(dt, () => performMove(1));
      softRepeat.update(dt, () => performSoftDrop());
      keyLeftRepeat.update(dt, () => performMove(-1));
      keyRightRepeat.update(dt, () => performMove(1));
      keySoftRepeat.update(dt, () => performSoftDrop());

      if (state.status === 'playing') {
        const prev = state;
        const next = tick(state, dt);
        if (next !== prev) {
          state = next;
          handleLockOutcome(prev, next);
        }
      }
    }

    syncHud();
    renderer.render(state, state.status === 'playing' ? now : 0);
    rafId = requestAnimationFrame(frame);
  }

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => resizeBoard());
    observer.observe(el.stage);
    cleanups.push(() => observer.disconnect());
  }
  window.addEventListener('resize', resizeBoard);
  window.addEventListener('orientationchange', resizeBoard);
  cleanups.push(() => window.removeEventListener('resize', resizeBoard));
  cleanups.push(() => window.removeEventListener('orientationchange', resizeBoard));

  resizeBoard();
  requestAnimationFrame(resizeBoard);
  syncHud();
  hideOverlay();
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);

  return {
    getState: () => state,
    destroy: () => {
      running = false;
      if (rafId !== 0) cancelAnimationFrame(rafId);
      for (const cleanup of cleanups.splice(0)) cleanup();
    },
  };
}
