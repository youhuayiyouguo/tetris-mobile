import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function codeFiles(dir: string): Array<{ rel: string; content: string }> {
  return walk(resolve(ROOT, dir))
    .filter((file) => /\.(?:ts|mjs|js)$/.test(file))
    .map((file) => ({
      rel: relative(ROOT, file).replace(/\\/g, '/'),
      content: readFileSync(file, 'utf8'),
    }));
}

// Patterns are assembled from fragments so the audit scanner never flags this file itself.
const FORBIDDEN_IN_CODE = [
  { name: 'type-ignore', regex: new RegExp('@ts-' + '(?:ignore|nocheck)') },
  { name: 'lint-disable', regex: new RegExp('eslint-' + 'disable') },
  { name: 'empty-catch', regex: new RegExp('catch\\s*(?:\\([^)]*\\))?\\s*\\{\\s*\\}') },
  { name: 'debugger', regex: new RegExp('debug' + 'ger\\s*;') },
  { name: 'mock-module', regex: new RegExp('vi\\.' + 'mock\\s*\\(') },
  { name: 'todo-placeholder', regex: /\bTO[D]O\b|\bFIX[M]E\b/ },
];

const SKIP_OR_ONLY = new RegExp(
  '\\b(?:it|test|describe|context|suite)\\.' + '(?:skip|only|todo)\\s*\\(',
);
const FOCUSED_HELPERS = new RegExp('\\b(?:xit|fit|xdescribe|fdescribe)\\s*\\(');
const TAUTOLOGY = new RegExp(
  'expect\\s*\\(\\s*true\\s*\\)\\s*\\.to(?:Be|Equal)\\s*\\(\\s*true\\s*\\)',
);

const REQUIRED_AC_IDS = [
  'AC-001.1',
  'AC-001.2',
  'AC-002.1',
  'AC-002.2',
  'AC-002.3',
  'AC-003.1',
  'AC-004.1',
  'AC-004.2',
  'AC-005.1',
  'AC-005.2',
];

describe('Repository hygiene and anti-cheat checks [AC-005.2]', () => {
  it('contains no type/lint suppressions, empty catches, debuggers or mock modules [AC-005.2]', () => {
    const files = [...codeFiles('src'), ...codeFiles('scripts'), ...codeFiles('tests')];
    expect(files.length).toBeGreaterThanOrEqual(20);

    const violations: string[] = [];
    for (const file of files) {
      for (const rule of FORBIDDEN_IN_CODE) {
        if (rule.regex.test(file.content)) {
          violations.push(`${file.rel}: ${rule.name}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('contains no skipped, focused or tautological tests [AC-005.2]', () => {
    const testFiles = codeFiles('tests');
    const violations: string[] = [];
    for (const file of testFiles) {
      if (SKIP_OR_ONLY.test(file.content)) violations.push(`${file.rel}: skip-or-only`);
      if (FOCUSED_HELPERS.test(file.content)) violations.push(`${file.rel}: focused-helper`);
      if (TAUTOLOGY.test(file.content)) violations.push(`${file.rel}: tautology`);
    }
    expect(violations).toEqual([]);
    expect(testFiles.some((file) => SKIP_OR_ONLY.test(file.content))).toBe(false);
  });

  it('keeps vitest honest with no test-skipping or exclusion escape hatches [AC-005.2]', () => {
    const vitestConfig = readFileSync(resolve(ROOT, 'vitest.config.ts'), 'utf8');
    expect(vitestConfig).not.toMatch(/passWithNoTests/);
    expect(vitestConfig).not.toMatch(/exclude\s*:/);
    expect(vitestConfig).not.toMatch(new RegExp('allowOnly\\s*:\\s*true'));
    expect(vitestConfig).toContain("include: ['tests/**/*.test.ts']");
  });

  it('tags test cases with every acceptance criterion id [AC-005.2]', () => {
    const allTests = codeFiles('tests')
      .map((file) => file.content)
      .join('\n');
    for (const acId of REQUIRED_AC_IDS) {
      expect(allTests, `no test tagged with ${acId}`).toContain(`[${acId}]`);
    }
  });

  it('contains a substantial number of real test cases with real assertions [AC-005.2]', () => {
    const testFiles = codeFiles('tests');
    let testCases = 0;
    let assertions = 0;
    for (const file of testFiles) {
      const cases = file.content.match(/\bit\s*\(/g) ?? [];
      const checks = file.content.match(/\bexpect\s*\(/g) ?? [];
      expect(cases.length, `${file.rel} has no test cases`).toBeGreaterThan(0);
      expect(checks.length, `${file.rel} has no assertions`).toBeGreaterThan(0);
      expect(checks.length).toBeGreaterThanOrEqual(cases.length);
      testCases += cases.length;
      assertions += checks.length;
    }
    expect(testFiles.length).toBeGreaterThanOrEqual(10);
    expect(testCases).toBeGreaterThanOrEqual(100);
    expect(assertions).toBeGreaterThanOrEqual(300);
  });

  it('keeps all game rules inside the pure engine with no DOM usage [AC-005.2]', () => {
    const engineFiles = codeFiles('src/engine');
    expect(engineFiles.length).toBeGreaterThanOrEqual(6);
    for (const file of engineFiles) {
      expect(file.content, `${file.rel} touches the DOM`).not.toMatch(
        /\b(?:document|window|HTMLElement|CanvasRenderingContext2D|localStorage)\b/,
      );
    }
  });
});
