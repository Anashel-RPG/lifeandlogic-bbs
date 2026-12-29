// follows: proof, owner
// The name of somebody who left goes out of every reason that the desk keeps, however it was typed. Nothing else in a line of the log ever changes.
import { describe, expect, it } from 'vitest';
import { deskAt } from '../../workers/bbs/src/ask';
import { env, type Member } from '../kit';
import { caseOf, conference, inDesk, joined, judge, operator, post, reported, word } from './help';

interface Line { n: number; at: number; who: string; act: string; item: string; why: string }
const FORMER = 'Former member', plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const lines = (): Promise<Line[]> => inDesk((_, { storage }) => storage.sql.exec('SELECT * FROM log ORDER BY n').toArray() as unknown as Line[]);
const reasons = (): Promise<string[]> => inDesk((_, { storage }) =>
  storage.sql.exec<{ why: string }>("SELECT why FROM log UNION ALL SELECT COALESCE(why, '') FROM cases UNION ALL SELECT why FROM stands").toArray().map((one) => one.why));
const partsIn = (who: Member): string[] => plain(who.name).split(' ');
let at = Date.now() - 900_000;
const say = async (by: Member, on: string, why: string): Promise<void> => { expect(await deskAt(env).note('desk', { who: by.num, act: 'post removed', on, why, at: ++at })).toBe(true); };

describe('the name of a member who left', { timeout: 120_000 }, () => {
  it('goes out of the log, of the cases and of the suspensions, on every way that a reason comes', async () => {
    const [a, b, c, d] = [await operator(), await joined('Basil'), await joined('Renée'), await joined('Theo')], desk = deskAt(env), seen = `way0 ${word()}`;
    await say(d, '4.c-00000000000000000000', `way1 ${c.name} insulted two members`);
    await say(d, '5.c-00000000000000000000', seen);
    await desk.set('desk', a.num, { signUps: true, holdNew: true }, `way2 the friends of ${c.name}`);
    await desk.set('desk', a.num, { signUps: true, holdNew: false }, 'way3 over');
    expect((await a.ask('POST /api/ops/members/:id', { id: d.num }, { act: 'suspend', why: `way4 like ${c.name}` })).status).toBe(200);
    const slip = await reported(b, await post(c, await conference(a), 'Rude', word()));
    expect((await judge(a, (await caseOf(a, slip)).id, { verdict: 'remove', why: `way5 ${c.name.toUpperCase()}` })).status).toBe(200);
    const before = await lines();
    expect(before.filter((one) => plain(one.why).includes(partsIn(c)[1]!)).length).toBeGreaterThan(2);
    expect((await desk.forget('desk', c.num, c.name) as { more: boolean }).more).toBe(false);
    const after = await lines(), all = (await reasons()).map(plain);
    for (const part of partsIn(c)) expect(all.filter((why) => why.includes(part))).toEqual([]);
    for (const way of ['way1', 'way2', 'way4']) expect(all.filter((why) => why.startsWith(way) && why.includes('former member')).length).toBeGreaterThan(0);
    expect(after.map(({ why: _, ...line }) => line)).toEqual(before.map(({ why: _, ...line }) => line));
    expect(after.some((one) => one.why === seen)).toBe(true);
    // The visit of the next day finds nothing, so it is the last one.
    expect(await desk.forget('desk', c.num, c.name)).toEqual({ gone: 0, more: false });
  });
  it('is found with other accents, capitals and spaces, and so is each part of it in a line about this member', async () => {
    const [a, c] = [await operator(), await joined('Renée')], [first, family] = c.name.split(' ') as [string, string], began = at;
    const spaces = ['  ', '\u00a0', '\u2009', '\n'].map((space) => first + space + family);
    const forms = [c.name, c.name.toLowerCase(), c.name.toUpperCase(), c.name.normalize('NFD'), c.name.replace('é', 'e'), ...spaces];
    for (const form of forms) await say(a, '7.c-00000000000000000000', `He said: ${form}’s friends, twice`);
    for (const form of [`${family}, ${first}`, first, family, 'renee']) await say(a, c.num, `She said: ${form} wrote threats`);
    // Elsewhere, a first name alone can be somebody else, and a longer word is another one.
    const others = [`Renéeville, ${first} and ${family}ton`, 'RENÉE has another family name'];
    for (const other of others) await say(a, '8.c-00000000000000000000', other);
    await deskAt(env).forget('desk', c.num, c.name);
    const said = (await lines()).filter((one) => one.at > began && one.at <= at).map((one) => one.why);
    expect(said.slice(0, forms.length)).toEqual(forms.map(() => `He said: ${FORMER}’s friends, twice`));
    expect(said.slice(forms.length, -2)).toEqual([`She said: ${FORMER}, ${FORMER} wrote threats`, ...[1, 2, 3].map(() => `She said: ${FORMER} wrote threats`)]);
    expect(said.slice(-2)).toEqual(others);
  });
  it('is the one thing that a line of the log loses: no other word of it can change', async () => {
    const a = await operator();
    await say(a, '9.c-00000000000000000000', 'A reason');
    for (const change of ["why = 'Another reason'", `why = '${FORMER}', act = 'x'`, `why = '${FORMER}', who = 'x'`, `why = '${FORMER}', item = 'x'`, `why = '${FORMER}', at = 1`]) {
      const said = await inDesk((_, { storage }) => { try { storage.sql.exec(`UPDATE log SET ${change} WHERE at = ?`, at); return 'changed'; } catch { return 'refused'; } });
      expect([change, said]).toEqual([change, 'refused']);
    }
  });
  it('becomes a number in the line of a bar that is lifted, as in the others', async () => {
    const [a, c] = [await operator(), await joined('Cleo')], print = word();
    await inDesk((_, { storage }) => { storage.sql.exec("INSERT INTO stands (num, act, why, at, prints) VALUES (?, 'ban', 'Threats', 1, ?)", c.num, JSON.stringify([print])); });
    expect(await deskAt(env).lift('desk', a.num, [print], `${c.name} asked for it`)).toBe(true);
    expect((await lines()).filter((one) => one.item === c.num).map((one) => one.why)).toEqual([`${c.num} asked for it`]);
  });
});
