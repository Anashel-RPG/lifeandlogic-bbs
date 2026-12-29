// follows: proof, simple
// Breaks one rule of the scan at a time, in a copy, and runs the test that must see it: node tools/scan/bites.mjs
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..'), copy = mkdtempSync(join(tmpdir(), 'scan bites ')), safe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let missed = 0;
try {
  for (const part of ['package.json', 'hub-core', 'tools/scan.mjs', 'tools/scan', 'test/docs']) cpSync(join(ROOT, part), join(copy, part), { recursive: true });
  // Node runs nothing in silence when it believes that a test started it.
  const run = (name) => { const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', `--test-name-pattern=^${safe(name)}$`,
    'test/docs/scan.test.mjs'], { cwd: copy, encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined } }).stdout;
    return r.includes(`not ok 1 - ${name}`) ? 'failed' : r.includes(`ok 1 - ${name}`) ? 'passed' : 'did not run'; };
  for (const { file, from, to, why, test } of JSON.parse(readFileSync(join(ROOT, 'tools/scan/bites.json'), 'utf8'))) {
    const at = join(copy, file), before = readFileSync(at, 'utf8'); let ends = `« ${from} » must be there once`;
    if (before.split(from).length === 2) { const clean = run(test); writeFileSync(at, before.replace(from, () => to)); const broken = run(test);
      writeFileSync(at, before); ends = clean !== 'passed' ? `the test ${clean} before the fault` : broken === 'failed' ? '' : `the test ${broken}`; }
    if (ends) missed += 1; console.log(`${ends ? `✗ ${ends}` : '✓ caught'}: ${why}`);
  }
} finally { rmSync(copy, { recursive: true, force: true }); }
process.exitCode = missed ? 1 : 0;
