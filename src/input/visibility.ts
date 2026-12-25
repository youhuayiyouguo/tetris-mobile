export interface VisibilitySource {
  readonly visibilityState: string;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

/**
 * Calls `onHidden` whenever the page becomes hidden (tab switch, app
 * background, screen lock). Returns an unbind function.
 */
export function bindAutoPause(source: VisibilitySource, onHidden: () => void): () => void {
  const handler = (): void => {
    if (source.visibilityState === 'hidden') onHidden();
  };
  source.addEventListener('visibilitychange', handler);
  return () => {
    source.removeEventListener('visibilitychange', handler);
  };
}
