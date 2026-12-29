// follows: proof, view, ceiling
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import type { Directory } from '../../workers/bbs/src/people/directory';
import { newPerson } from '../../hub-core/vault/person';
import { DAY, env, ring } from '../kit';

const ALL = 'directory';
/** One Directory for each test. Its name for the caller is always the same: the first part of its name. */
const fresh = () => env.DIRECTORIES.getByName(`directory:${crypto.randomUUID()}`);
const names = (page: unknown): string[] => (page as { rows: { name: string }[] }).rows.map((r) => r.name);
const line = (name: string, more: object = {}) => ({ name, location: 'Lévis', chat: true, online: null as boolean | null, ...more });

describe('the names', { timeout: 60_000 }, () => {
  it('belong to one member each, whatever the capitals and the accents, and the same call twice is one', async () => {
    const d = fresh(), a = newPerson(), b = newPerson();
    expect(await d.claim(ALL, a, 'Zoé Perreault')).toBe(true);
    expect(await d.claim(ALL, a, 'Zoé Perreault')).toBe(true);
    for (const name of ['Zoé Perreault', 'ZOE PERREAULT', 'zoe-perreault']) expect(await d.claim(ALL, b, name)).toEqual({ refused: 'CHANGED', why: 'taken' });
    expect(await d.claim(ALL, a, 'ZOE Perreault')).toBe(true);
    expect(await d.claim(ALL, b, 'Operator')).toEqual({ refused: 'CHANGED', why: 'kept' });
    expect(await d.claim(ALL, b, ' ')).toEqual({ refused: 'BAD_REQUEST', why: 'empty' });
  });
  it('that a member left stay theirs for thirty days, then they are free', async () => {
    const d = fresh(), a = newPerson(), b = newPerson();
    await d.claim(ALL, a, 'Ann Bell'); await d.claim(ALL, a, 'Ann Roy');
    expect(await d.claim(ALL, b, 'Ann Bell')).toEqual({ refused: 'CHANGED', why: 'taken' });
    expect(await d.claim(ALL, a, 'Ann Bell')).toBe(true); // hers to take back
    expect(await d.claim(ALL, a, 'Ann Roy')).toBe(true);
    const until = await runInDurableObject(d, (_, { storage }) => storage.sql.exec<{ until: number }>('SELECT until FROM names WHERE until IS NOT NULL').one().until);
    expect(Math.round((until - Date.now()) / DAY)).toBe(30);
    await runInDurableObject(d, (_, { storage }) => { storage.sql.exec('UPDATE names SET until = 1 WHERE until IS NOT NULL'); });
    expect(await d.claim(ALL, b, 'Ann Bell')).toBe(true);
    expect(await d.claim(ALL, a, 'Ann Bell')).toEqual({ refused: 'CHANGED', why: 'taken' });
  });
  it('are taken off by the clock, and nobody holds more than ten older ones', async () => {
    const d = fresh(), a = newPerson(), b = newPerson();
    for (let i = 0; i < 13; i++) await d.claim(ALL, a, `Ann Bell ${String.fromCharCode(97 + i).repeat(3)}`);
    const count = () => runInDurableObject(d, (_, { storage }) => storage.sql.exec<{ n: number }>('SELECT count(*) AS n FROM names').one().n);
    expect(await count()).toBe(11);
    expect(await d.claim(ALL, b, 'Ann Bell mmm')).toEqual({ refused: 'CHANGED', why: 'taken' });
    await runInDurableObject(d, async (object, { storage }) => {
      storage.sql.exec('UPDATE names SET until = 1 WHERE until IS NOT NULL');
      (object as unknown as { wakeFor(job: string): void }).wakeFor('names');
    });
    await ring(d);
    expect(await count()).toBe(1);
  });
  it('that look the same are one, in both orders, and in Greek with other capitals too', async () => {
    const d = fresh(), [a, b] = [newPerson(), newPerson()], taken = { refused: 'CHANGED', why: 'taken' };
    await d.claim(ALL, a, 'Alex Grant');
    for (const name of ['AIex Grant', '\u0251lex Grant']) expect(await d.claim(ALL, b, name)).toEqual(taken);
    expect(await d.claim(ALL, b, '\u039D\u0399\u039A\u039F')).toBe(true); // four Greek capitals
    for (const name of ['Niko', '\u03BD\u03B9\u03BA\u03BF']) expect(await d.claim(ALL, a, name), name).toEqual(taken);
    expect(await d.claim(ALL, a, 'Night Desk Operator')).toEqual({ refused: 'CHANGED', why: 'kept' });
    expect(await d.claim(ALL, a, 'Night Desk Operator', true)).toBe(true);
  });
  it('answer only to the name of the board\'s own Directory', async () => {
    const d = fresh();
    expect(await d.claim('other', newPerson(), 'Ann Bell')).toEqual({ refused: 'NOT_FOUND' });
    expect(await d.find('other', '', null)).toEqual({ refused: 'NOT_FOUND' });
  });
});

describe('the lines', { timeout: 60_000 }, () => {
  it('are found by parts of the words, in any order and without accents, and the list grows shorter at each letter', async () => {
    const d = fresh(), all = ['Marie Pépin', 'Marc Pelletier', 'Pénélope Martin', 'Paul Roy', "Zoé O'Brien"];
    for (const name of all) await d.list(ALL, newPerson(), line(name));
    expect(names(await d.find(ALL, 'ma pé', null))).toEqual(['Marc Pelletier', 'Marie Pépin', 'Pénélope Martin']);
    expect(names(await d.find(ALL, 'PE MA', null))).toEqual(names(await d.find(ALL, 'ma pé', null)));
    expect(names(await d.find(ALL, 'mar pep', null))).toEqual(['Marie Pépin']);
    expect(names(await d.find(ALL, 'obrien', null))).toEqual(["Zoé O'Brien"]);
    expect(names(await d.find(ALL, 'p', null))).toEqual(['Paul Roy', 'Pénélope Martin', 'Marc Pelletier', 'Marie Pépin']); // those that begin with it first
    const pages: string[] = [];
    for (let next: string | null = null, i = 0; i < 9 && (i === 0 || next); i++) { const one = await d.find(ALL, 'p', next, 1) as unknown as { rows: { name: string }[]; next: string | null };
      pages.push(...names(one)); next = one.next; }
    expect(pages).toEqual(['Paul Roy', 'Pénélope Martin', 'Marc Pelletier', 'Marie Pépin']);
    expect(names(await d.find(ALL, 'arie', null))).toEqual([]);
    expect(names(await d.find(ALL, '%', null))).toEqual([]);
    expect(names(await d.find(ALL, '', null))).toHaveLength(5);
  });
  it('are those of the members who said yes, and a new name takes the place of the old one', async () => {
    const d = fresh(), a = newPerson();
    await d.list(ALL, a, line('Ann Bell')); await d.list(ALL, a, line('Ann Bell')); await d.list(ALL, a, line('Rose Gagné'));
    expect(names(await d.find(ALL, 'bell', null))).toEqual([]);
    expect(names(await d.find(ALL, 'gagne', null))).toEqual(['Rose Gagné']);
    await d.list(ALL, a, null); await d.list(ALL, a, null);
    expect(names(await d.find(ALL, '', null))).toEqual([]);
    expect(names(await d.find(ALL, 'gagne', null))).toEqual([]);
  });
  it('say who is here only for those who chose to show it', async () => {
    const d = fresh(), a = newPerson(), b = newPerson(), c = newPerson();
    await d.list(ALL, a, line('Ann Bell', { online: true, chat: false })); await d.list(ALL, b, line('Bob Roy'));
    await d.online(ALL, b, true); await d.online(ALL, c, true);
    expect(await d.onlineNow(ALL, null)).toEqual({ rows: [{ id: a, name: 'Ann Bell', location: 'Lévis', chat: false, online: true }], next: null });
    await d.online(ALL, a, false);
    expect(names(await d.onlineNow(ALL, null))).toEqual([]);
    expect((await d.find(ALL, '', null) as unknown as { rows: { online: unknown }[] }).rows.map((r) => r.online)).toEqual([false, null]);
  });
  it('leave with the account, with every name, and nothing late writes them again', async () => {
    const d = fresh(), a = newPerson(), b = newPerson();
    await d.claim(ALL, a, 'Ann Bell'); await d.claim(ALL, a, 'Ann Roy'); await d.list(ALL, a, line('Ann Roy'));
    expect(await d.forget(ALL, a)).toEqual({ gone: 5, more: false }); // one line, two words, two names
    expect(await d.forget(ALL, a)).toEqual({ gone: 0, more: false });
    expect(await d.list(ALL, a, line('Ann Roy'))).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await d.claim(ALL, a, 'Ann Roy')).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await d.claim(ALL, b, 'Ann Bell')).toBe(true);
    const left = await runInDurableObject(d, (_, { storage }) => [...storage.sql.exec('SELECT num FROM names UNION SELECT num FROM people UNION SELECT num FROM words')].map((r) => r.num));
    expect(left).toEqual([b]);
  });
  it('after a copy came back, erase again who left since, and show nobody online', async () => {
    const d = fresh(), a = newPerson(), b = newPerson();
    for (const [num, name] of [[a, 'Ann Bell'], [b, 'Bob Roy']] as const) { await d.claim(ALL, num, name); await d.list(ALL, num, line(name, { online: true })); }
    await runInDurableObject(d, (object) => { (object as unknown as { opening(after: object): void }).opening({ sent: [], erased: [a], highest: null }); });
    expect(names(await d.find(ALL, '', null))).toEqual(['Bob Roy']);
    expect(names(await d.onlineNow(ALL, null))).toEqual([]);
  });
  it('give the operators every member by the beginning of a name, listed or not', async () => {
    const d = fresh(), a = newPerson(), b = newPerson(), c = newPerson();
    await d.claim(ALL, a, 'Ann Bell'); await d.claim(ALL, b, 'Anna Roy'); await d.claim(ALL, c, 'Bob Roy'); await d.claim(ALL, c, 'Carl Roy');
    await d.list(ALL, a, line('Ann Bell', { online: true }));
    const first = await d.roll(ALL, 'ÁNN', null, 1) as Exclude<Awaited<ReturnType<Directory['roll']>>, { refused: string }>;
    expect(first).toMatchObject({ rows: [{ id: b, name: 'Anna Roy' }], members: 3, online: 1 });
    expect(await d.roll(ALL, 'ann', first.next, 1)).toMatchObject({ rows: [{ id: a, name: 'Ann Bell' }], next: null });
    expect(names(await d.roll(ALL, '', null))).toEqual(['Anna Roy', 'Ann Bell', 'Carl Roy']);
    // The key reads l as i. The list keeps the order of the alphabet, and is found by the letters as they are.
    await d.claim(ALL, newPerson(), 'Lea Roy'); await d.claim(ALL, newPerson(), 'Jo Roy'); await d.claim(ALL, newPerson(), 'Ian Roy');
    expect(names(await d.roll(ALL, '', null))).toEqual(['Anna Roy', 'Ann Bell', 'Carl Roy', 'Ian Roy', 'Jo Roy', 'Lea Roy']);
    expect(names(await d.roll(ALL, 'l', null))).toEqual(['Lea Roy']);
  });
});

describe('a hundred thousand members', { timeout: 300_000 }, () => {
  it('are searched by reading the few lines that match, page after page', async () => {
    const d = fresh(), many = 100_000, piece = 10_000, began = performance.now();
    // Invented names, so that « ma » is common, « malin » less, and the two words together rare.
    const A = 'bacadafagahajakalamanaparasatavawayazabecedefegehejekelemenepereseteveweyeze'.match(/../g)!, B = 'lin,ric,xel,tor,nia,dou,vin,sol,mar,pet'.split(','),
      C = 'nik,rau,ble,son,vet,gor,dan,mil,ros,tek'.split(',');
    const lines = Array.from({ length: many }, (_, i) => [A[i % 38]! + B[(i * 7) % 10]!, B[Math.floor(i / 38) % 10]! + C[Math.floor(i / 380) % 10]! + A[Math.floor(i / 3800) % 38]!] as const)
      .map((two) => [two.join(' '), ...two] as const).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)).map(([name, ...two], i) => ({ name, two, num: `p_${String(i).padStart(6, '0')}` }));
    const words = lines.flatMap(({ name, two, num }) => [...new Set(two)].map((one) => [one, name, num] as const)).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[2] < y[2] ? -1 : 1));
    // One statement for each piece, in the order of the table, and the storage writes a piece down before the next one comes: a full computer has time for each.
    const write = async (sql: string, rows: readonly unknown[]): Promise<void> => {
      for (let at = 0; at < rows.length; at += piece) await runInDurableObject(d, async (_, { storage }) => {
        storage.sql.exec(`${sql} FROM json_each(?)`, JSON.stringify(rows.slice(at, at + piece)));
        await storage.sync();
      });
    };
    await write("INSERT INTO people SELECT value ->> 0, value ->> 1, value ->> 1, '', 1, NULL", lines.map(({ name, num }) => [num, name]));
    await write('INSERT INTO words SELECT value ->> 0, value ->> 1, value ->> 2', words);
    const written = performance.now();
    expect(await runInDurableObject(d, (_, { storage }) => storage.sql.exec('SELECT count(*) AS n FROM people').one().n)).toBe(many);
    const measured = await runInDurableObject(d, (object, { storage }) => {
      const real = storage.sql.exec.bind(storage.sql), cursors: SqlStorageCursor<never>[] = [];
      const sql = { exec: (...a: [string, ...unknown[]]) => { const c = real(...(a as [string])); cursors.push(c as never); return c; } };
      Object.defineProperty(object, 'sql', { configurable: true, get: () => sql });
      const run = (q: string, next: string | null = null) => {
        cursors.length = 0;
        const began = performance.now(), page = object.find(ALL, q, next) as unknown as { rows: { name: string }[]; next: string | null };
        return { q, rows: page.rows.length, next: page.next, read: cursors.reduce((n, c) => n + c.rowsRead, 0), ms: performance.now() - began, names: page.rows.map((r) => r.name) };
      };
      const all = run('');
      const rare = run('maric').names[0]!.split(' ')[1]!, m = run('m');
      return [all, run('', all.next), m, run('m', m.next), run('maric'), run(`maric ${rare}`), run('m r'), run('zzz')];
    });
    const [all, second, m, m2, common, two, broad, none] = measured as [typeof measured[0], typeof measured[0], typeof measured[0], typeof measured[0], typeof measured[0], typeof measured[0],
      typeof measured[0], typeof measured[0]];
    console.log(`100,000 members: written in ${Math.round(written - began)} ms, searched in ${Math.round(performance.now() - written)} ms`);
    console.log(measured.map(({ q, rows, read }) => `« ${q} » ${rows} rows, ${read} read`).join('\n'));
    expect([all.rows, second.rows, m.rows, m2.rows, broad.rows, none.rows]).toEqual([50, 50, 50, 50, 50, 0]);
    expect(second.names[0]! >= all.names.at(-1)!).toBe(true);
    for (const one of [all, second, none]) expect(one.read).toBeLessThan(200);
    for (const one of [m, m2, common]) expect(one.read, one.q).toBeLessThan(1500);
    expect(two.rows).toBeGreaterThan(0); expect(two.read).toBeLessThan(6000);
    expect(broad.read).toBeLessThan(60_000);
  }, 300_000);
});
