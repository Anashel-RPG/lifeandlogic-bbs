// follows: proof, release, undo
import { beforeEach, describe, expect, it } from 'vitest';
import { back, drill, note, rehearsed, ship } from '../../tools/release/road';
import { computer, LATER, NEW, OLD, world, type World } from './world';

let w: World;
const go = { go: true }, first = { go: true, first: 'the first release' };
const shipped = (): string[] => w.acts.filter((a) => /^(deploy|return)/.test(a));
/** The practice place and the live one, both on the older commit, and the new one walked in the practice place. */
async function ready(): Promise<void> {
  for (const where of ['next', 'live'] as const) expect(await ship(computer(w, where, OLD), first)).toMatchObject({ state: 'shipped', why: [] });
  expect(await ship(computer(w, 'next'), go)).toMatchObject({ state: 'shipped', why: [] });
  expect(await drill(computer(w, 'next'))).toMatchObject({ state: 'proved' });
  w.acts = [];
}
beforeEach(() => { w = world(); });

describe('a release', () => {
  it('ships each Worker after the ones that it calls, once the check and both builds passed', async () => {
    await ready();
    expect(await ship(computer(w), go)).toMatchObject({ state: 'shipped', live: [{ worker: 'll-bbs-seal' }, { worker: 'll-bbs' }] });
    expect(w.acts).toEqual(['check', 'pages from https://bbs.example.com', 'dry ll-bbs-seal', 'dry ll-bbs', 'deploy ll-bbs-seal strictly', 'deploy ll-bbs strictly']);
    expect(w.rows.filter((r) => r.place === 'live').map((r) => [r.worker, r.commit, r.state])).toEqual([OLD, NEW].flatMap((c) => [['ll-bbs-seal', c, 'live'], ['ll-bbs', c, 'live']]));
  });
  it('without the word go, nothing is asked and nothing ships', async () => {
    expect(await ship(computer(w), { go: false })).toMatchObject({ state: 'refused' });
    expect(w.acts).toEqual([]);
  });
  it.each<[string, (c: World) => void, RegExp]>([
    ['a file is in no commit', (c) => { c.unsaved = [' M a.ts']; }, /in no commit/], ['the check fails', (c) => { c.checkFails = ['a test']; }, /the check fails/],
    ['somebody shipped by another road', (c) => { c.serving['ll-bbs'] = 'unknown'; }, /by another road/],
      ['the live commit is not in the past of this one', (c) => { c.ancestors = []; }, /not in the past/],
    ['the address belongs to another Worker', (c) => { c.domains = [{ hostname: 'bbs.example.com', service: 'shop' }]; }, /belongs to the Worker « shop »/],
      ['the copies have no end', (c) => { c.rules = false; }, /for ever/],
    ['a secret is missing', (c) => { c.secrets['ll-bbs'] = ['OPERATORS']; }, /SESSION_SECRET_1 is missing/],
      ['a secret has no line in the settings', (c) => { c.secrets['ll-bbs-seal']!.push('OTHER'); }, /secret OTHER is on the Worker/],
  ])('stops before anything ships when %s', async (_, spoil, why) => {
    await ready();
    spoil(w);
    const card = await ship(computer(w), go);
    expect(card.why.join('\n')).toMatch(why);
    expect(shipped().filter((a) => a.includes('ll-bbs '))).toEqual([]);
  });
  it('a list of invited people is a secret that may be there or not', async () => {
    await ready();
    w.secrets['ll-bbs']!.push('INVITED');
    expect(await ship(computer(w), go)).toMatchObject({ state: 'shipped' });
  });
  it('does not go live before the practice place has served it and has gone back', async () => {
    for (const where of ['next', 'live'] as const) await ship(computer(w, where, OLD), first);
    expect((await ship(computer(w), go)).why.join()).toMatch(/does not serve the practice place/);
    await ship(computer(w, 'next'), go);
    expect((await ship(computer(w), go)).why.join()).toMatch(/nobody walked the way back/);
    await drill(computer(w, 'next'));
    expect(await ship(computer(w), go)).toMatchObject({ state: 'shipped' });
  });
  it('data that moves needs the words of what stays, and nothing returns across it by itself', async () => {
    await ready();
    w.changed = { 'src/person.ts': { was: '', now: "sql: 'UPDATE facts SET name = 1'" } };
    expect((await ship(computer(w), go)).why.join()).toMatch(/Stays:/);
    Object.assign(w, { message: 'A change\n\nStays: the new names', broken: NEW });
    expect(await ship(computer(w), go)).toMatchObject({ state: 'stopped' });
    expect(shipped().filter((a) => a.startsWith('return'))).toEqual([]);
    expect(w.calls).toEqual([expect.stringContaining('its class is D: nothing goes back by itself')]);
  });
});

describe('a version that is wrong', () => {
  it('when our own network falls after the deploy, nothing goes back by itself and a person is called', async () => {
    await ready();
    w.deploy = 'then silence';
    expect(await ship(computer(w), go)).toMatchObject({ state: 'stopped' });
    expect(shipped()).toEqual(['deploy ll-bbs-seal strictly']);
    expect(w.rows.at(-1)).toMatchObject({ state: 'unsure' });
    expect(w.calls).toHaveLength(1);
  });
  it('leaves at once, and the one before answers again', async () => {
    await ready();
    const was = w.serving['ll-bbs'];
    w.broken = NEW;
    expect(await ship(computer(w), go)).toMatchObject({ state: 'returned', live: [{ worker: 'll-bbs-seal' }] });
    expect(w.serving['ll-bbs']).toBe(was);
    expect(shipped()).toEqual(['deploy ll-bbs-seal strictly', 'deploy ll-bbs strictly', 'return ll-bbs']);
    expect(w.rows.at(-1)).toMatchObject({ worker: 'll-bbs', state: 'live', bad: true });
  });
  it('a deploy that failed after it landed is read at the vendor, and its row is closed', async () => {
    await ready();
    w.deploy = 'fails late';
    expect(await ship(computer(w), go)).toMatchObject({ state: 'stopped' });
    expect(w.rows.some((r) => r.state === 'shipping')).toBe(false);
    expect(w.rows.at(-1)).toMatchObject({ worker: 'll-bbs-seal', commit: NEW, state: 'live', version: w.serving['ll-bbs-seal'] });
  });
  it('a deploy that reached nobody leaves a row that says so', async () => {
    await ready();
    w.deploy = 'fails';
    expect(await ship(computer(w), go)).toMatchObject({ state: 'stopped' });
    expect(w.rows.at(-1)).toMatchObject({ state: 'nothing', version: '' });
  });
});

describe('the way back', () => {
  it('puts the version before live, the board first, and then the new one again', async () => {
    await ready();
    await ship(computer(w), go);
    const newer = { ...w.serving };
    w.acts = [];
    expect(await back(computer(w), { why: 'a test', drill: true, go: true })).toMatchObject({ state: 'back' });
    expect(shipped()).toEqual(['return ll-bbs', 'return ll-bbs-seal']);
    expect(w.versions['ll-bbs']!.find((v) => v.id === w.serving['ll-bbs'])!.tag).toBe(OLD.slice(0, 12));
    expect(await back(computer(w), { why: 'again', to: newer['ll-bbs'], only: 'bbs', drill: true, go: true })).toMatchObject({ state: 'back' });
    expect(w.serving['ll-bbs']).toBe(newer['ll-bbs']);
  });
  it('without the word go, it says where it would go and moves nothing', async () => {
    await ready();
    await ship(computer(w), go);
    w.acts = [];
    const said = await back(computer(w), { why: 'a test', go: false });
    expect(said.state).toBe('plan');
    expect(said.why.join('\n')).toContain(OLD.slice(0, 12));
    expect(w.acts).toEqual([]);
  });
  it('a version that was left as bad never comes back', async () => {
    await ready();
    await ship(computer(w), go);
    const bad = w.serving['ll-bbs']!;
    await back(computer(w), { why: 'it is wrong', go: true });
    expect(await back(computer(w), { why: 'again', to: bad, only: 'bbs', go: true })).toMatchObject({ state: 'none' });
  });
  it('stops when a store of the older version is gone', async () => {
    await ready();
    await ship(computer(w), go);
    Object.assign(w, { gone: 'bucket:ll-bbs-files', acts: [] });
    expect(await back(computer(w), { why: 'a test', go: true })).toMatchObject({ state: 'blocked' });
    expect(w.acts).toEqual([]);
  });
  it('a commit that was only shipped was not walked back, and another commit proves nothing', async () => {
    await ready();
    const rows = w.rows.filter((r) => r.worker === 'll-bbs-next');
    expect(rehearsed(rows, NEW)).toBeNull();
    expect(rehearsed(rows.filter((r) => !r.left), NEW)).toMatch(/nobody walked/);
    expect(rehearsed(rows, LATER)).toMatch(/does not serve/);
  });
});

describe('a secret that took a new value', () => {
  it('is written in the log with the same commit, and the next release starts from it', async () => {
    await ready();
    w.versions['ll-bbs']!.push({ id: 'by a secret', tag: OLD.slice(0, 12) });
    w.serving['ll-bbs'] = 'by a secret';
    expect(await note(computer(w), { why: 'a new list', only: 'bbs', go: false })).toMatchObject({ state: 'shipping' });
    expect((await ship(computer(w), go)).state).toBe('refused');
    expect(await note(computer(w), { why: 'a new list', only: 'bbs', go: true })).toMatchObject({ state: 'live' });
    expect(w.rows.at(-1)).toMatchObject({ commit: OLD, version: 'by a secret', why: ['a new list'] });
    expect(await ship(computer(w), go)).toMatchObject({ state: 'shipped' });
  });
  it('another code is never written as the same commit', async () => {
    await ready();
    w.versions['ll-bbs']!.push({ id: 'other', tag: 'another-tag' });
    w.serving['ll-bbs'] = 'other';
    expect(await note(computer(w), { why: 'a new list', only: 'bbs', go: true })).toMatchObject({ state: 'refused' });
  });
});
