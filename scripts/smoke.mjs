import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(ROOT, 'dist');
const BUDGET_BYTES = 150 * 1024;
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.opus']);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => resolvePort(port));
    });
  });
}

async function waitForServer(url, child, stderrRef, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (child.exitCode !== null) {
      fail(`vite preview exited early with code ${child.exitCode}: ${stderrRef.text.trim()}`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return response;
    } catch (error) {
      void error;
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 150));
  }
  fail(`vite preview did not become ready at ${url}`);
  return null;
}

function checkDist() {
  const indexPath = resolve(DIST, 'index.html');
  assert(existsSync(indexPath), 'dist/index.html missing; run `npm run build` first');

  const files = walk(DIST).map((full) => {
    const rel = relative(DIST, full).replace(/\\/g, '/');
    const buffer = readFileSync(full);
    return {
      rel,
      bytes: buffer.length,
      gzipBytes: gzipSync(buffer, { level: 9 }).length,
      ext: extname(full).toLowerCase(),
    };
  });

  let totalBytes = 0;
  let totalGzip = 0;
  console.log('SMOKE dist assets:');
  for (const file of files.sort((a, b) => a.rel.localeCompare(b.rel))) {
    totalBytes += file.bytes;
    totalGzip += file.gzipBytes;
    console.log(
      `  ${file.rel.padEnd(36)} ${String(file.bytes).padStart(8)} B  (gzip ${String(file.gzipBytes).padStart(7)} B)`,
    );
    assert(!AUDIO_EXTENSIONS.has(file.ext), `unexpected external audio asset in dist: ${file.rel}`);
    assert(!file.rel.endsWith('.map'), `source map should not ship in dist: ${file.rel}`);
  }
  console.log(`  TOTAL ${totalBytes} B (gzip ${totalGzip} B), budget ${BUDGET_BYTES} B`);

  assert(totalBytes < BUDGET_BYTES, `dist total ${totalBytes} B exceeds ${BUDGET_BYTES} B budget`);
  assert(
    files.some((file) => file.ext === '.js'),
    'dist contains no JavaScript bundle',
  );
  assert(
    files.some((file) => file.ext === '.css'),
    'dist contains no CSS bundle',
  );

  const html = readFileSync(indexPath, 'utf8');
  assert(html.includes('id="app"'), 'built index.html is missing #app');
  assert(html.includes('id="board"'), 'built index.html is missing #board');
  assert(html.includes('viewport-fit=cover'), 'built index.html is missing viewport-fit=cover');
  assert(!/(?:src|href)="\/assets\//.test(html), 'built index.html uses absolute /assets/ paths');

  const refs = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), (match) => match[1]);
  assert(refs.length >= 3, 'built index.html references too few local assets');
  for (const ref of refs) {
    assert(!/^(?:https?:)?\/\//.test(ref), `external resource reference in built HTML: ${ref}`);
    assert(!ref.startsWith('/'), `absolute asset path breaks sub-path hosting: ${ref}`);
    assert(ref.startsWith('./'), `asset reference must be relative (./...): ${ref}`);
    const cleanRef = ref.split('?')[0].split('#')[0];
    const assetPath = resolve(DIST, cleanRef.slice(2));
    assert(existsSync(assetPath), `referenced asset missing from dist: ${ref}`);
  }

  const cssFiles = files.filter((file) => file.ext === '.css');
  for (const file of cssFiles) {
    const css = readFileSync(resolve(DIST, file.rel), 'utf8');
    assert(!/@import\s+(?:url\()?['"]?https?:\/\//.test(css), `external CSS import in ${file.rel}`);
    assert(!/url\(\s*['"]?https?:\/\//.test(css), `external CSS url() in ${file.rel}`);
    assert(css.includes('100dvh'), `built CSS missing 100dvh in ${file.rel}`);
  }

  const jsFiles = files.filter((file) => file.ext === '.js');
  for (const file of jsFiles) {
    const js = readFileSync(resolve(DIST, file.rel), 'utf8');
    assert(js.length > 1000, `JS bundle ${file.rel} looks unexpectedly small`);
    assert(!js.includes('http://localhost'), `dev-only localhost URL leaked into ${file.rel}`);
  }

  return { files, totalBytes, totalGzip };
}

async function checkServedSite() {
  const port = await getFreePort();
  const viteBin = resolve(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  assert(existsSync(viteBin), 'vite is not installed; run `npm ci`');

  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const stderrRef = { text: '' };
  child.stderr.on('data', (chunk) => {
    stderrRef.text += chunk.toString();
  });
  child.stdout.on('data', () => {});

  const baseUrl = `http://127.0.0.1:${port}/`;
  try {
    await waitForServer(baseUrl, child, stderrRef);

    const indexResponse = await fetch(baseUrl);
    assert(indexResponse.status === 200, `GET / returned ${indexResponse.status}`);
    assert(
      (indexResponse.headers.get('content-type') ?? '').includes('text/html'),
      'GET / did not return text/html',
    );
    const html = await indexResponse.text();
    assert(html.includes('霓虹方块'), 'served HTML missing page title text');
    assert(html.includes('id="board"'), 'served HTML missing board canvas');

    const assetRefs = Array.from(html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g), (match) => match[1]);
    assert(assetRefs.length >= 3, 'served HTML references too few relative assets');
    for (const ref of assetRefs) {
      const url = new URL(ref, baseUrl).toString();
      const response = await fetch(url);
      assert(response.status === 200, `GET ${ref} returned ${response.status}`);
      const body = await response.arrayBuffer();
      assert(body.byteLength > 0, `GET ${ref} returned an empty body`);
    }

    const jsRef = assetRefs.find((ref) => ref.endsWith('.js'));
    assert(Boolean(jsRef), 'no relative JS bundle referenced by served HTML');
    const jsResponse = await fetch(new URL(jsRef, baseUrl));
    assert(jsResponse.status === 200, `GET ${jsRef} returned ${jsResponse.status}`);
    const servedJs = await jsResponse.text();
    assert(servedJs.includes('requestAnimationFrame'), 'served JS bundle is missing the game loop');

    const manifestResponse = await fetch(`${baseUrl}manifest.webmanifest`);
    assert(manifestResponse.status === 200, `GET /manifest.webmanifest returned ${manifestResponse.status}`);
    const manifest = await manifestResponse.json();
    assert(manifest.display === 'standalone', 'served manifest is not standalone');
    assert(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'served manifest missing icons');

    const faviconResponse = await fetch(`${baseUrl}favicon.svg`);
    assert(faviconResponse.status === 200, `GET /favicon.svg returned ${faviconResponse.status}`);

    console.log(`SMOKE served check: GET ${baseUrl} -> 200, ${assetRefs.length} relative assets -> 200`);
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await new Promise((resolveExit) => {
        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          resolveExit();
        }, 3000);
        child.once('exit', () => {
          clearTimeout(timer);
          resolveExit();
        });
      });
    }
  }
}

async function main() {
  const summary = checkDist();
  await checkServedSite();
  console.log(
    `SMOKE PASS: dist ${summary.files.length} files, ${summary.totalBytes} B uncompressed (${summary.totalGzip} B gzip), relative assets and preview server verified.`,
  );
}

main().catch((error) => {
  console.error(`SMOKE FAIL: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
