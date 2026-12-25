import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(ROOT, 'dist');
const REMOTE = process.argv[2] ?? 'origin';
const BRANCH = 'gh-pages';

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' });
}

if (!existsSync(join(DIST, 'index.html'))) {
  throw new Error('dist/index.html is missing; run `npm run build` first');
}

const remoteUrl = git(ROOT, ['remote', 'get-url', REMOTE]).trim();
if (remoteUrl === '') {
  throw new Error(`remote "${REMOTE}" has no URL configured`);
}

const staging = mkdtempSync(join(tmpdir(), 'tetris-gh-pages-'));
try {
  cpSync(DIST, staging, { recursive: true });
  // Disable Jekyll processing so files/folders starting with "_" are served as-is.
  writeFileSync(join(staging, '.nojekyll'), '');
  git(staging, ['init', '-q']);
  git(staging, ['checkout', '-q', '-b', BRANCH]);
  git(staging, ['add', '-A']);
  git(staging, [
    '-c',
    'user.name=Tetris Deploy',
    '-c',
    'user.email=deploy@users.noreply.github.com',
    'commit',
    '-q',
    '-m',
    'chore(deploy): publish built site to gh-pages [REQ-005][AC-005.1]',
  ]);
  git(staging, ['remote', 'add', REMOTE, remoteUrl]);
  git(staging, ['push', '-q', '--force', REMOTE, `${BRANCH}:${BRANCH}`]);
  console.log(`Published dist/ to ${REMOTE}/${BRANCH}`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
