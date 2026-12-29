// follows: proof, release, undo
// The first release of a place. It stands apart from road.test.ts, because the runner holds ten thousand live timers for one file at most.
import { beforeEach, describe, expect, it } from 'vitest';
import { back, drill, ship } from '../../tools/release/road';
import { computer, OLD, world, type World } from './world';

let w: World;
const go = { go: true }, first = { go: true, first: 'the first release' };
beforeEach(() => { w = world(); });

describe('a first release', () => {
  it('a first release says so, and a later one may not', async () => {
    expect((await ship(computer(w, 'next'), go)).why.join()).toMatch(/--first/);
    for (const where of ['next', 'live'] as const) await ship(computer(w, where, OLD), first);
    expect((await ship(computer(w), first)).why.join()).toMatch(/not the first/);
  });
  it('a first release has no commit to go back to, and the live place takes it', async () => {
    await ship(computer(w, 'next', OLD), first);
    expect(await drill(computer(w, 'next', OLD))).toMatchObject({ state: 'first' });
    expect(await ship(computer(w, 'live', OLD), first)).toMatchObject({ state: 'shipped' });
  });
  it('waits until the name servers know a new address, and asks it only then', async () => {
    const asked = (): string[] => w.acts.filter((a) => a.startsWith('is '));
    w.unknown = 3;
    expect(await ship(computer(w, 'next', OLD), first)).toMatchObject({ state: 'shipped', why: [] });
    expect([asked().length, w.acts.includes('asked an address that nobody knows')]).toEqual([4, false]);
    expect(await ship(computer(w, 'next'), go)).toMatchObject({ state: 'shipped' });
    expect(asked()).toHaveLength(4); // an address that has served is not new
  });
  it('goes live after a first practice that failed, because no earlier commit is there to go back to', async () => {
    w.broken = OLD;
    expect(await ship(computer(w, 'next', OLD), first)).toMatchObject({ state: 'stopped' });
    expect(await ship(computer(w, 'next'), go)).toMatchObject({ state: 'shipped' });
    w.acts = [];
    expect(await drill(computer(w, 'next'))).toMatchObject({ state: 'proved' });
    expect(w.acts.filter((act) => act.startsWith('return'))).toEqual(['return ll-bbs-seal-next', 'return ll-bbs-seal-next']); // the seal had passed, and the board had not
    expect(await ship(computer(w), first)).toMatchObject({ state: 'shipped', why: [] });
  });
  it('a Worker that comes later ships with no word first, before the board that calls it, and stays when the board goes back', async () => {
    for (const where of ['next', 'live'] as const) await ship(computer(w, where, OLD), first);
    w.listens = true; w.acts = [];
    expect(await ship(computer(w, 'next'), go)).toMatchObject({ state: 'shipped' });
    const made = w.acts.filter((a) => a.startsWith('deploy')).map((a) => a.split(' ')[1]!);
    expect(made).toContain('ll-bbs-telemetry-next');
    expect(made.indexOf('ll-bbs-telemetry-next')).toBeLessThan(made.indexOf('ll-bbs-next'));
    const gone = await back(computer(w, 'next'), { why: 'a test', drill: true, go: true });
    expect(gone.state).toBe('back');
    expect(gone.why.join('\n')).toContain('ll-bbs-telemetry-next · stays: there is no earlier commit');
    expect(w.versions['ll-bbs-next']!.find((v) => v.id === w.serving['ll-bbs-next'])!.tag).toBe(OLD.slice(0, 12));
  });
  it('a Worker that the vendor knows and the log does not is refused, as before', async () => {
    await ship(computer(w, 'next', OLD), first);
    w.listens = true; w.serving['ll-bbs-telemetry-next'] = 'put there by somebody';
    expect((await ship(computer(w, 'next'), go)).state).toBe('refused');
  });
});
