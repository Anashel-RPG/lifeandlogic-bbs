// follows: proof, view, ceiling
// The Index of the words with 500,000 posts of 1,000 open conferences. The first conference holds one post in ten, and half of them hold about a hundred each.
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { wordsAt } from '../../workers/bbs/src/ask';
import type { Index } from '../../workers/bbs/src/index';
import type { Words } from '../../workers/bbs/src/inside';
import type { Spot } from '../../workers/bbs/src/search/words';
import { DAY, env } from '../kit';
import { dice, fill, jobOf, measured, nightly, rows, say, small, wordAt, wordy } from './kit';

const ALL = 'words-1', POSTS = 500_000, LATE = 10_000, CONFERENCES = 1_000, YEARS = 5 * 365 * DAY, PAGE = 20, start = Date.now() - YEARS, BUSY = 'p_busyauthor000000', RARE = 'quillwort';
const roll = dice(23), idOf = (i: number): string => `c-load${String(i).padStart(5, '0')}`, wordOf = (i: number): string => `cload${String(i).padStart(5, '0')}`;
const who = (i: number): string => `p_${String(i % 20_000).padStart(16, '0')}`;
/** About 60 words, taken as people take them among 20,000. They have no accent and no capital, so the index takes them as they are. */
const text = (words: number): string => Array.from({ length: words }, () => wordy(roll, 20_000)).join(' ');
const post = (conference: string, n: number): Words => ({ conference, n, from: 'p_plainmember00000', subject: 'Fog signals', body: text(60), at: Date.now() });

describe('the Index', () => {
  it('with 500,000 posts', async () => {
    const index = wordsAt(env) as unknown as DurableObjectStub<Index>, last = Array.from({ length: CONFERENCES }, () => 0);
    // The settings of the words take a whole number, and a number that comes from here is not one for them.
    const set = (values: Readonly<Record<string, number>>): Promise<void> => runInDurableObject(index, (_: Index, { storage }: DurableObjectState) => {
      for (const [name, value] of Object.entries(values)) storage.sql.exec('INSERT INTO words (words, rank) VALUES (?, CAST(? AS INTEGER))', name, value);
    });
    const put = (sql: SqlStorage, from: number, to: number): void => {
      const places: (string | number)[][] = [], words: (string | number)[][] = [];
      for (let i = from; i < to; i++) {
        const c = Math.floor((CONFERENCES + 1) ** (roll(1_000_000) / 1_000_000)) - 1, id = (start + Math.floor((i / POSTS) * YEARS)) * 1_000, body = text(20 + roll(80));
        places.push([id, idOf(c), ++last[c]!, i % 250 === 0 ? BUSY : who(i)]);
        words.push([id, wordOf(c), text(4), i % 100_000 === 77 ? `${body} ${RARE}` : body, i % 33 === 0 ? `chart ${text(2)}` : '']);
      }
      rows(sql, 'INTO places (id, conference, n, who)', places);
      rows(sql, 'INTO words (rowid, place, subject, body, files)', words);
    };
    // The pages of the words are joined once, after most of the posts, in small steps as the cleaning of the week does. The last posts then come as they do in a real week.
    await set({ automerge: 0, crisismerge: 1_999 });
    await fill(index, POSTS - LATE, 1_000, put);
    for (let first = true, more = true; more; first = false) more = await runInDurableObject(index, (_: Index, { storage: { sql } }: DurableObjectState) => {
      const changes = (): number => sql.exec<{ n: number }>('SELECT total_changes() AS n').one().n, before = changes();
      sql.exec("INSERT INTO words (words, rank) VALUES ('merge', CAST(? AS INTEGER))", first ? -500 : 500);
      return changes() - before > 1;
    });
    await set({ automerge: 4, crisismerge: 16 });
    await fill(index, LATE, 200, (sql, from, to) => { put(sql, POSTS - LATE + from, POSTS - LATE + to); });
    // Every post of each conference is here, so nothing is asked of the conferences again.
    await fill(index, CONFERENCES, CONFERENCES, (sql) => { rows(sql, 'INTO sources (conference, after)', Array.from({ length: CONFERENCES }, (_, i) => [idOf(i), null])); });

    const figures = await measured('Index', index, async ({ ask, state }) => {
      const { sql } = state.storage, all = Array.from({ length: CONFERENCES }, (_, i) => idOf(i));
      const held = (word: string): number => sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM words WHERE words MATCH ?', `"${word}"*`).one().n;
      // The words by how often people use them: in almost every post, in one of three, in one of twenty, in one of two hundred.
      const often = wordAt(0), usual = wordAt(12), some = wordAt(120), few = wordAt(1_500);
      say('fact', { store: 'Index', what: 'posts that hold each word', often: held(often), usual: held(usual), some: held(some), few: held(few), rare: held(RARE) });
      say('fact', { store: 'Index', what: 'posts of the largest and of the smallest conference', largest: last[0], smallest: last.at(-1) });
      const find = (name: string, q: string, where: readonly string[], before: number | null = null) =>
        ask(name, (o) => o.find(ALL, q, where, PAGE, 'both', before)) as Promise<readonly Spot[]>;
      for (const [how, where] of [['in 1,000 conferences', all], ['in 50', all.slice(0, 50)], ['in the largest', all.slice(0, 1)], ['in the smallest', all.slice(-1)]] as const) {
        await find(`a rare word, ${how}`, RARE, where);
        await find(`a word of one post in 200, ${how}`, few, where);
        await find(`a word of one post in 20, ${how}`, some, where);
        await find(`a word of one post in 3, ${how}`, usual, where);
        await find(`a word of almost every post, ${how}`, often, where);
        await find(`two words, a common one and a rare one, ${how}`, `${often} ${RARE}`, where);
        await find(`two common words, ${how}`, `${usual} ${some}`, where);
      }
      const page = await find('the first page of a common word', usual, all);
      expect(page.length).toBe(PAGE);
      await find('its next page', usual, all, page.at(-1)!.id);
      await find('two letters', 'ba', all);
      await find('three letters', 'bab', all);
      await find('a word that nobody wrote', 'zzzzzz', all);
      await ask('a new post', (o) => o.learn(ALL, post(idOf(3), 1_000_001)));
      await ask('the same post again', (o) => o.learn(ALL, post(idOf(3), 1_000_001)));
      await ask('a post is removed', (o) => o.unlearn(ALL, idOf(3), 1_000_001));
      await ask('an author of 2,000 posts leaves: one page', (o) => o.forget(ALL, BUSY));
      await ask('a conference ends', (o) => o.unlearn(ALL, idOf(0), null));
      await ask('a page of what it held leaves', (o) => jobOf(o, 'build')());
      await ask('the words removed leave the pages: one turn', (o) => jobOf(o, 'clean')());
      await ask('the count of the night', (o) => jobOf(o, 'ceiling')());
    });
    await measured('Index', index, (bench) => nightly(bench, env.COPIES));
    // The rows that the words' own tables read are not all counted, so the limit is wide.
    for (const f of figures.filter((one) => one.ask.startsWith('a rare word') || one.ask.startsWith('a word of one'))) small(f, 5_000);
  });
});
