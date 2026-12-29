// follows: proof, view, ceiling
// The Directory with 100,000 members who are all listed. The names are invented, and they repeat as names do: one first name in thirty is the same one.
import { describe, expect, it } from 'vitest';
import { folded, keyOf, plainOf, wordsOf } from '../../workers/bbs/src/people/names';
import { DAY, env } from '../kit';
import { dice, fill, jobOf, measured, nightly, rows, small, wordAt } from './kit';

const ALL = 'load-directory', PEOPLE = 100_000, HERE = 15_000, numOf = (i: number): string => `p_${String(i).padStart(16, '0')}`;
const cap = (word: string): string => word[0]!.toUpperCase() + word.slice(1), roll = dice(7);
/** 400 first names and 12,000 family names. The first ones of each list are the common ones. « Élodie » is the most common, once in thirty. */
const firstOf = (): string => { const n = roll(30); return n === 0 ? 'Élodie' : n < 6 ? cap(wordAt(200 + roll(5))) : cap(wordAt(200 + roll(400))); };
const lastOf = (): string => { const n = roll(50); return n === 0 ? 'Tremblay' : n < 6 ? cap(wordAt(3000 + roll(10))) : cap(wordAt(3000 + roll(12_000))); };
const line = (name: string) => ({ name, location: 'Harbour Point', chat: true, online: true });

describe('the Directory', () => {
  it('with 100,000 names', async () => {
    const d = env.DIRECTORIES.getByName(ALL), now = Date.now();
    const taken = new Set<string>();
    await fill(d, PEOPLE, 5000, (sql, from, to) => {
      const names: (string | number | null)[][] = [], people: (string | number)[][] = [], words: string[][] = [];
      for (let i = from; i < to; i++) {
        // Two members never have the same name: the second one adds a figure to theirs.
        const first = `${firstOf()} ${lastOf()}`, own = taken.has(keyOf(first)) ? `${first} ${i}` : first, num = numOf(i), key = keyOf(own), sort = folded(own);
        taken.add(key);
        names.push([key, num, own, null, plainOf(own)]);
        if (i % 20 === 0) names.push([`was${i}`, num, `Was ${i}`, now + (i % 30) * DAY, `was${i}`]);
        people.push([num, sort, own, 'Harbour Point', 1, i % Math.floor(PEOPLE / HERE) === 0 ? 1 : 0]);
        for (const word of wordsOf(own)) words.push([word, sort, num]);
      }
      rows(sql, 'INTO names (key, num, name, until, sort)', names);
      rows(sql, 'INTO people (num, sort, name, location, chat, online)', people);
      rows(sql, 'OR IGNORE INTO words', words);
    });
    const figures = await measured('Directory', d, async ({ ask, object, state }) => {
      const far = state.storage.sql.exec<{ sort: string; num: string }>('SELECT sort, num FROM people ORDER BY sort, num LIMIT 1 OFFSET 90000').one();
      const common = 'tremblay', [some] = state.storage.sql.exec<{ name: string }>("SELECT name FROM people WHERE name LIKE 'Élodie Tremblay%' LIMIT 1").toArray();
      const page = (answer: unknown) => answer as { rows: { name: string }[]; next: string | null };
      await ask('the first page of everybody', (o) => o.find(ALL, '', null));
      await ask('a page after the 90,000th', (o) => o.find(ALL, '', `${far.sort}|${far.num}`));
      const accent = page(await ask('« Élodie », with its accent: 3,000 people', (o) => o.find(ALL, 'Élodie', null)));
      expect(accent.rows.length).toBe(50);
      expect(page(await ask('« elodie », without it', (o) => o.find(ALL, 'elodie', null))).rows).toEqual(accent.rows);
      let next: string | null = null;
      for (let i = 0; i < 20; i++) next = page(await object.find(ALL, 'elodie', next)).next;
      await ask('« elodie », page 21', (o) => o.find(ALL, 'elodie', next));
      await ask('« tremblay », a family name of 2,000 people', (o) => o.find(ALL, common, null));
      await ask('« elodie tremblay », two parts', (o) => o.find(ALL, 'elodie tremblay', null));
      await ask('« e t », two letters', (o) => o.find(ALL, 'e t', null));
      await ask('« m », one letter', (o) => o.find(ALL, 'm', null));
      await ask('« ma », two letters', (o) => o.find(ALL, 'ma', null));
      await ask('« zzzz », nobody', (o) => o.find(ALL, 'zzzz', null));
      await ask('who is online', (o) => o.onlineNow(ALL, null));
      await ask('the list of the operators', (o) => o.roll(ALL, '', null));
      await ask('a new name is claimed', (o) => o.claim(ALL, numOf(PEOPLE), 'Wanda Harbour'));
      await ask('and listed', (o) => o.list(ALL, numOf(PEOPLE), line('Wanda Harbour')));
      await ask('a name that is taken', (o) => o.claim(ALL, numOf(PEOPLE + 1), some?.name ?? 'Wanda Harbour'));
      await ask('a change of name', (o) => o.claim(ALL, numOf(PEOPLE), 'Wanda Pier'));
      await ask('and its line', (o) => o.list(ALL, numOf(PEOPLE), line('Wanda Pier')));
      await ask('somebody comes online', (o) => o.online(ALL, numOf(1), true));
      await ask('a departure', (o) => o.forget(ALL, numOf(PEOPLE)));
      await ask('the names that are free again', (o) => jobOf(o, 'names')());
      await ask('the count of the night', (o) => jobOf(o, 'ceiling')());
    });
    await measured('Directory', d, async (bench) => { await nightly(bench, env.COPIES); await nightly(bench, env.COPIES, 100); });
    const by = (name: string) => figures.find((f) => f.ask === name);
    for (const name of ['the first page of everybody', 'a page after the 90,000th', '« zzzz », nobody', 'who is online', 'a new name is claimed', 'a departure']) small(by(name), 300);
  });
});
