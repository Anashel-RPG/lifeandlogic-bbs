// follows: proof
// 64 · Each row of version 1 has its screen and its test. The table is docs/features.md: | number | what a person does | screen | test |
// This script sees that the test exists and that a command runs it. A reader compares its words with the row.
// Red when: a row names a test that is not in its file, that is skipped or that no command runs (a walk of a page, for example), or a number of the list below has no row.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './kit.mjs';
export const line = 64, place = 'code', needs = [], letters = {}, after = [], minutes = 0.1;
/** The numbers of the 130 rows. Their words are in the table. */
const ROWS = `
002 004 006 009 010 011 014 017 018 022 023 024 026 027 030 032 033 034 035 036 037 038 039 041 042 043 044 045 046 047 048 049 050 051 052 053 054 055 062 063
064 067 068 069 070 071 072 077 088 092 093 094 095 099 101 102 103 105 106 108 109 111 114 119 122 123 124 125 126 127 128 129 132 133 134 135 137 138 139 140
142 151 152 165 168 172 176 184 185 186 191 192 193 194 196 197 198 199 201 202 207 215 216 217 218 221 223 224 225 228 229 230 231 233 234 235 252 255 256 261
262 265 266 270 278 279 280 281 283 285
`.trim().split(/\s+/);
export async function run(t) {
  t.same([ROWS.length, new Set(ROWS).size], [130, 130], 'the list has its 130 numbers'); const file = join(ROOT, 'docs/features.md');
  t.must(existsSync(file), 'the table docs/features.md exists');
  const rows = new Map(readFileSync(file, 'utf8').split('\n').map((l) => l.split('|').map((c) => c.trim())).filter((c) => /^F?\d{3}$/.test(c[1] ?? ''))
    .map(([, n, what, screen, test]) =>
    [n.replace('F', ''), { what, screen, test }]));
  t.same(ROWS.filter((n) => !rows.has(n)), [], 'missing: 0');
  // `npm test` runs what vitest.config.mts includes, and the files that it names itself. tools/accept.mjs runs the script of each line.
  const own = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts.test, taken = /include: \[([^\]]*)\]/.exec(readFileSync(join(ROOT, 'vitest.config.mts'), 'utf8'))?.[1];
  t.same([/\bvitest run(?= &&|$)/.test(own), taken], [true, "'test/**/*.test.ts'"], '« npm test » runs every file of test that ends in .test.ts');
  const runs = (path) => /^test\/.+\.test\.ts$/.test(path) || /^tools\/accept\/\d\d\.mjs$/.test(path) || own.split(/\s+/).includes(path);
  const bad = [], read = new Map(),
    source = (path) => { if (!read.has(path)) read.set(path, existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), 'utf8') : null); return read.get(path); };
  for (const n of ROWS) {
    const { what, screen, test } = rows.get(n), [path, title] = (test ?? '').replaceAll('`', '').split(' › ').map((s) => s?.trim()), text = path && source(path);
    if (!what || what.length < 5 || !screen) bad.push(`${n}: no words or no screen`); else if (!text) bad.push(`${n}: the file of its test is missing`);
    else if (!runs(path)) bad.push(`${n}: no command runs ${path}`);
      else if (title && !text.includes(title) || !title && !path.startsWith('tools/accept/')) bad.push(`${n}: « ${title ?? 'no title'} » is not in ${path}`);
        else if (title && new RegExp(`\\b(skip|todo)\\b[^\\n]*${title.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text)) bad.push(`${n}: its test is skipped`);
  }
  t.same(bad.slice(0, 8), [], 'each row has its words, its screen, and a test that exists and that a command runs');
  return `130 rows, 130 screens, ${new Set([...rows.values()].map((r) => r.test)).size} different tests`;
}
