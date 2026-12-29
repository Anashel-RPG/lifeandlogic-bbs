import { availableParallelism } from 'node:os';
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import type { Reporter } from 'vitest/reporters';
import own from './test/bench.mjs';

/** The one check shows the end of the output alone, what is wrong after what is said, so the last lines there name each test that failed. */
const last: Reporter = {
  onTestRunEnd(files) {
    const bad = files.flatMap((file) => [
      ...file.errors().map((e) => `  ${file.relativeModuleId} · ${e.message.split('\n')[0]}`),
      ...[...file.children.allTests('failed')].map((test) => `  ${file.relativeModuleId} · ${test.fullName} · ${test.result().errors?.[0]?.message.split('\n')[0]}`),
    ]);
    if (bad.length) process.stderr.write(`\nfailed: ${bad.length}\n${bad.slice(0, 30).join('\n')}\n`);
  },
};
// A small computer that does ten things at once is slow, and slow is not wrong: a test has half a minute.
// Each file runs a whole server of its own, so a third of the cores work at once, and an object has more than its five seconds: `PATIENCE` in test/bench.mjs.
export default defineConfig({
  plugins: [cloudflareTest(own)],
  test: { include: ['test/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 30_000, maxWorkers: Math.max(2, Math.floor(availableParallelism() / 3)),
    // What the board writes in its log shows only for a test that fails.
    reporters: ['default', last], silent: 'passed-only' },
});
