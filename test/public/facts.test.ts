// follows: proof, need
// Each sentence that says something about data, tied to the line of code that makes it true. docs/facts.json has the line.
// When this test fails, the code changed under a sentence that people read: change both, or put the code back.
import { describe, expect, it } from 'vitest';
import table from '../../docs/facts.json';
import { FACTS } from '../../workers/bbs/src/words/facts';
import { env } from '../kit';

declare global { interface ImportMeta { readonly url: string; glob(paths: readonly string[], how: { query: string; import: string; eager: true }): Record<string, string> } }
const FILES = import.meta.glob(
  ['../../workers/*/src/**/*.{ts,txt}', '../../workers/bbs/app/**/*.ts', '../../workers/*/wrangler.jsonc', '../../hub-core/**/*.ts', '!../../hub-core/check/**'],
  { query: '?raw', import: 'default', eager: true },
);
const textOf = (file: string): string => (FILES[`../../${file}`] ?? '').replaceAll('\r\n', '\n');
const LINES = table as Readonly<Record<string, { readonly file: string; readonly holds: string }>>;
/** The files of our own Workers, with their path. */
const ours = (form: RegExp): [string, string][] => Object.entries(FILES).filter(([path]) => form.test(path));
const holding = (files: [string, string][], what: RegExp): string[] => files.filter(([, text]) => what.test(text)).map(([path]) => path);

describe('the sentences on data', () => {
  it('each one has its line of code, and the line is there', () => {
    expect(FACTS.length).toBeGreaterThan(100);
    expect(Object.keys(LINES).sort()).toEqual([...new Set(FACTS.map((f) => f.id))].sort());
    expect(Object.entries(LINES).filter(([, { file, holds }]) => holds.length < 15 || !textOf(file).includes(holds)).map(([id, { file }]) => `${id}: ${file}`)).toEqual([]);
  });
  it('the figures of the papers are those of the settings', () => {
    const { file, space, fold } = env.LIMITS;
    expect([file, space, fold]).toEqual([25 * 1024 * 1024, 100 * 1024 * 1024, 3]);
  });
  // What a page says that we never do has no line of its own. The whole code is read for it.
  it('no table has a country, a network address, a password or a date of birth', () => {
    const tables = ours(/\/src\/.*\.ts$/).flatMap(([path, text]) => [...text.matchAll(/CREATE TABLE \w+ \([^`']*/g)].map(([sql]) => [path, sql] as [string, string]));
    expect(tables.length).toBeGreaterThan(20);
    expect(holding(tables, /\b(country|ip|network|address|email|password|birth\w*)\b/i)).toEqual([]);
  });
  it('the only outside service that the code calls is the one that sends the letters', () => {
    expect(holding(ours(/workers\/[^/]+\/src\/.*\.ts$/), /\bcallVendor\(/)).toEqual(['../../workers/seal/src/vendor/mail.ts']);
    expect(holding(ours(/workers\/(bbs|seal)\/src\/.*\.ts$/), /\bfetch\(\s*[`'"]https?:/)).toEqual([]);
  });
  it('no store is bound to a country, as the privacy page says', () => {
    expect(holding(ours(/workers\/(bbs|seal)\/(src\/.*\.ts|wrangler\.jsonc)$/), /\bjurisdiction\b|locationHint/)).toEqual([]);
  });
  it('no door of the operator reads the mailbox of a member', () => {
    expect(textOf('workers/bbs/src/ops/doors.ts')).toContain('letterFor(');
    expect(holding(ours(/\/bbs\/src\/ops\/.*\.ts$/), /\.(openLetter|mail|folders|history|draft|drafts|search)\(num|personAt\([^)]*\)\.(openLetter|mail|folders|history|drafts?|search)\(/)).toEqual([]);
  });
});
