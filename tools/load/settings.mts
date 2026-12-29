// follows: proof, place
// The settings of the measures with big stores. They take minutes, so the ordinary tests do not run them: node tools/load/run.mjs does.
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import own from '../../test/bench.mjs';

const HALF_HOUR = 1_800_000;
export default defineConfig({
  plugins: [cloudflareTest(own)],
  // The figures are what the tests print, and the reporter that vitest chooses for a program hides them.
  test: { include: ['test/load/**/*.load.ts'], testTimeout: HALF_HOUR, hookTimeout: HALF_HOUR, fileParallelism: false, reporters: ['default'] },
});
