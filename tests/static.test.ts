import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function read(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8');
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function readJson<T>(relPath: string): T {
  return JSON.parse(read(relPath)) as T;
}

describe('Mobile shell and viewport contract [AC-001.1] [AC-001.2]', () => {
  it('declares a full-screen, pinch-zoom-disabled mobile viewport with safe-area cover [AC-001.1]', () => {
    const html = read('index.html');
    const viewport = html.match(/<meta\s+name="viewport"\s+content="([^"]+)"/);
    expect(viewport).not.toBeNull();
    const content = viewport![1];
    expect(content).toContain('width=device-width');
    expect(content).toContain('initial-scale=1.0');
    expect(content).toContain('maximum-scale=1.0');
    expect(content).toContain('user-scalable=no');
    expect(content).toContain('viewport-fit=cover');
    expect(html).toContain('<html lang="zh-CN">');
    expect(html).toContain('name="theme-color" content="#0B0F1A"');
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="apple-mobile-web-app-status-bar-style" content="black-translucent"');
  });

  it('provides the board, next preview, HUD, overlays and every control button [AC-001.1] [AC-003.1]', () => {
    const html = read('index.html');
    const requiredIds = [
      'app',
      'hud',
      'score',
      'best',
      'level',
      'next-canvas',
      'btn-pause',
      'btn-restart',
      'btn-mute',
      'stage',
      'board',
      'overlay',
      'overlay-kicker',
      'overlay-title',
      'overlay-stats',
      'final-score',
      'final-best',
      'record-badge',
      'btn-resume',
      'btn-again',
      'btn-restart-overlay',
      'controls',
      'btn-left',
      'btn-rotate',
      'btn-right',
      'btn-soft',
      'btn-drop',
    ];
    for (const id of requiredIds) {
      expect(html, `missing #${id}`).toContain(`id="${id}"`);
    }
    expect(html).toContain('缓降');
    expect(html).toContain('瞬落');
    expect(html).toContain('再来一局');
    expect(html).toContain('新纪录！');
    expect(html).toContain('<script type="module" src="/src/main.ts"></script>');
    expect(html).toContain('<canvas id="board"');
  });

  it('locks layout to one screen with dvh, safe-area insets and no scrolling [AC-001.1]', () => {
    const css = read('src/style.css');
    expect(css).toContain('height: 100dvh');
    expect(css).toContain('height: 100vh');
    expect(css).toContain('env(safe-area-inset-top');
    expect(css).toContain('env(safe-area-inset-bottom');
    expect(css).toContain('env(safe-area-inset-left');
    expect(css).toContain('env(safe-area-inset-right');
    expect(css).toContain('overflow: hidden');
    expect(css).toContain('position: fixed');
    expect(css).toMatch(/\.app\s*\{[^}]*flex-direction:\s*column/s);
    expect(css).toMatch(/\.stage\s*\{[^}]*min-height:\s*0/s);
    expect(css).toMatch(/\.hud\s*\{[^}]*flex:\s*0 0 auto/s);
    expect(css).toMatch(/\.controls\s*\{[^}]*flex:\s*0 0 auto/s);
  });

  it('blocks pinch zoom, text selection, long-press menus and pull-to-refresh in CSS [AC-001.2]', () => {
    const css = read('src/style.css');
    expect(css).toContain('overscroll-behavior: none');
    expect(css).toContain('user-select: none');
    expect(css).toContain('-webkit-user-select: none');
    expect(css).toContain('-webkit-touch-callout: none');
    expect(css).toContain('touch-action: none');
    expect(css).toMatch(/\.board\s*\{[^}]*touch-action:\s*none/s);
    expect(css).toMatch(/\.controls\s*\{[^}]*touch-action:\s*none/s);
    expect(css).toMatch(/\.ctrl-btn\s*\{[^}]*min-height:/s);
    expect(css).toMatch(/\.ctrl-btn\.pressed/);
    expect(css).toMatch(/\.ctrl-btn:active/);
    expect(css).toMatch(/\.overlay\s*\{/);
    expect(css).toMatch(/\.hidden\s*\{[^}]*display:\s*none/s);
  });

  it('prevents context menus, touch scrolling, double-tap zoom and gesture events in JS [AC-001.2]', () => {
    const app = read('src/ui/app.ts');
    expect(app).toContain("addEventListener('contextmenu'");
    expect(app).toContain("addEventListener('touchmove'");
    expect(app).toContain('passive: false');
    expect(app).toContain("addEventListener('dblclick'");
    expect(app).toContain("addEventListener('gesturestart'");
    expect(app).toContain("canvas.addEventListener('pointerdown'");
    expect(app).toContain("canvas.addEventListener('pointermove'");
    expect(app).toContain("canvas.addEventListener('pointerup'");
    expect(app).toContain("canvas.addEventListener('pointercancel'");
    expect(app).toContain('setPointerCapture');
    expect(app).toContain('new GestureRecognizer(');
    expect(app).toContain('new HoldRepeat(');
    expect(app).toContain('bindHoldButton(el.btnLeft');
    expect(app).toContain('bindHoldButton(el.btnRight');
    expect(app).toContain('bindHoldButton(el.btnSoft');
    expect(app).toContain('bindTapButton(el.btnRotate');
    expect(app).toContain('bindTapButton(el.btnDrop');
  });
});

describe('Build and deployment contract [AC-005.1]', () => {
  it('configures Vite with a relative base so assets work under any GitHub Pages sub-path [AC-005.1]', () => {
    const viteConfig = read('vite.config.ts');
    expect(viteConfig).toMatch(/base:\s*'\.\/'/);
    expect(viteConfig).toContain("outDir: 'dist'");
    expect(viteConfig).toContain('defineConfig');
  });

  it('publishes the built site from a gh-pages branch without workflow-scoped credentials [AC-005.1]', () => {
    // Owner decision 2026-12-25: ship via the gh-pages branch so publishing only needs `repo` scope.
    expect(existsSync(resolve(ROOT, '.github/workflows/deploy-pages.yml'))).toBe(false);

    const scriptPath = resolve(ROOT, 'scripts/publish-gh-pages.mjs');
    expect(existsSync(scriptPath)).toBe(true);
    const script = readFileSync(scriptPath, 'utf8');
    expect(script).toContain("'gh-pages'");
    expect(script).toContain('.nojekyll');
    expect(script).toContain('dist');
    expect(script).toContain("'push'");
    expect(script).toContain("'--force'");

    const pkg = readJson<{ scripts: Record<string, string> }>('package.json');
    expect(pkg.scripts['publish:pages']).toContain('npm run build');
    expect(pkg.scripts['publish:pages']).toContain('scripts/publish-gh-pages.mjs');
  });

  it('defines lightweight build/test scripts without runtime framework dependencies [AC-005.1]', () => {
    const pkg = readJson<{
      scripts: Record<string, string>;
      dependencies?: Record<string, string>;
      devDependencies: Record<string, string>;
    }>('package.json');
    expect(pkg.scripts.dev).toContain('vite');
    expect(pkg.scripts.build).toContain('tsc --noEmit');
    expect(pkg.scripts.build).toContain('vite build');
    expect(pkg.scripts.test).toContain('vitest run');
    expect(pkg.scripts.preview).toContain('vite preview');
    expect(pkg.scripts.smoke).toContain('scripts/smoke.mjs');
    expect(pkg.dependencies ?? {}).toEqual({});
    expect(pkg.devDependencies.vite).toBeDefined();
    expect(pkg.devDependencies.typescript).toBeDefined();
    expect(pkg.devDependencies.vitest).toBeDefined();
    expect(Object.keys(pkg.devDependencies).length).toBeLessThanOrEqual(6);
  });

  it('loads no external CDN, font or network resources from the page or CSS [AC-005.1]', () => {
    const html = read('index.html');
    const css = read('src/style.css');
    expect(html).not.toMatch(/(?:src|href)="https?:\/\//);
    expect(html).not.toMatch(/@import/);
    expect(css).not.toMatch(/@import\s+(?:url\()?['"]?https?:\/\//);
    expect(css).not.toMatch(/url\(\s*['"]?https?:\/\//);
    expect(html).toContain('href="./favicon.svg"');
    expect(html).toContain('href="./apple-touch-icon.png"');
    expect(html).toContain('href="./manifest.webmanifest"');
  });

  it('ships a valid PWA manifest whose icons exist on disk [AC-005.1]', () => {
    const manifest = readJson<{
      start_url: string;
      display: string;
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; type: string }>;
    }>('public/manifest.webmanifest');
    expect(manifest.start_url).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#0B0F1A');
    expect(manifest.theme_color).toBe('#0B0F1A');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('./')).toBe(true);
      expect(icon.type).toBe('image/png');
      const file = icon.src.replace('./', 'public/');
      expect(existsSync(resolve(ROOT, file))).toBe(true);
      expect(statSync(resolve(ROOT, file)).size).toBeGreaterThan(200);
    }
    expect(existsSync(resolve(ROOT, 'public/favicon.svg'))).toBe(true);
    expect(existsSync(resolve(ROOT, 'public/apple-touch-icon.png'))).toBe(true);
  });

  it('ships no external audio files because every sound is synthesized in code [AC-004.2]', () => {
    const audioExtensions = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.opus']);
    const files = [...walk(resolve(ROOT, 'public')), ...walk(resolve(ROOT, 'src'))];
    const audioFiles = files.filter((file) => audioExtensions.has(extname(file).toLowerCase()));
    expect(audioFiles).toEqual([]);

    const sfx = read('src/audio/sfx.ts');
    expect(sfx).toContain('createOscillator');
    expect(sfx).toContain('createGain');
    expect(sfx).toContain('AudioContext');
    for (const name of ['move', 'rotate', 'lock', 'clear', 'gameover']) {
      expect(sfx).toContain(name);
    }
  });
});
