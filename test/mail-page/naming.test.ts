// follows: proof, need
// Names typed faster than the board answers: each one is a label that waits, then somebody, or a fault that says why.
import { describe, expect, it } from 'vitest';
import { cut, Labels, type Answer } from '../../workers/bbs/app/kit/naming';

const PEOPLE = ['Zoé Wick', 'Cleo Marsh', 'Ben Wick'];
/** A board that answers when it is told to, in any order. */
const field = () => {
  const at = { asked: [] as string[], heard: [] as string[], off: false, broken: false }, answers = new Map<string, () => void>();
  const labels = new Labels<string>({
    same: (a, b) => a === b, failed: () => ({ wrong: 'later', say: 'fault' }),
    changed(now) { if (now) at.heard.push('one' in now ? now.one : `${now.state}: ${now.typed}`); },
    look: (name) => new Promise<Answer<string>>((ok, no) => { at.asked.push(name); answers.set(name, () => {
      if (at.broken) no(new Error('broken'));
      else if (at.off) ok({ wrong: 'later', say: 'offline' });
      else if (PEOPLE.includes(name)) ok({ one: name });
      else { const from = PEOPLE.filter((p) => p.includes(name)); ok(from.length ? { wrong: 'several', say: 'which', from } : { wrong: 'nobody', say: 'nobody' }); }
    }); }),
  });
  const turn = () => new Promise<void>((ok) => setTimeout(ok));
  return { at, labels, answer: async (...names: string[]) => { for (const n of names) { answers.get(n)!(); await turn(); } },
    seen: () => labels.list.map((l) => ('one' in l ? l.one : `${l.state}: ${l.typed}`)) };
};

describe('names that wait for the board', () => {
  it('each one becomes somebody in its own place, whatever answer comes first', async () => {
    const { labels, answer, seen } = field(); labels.put(['Zoé Wick']); labels.put(['Cleo Marsh']);
    expect(seen()).toEqual(['pending: Zoé Wick', 'pending: Cleo Marsh']);
    await answer('Cleo Marsh'); expect(seen()).toEqual(['pending: Zoé Wick', 'Cleo Marsh']);
    await answer('Zoé Wick'); expect(labels.found).toEqual(['Zoé Wick', 'Cleo Marsh']);
  });
  it('an unknown name between two known ones is the only fault, and each one is heard once', async () => {
    const { at, labels, answer, seen } = field(), all = ['Zoé Wick', 'Nobody Here', 'Cleo Marsh']; labels.put(all); await answer(...all);
    expect([seen(), at.heard]).toEqual([['Zoé Wick', 'nobody: Nobody Here', 'Cleo Marsh'], ['Zoé Wick', 'nobody: Nobody Here', 'Cleo Marsh']]);
  });
  it('Send waits for each label that waits', async () => {
    const { labels, answer } = field(); let sent: boolean | null = null; labels.put(['Zoé Wick', 'Cleo Marsh']); void labels.settle().then((good) => { sent = good; });
    await answer('Zoé Wick'); expect(sent).toBeNull(); await answer('Cleo Marsh'); expect(sent).toBe(true);
  });
  it('Send stops at a name that nobody has', async () => {
    const { labels, answer } = field(); labels.put(['Nobody Here']); const sent = labels.settle(); await answer('Nobody Here'); expect(await sent).toBe(false);
  });
  it('Send goes on when the label that it waits for is taken away', async () => {
    const { labels, answer, seen } = field(); labels.put(['Nobody Here']); const sent = labels.settle(); labels.remove(labels.list[0]!.key); expect(await sent).toBe(true);
    await answer('Nobody Here'); expect(seen()).toEqual([]);
  });
  it('the one that is chosen takes the place of the label that asked', async () => {
    const { labels, answer, seen } = field(); labels.put(['Wick', 'Cleo Marsh']); await answer('Wick', 'Cleo Marsh');
    expect(labels.open[0]!.from).toEqual(['Zoé Wick', 'Ben Wick']); labels.add(['Ben Wick'], labels.list[0]!.key); expect(seen()).toEqual(['Ben Wick', 'Cleo Marsh']);
  });
  it('the same person stands once', async () => {
    const { labels, answer, seen } = field(); labels.add(['Zoé Wick']); labels.put(['Zoé Wick']); await answer('Zoé Wick'); labels.add(['Zoé Wick']); expect(seen()).toEqual(['Zoé Wick']);
  });
  it('a name that nobody could look for is looked for again', async () => {
    const { at, labels, answer, seen } = field(); at.off = true; labels.put(['Zoé Wick']); await answer('Zoé Wick'); expect(seen()).toEqual(['later: Zoé Wick']);
    at.off = false; labels.again(); await answer('Zoé Wick'); expect([seen(), at.asked.length]).toEqual([['Zoé Wick'], 2]);
  });
  it('a fault of the page leaves nobody waiting', async () => {
    const { at, labels, answer } = field(); at.broken = true; labels.put(['Zoé Wick']); const sent = labels.settle(); await answer('Zoé Wick'); expect(await sent).toBe(false);
  });
  it('asks for four names at a time', async () => {
    const { at, labels, answer } = field(); labels.put(['a', 'b', 'c', 'd', 'e', 'f']); expect(at.asked).toEqual(['a', 'b', 'c', 'd']); await answer('b');
      expect(at.asked).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('a draft keeps the names that are nobody yet, and reads them again', async () => {
    const { labels, answer } = field(); labels.put(['Nobody Here', 'Zoé Wick']); await answer('Zoé Wick'); expect(cut(`${labels.typed}Cl`)).toEqual({ names: ['Nobody Here'], rest: 'Cl' });
    const again = field(); again.labels.set(labels.found, cut(labels.typed).names); expect(again.seen()).toEqual(['Zoé Wick', 'pending: Nobody Here']);
  });
});
