// follows: proof, rule
// A window that needs one answer of the board before it is drawn: the calendar, a profile and the viewers open so.
import { describe, expect, it } from 'vitest';
import { opening } from '../../workers/bbs/app/people/opening';

/** A window, and a board that is silent for its first `silent` questions. `seen`: what the person reads, in order. */
function windowOf(silent: number) {
  const life = new AbortController(), seen: string[] = [];
  let asked = 0, held: Promise<void> | null = null;
  const { load, heard } = opening<string>({
    signal: life.signal,
    async ask() { const n = ++asked; await held; if (n <= silent) throw new Error(`no answer ${n}`); return `answer ${n}`; },
    draw(got) { seen.push(got); }, sorry(e) { seen.push((e as Error).message); },
  });
  return { load, heard, seen, close: () => life.abort(), hold(until: Promise<void>) { held = until; } };
}

describe('a window that waits for one answer', () => {
  it('says that none came, and « Try Again » asks again', async () => {
    const w = windowOf(1);
    await w.load();
    expect(w.seen).toEqual(['no answer 1']);
    await w.load();
    expect(w.seen).toEqual(['no answer 1', 'answer 2']);
  });
  it('asks by itself when the connection is back, and at no other word', async () => {
    const w = windowOf(1);
    await w.load();
    await w.heard('online', false);
    await w.heard('dates', true);
    expect(w.seen).toEqual(['no answer 1']);
    await w.heard('online', true);
    expect(w.seen).toEqual(['no answer 1', 'answer 2']);
  });
  it('is drawn once, so what a person types is never drawn over', async () => {
    const w = windowOf(0);
    await w.load();
    await w.load();
    await w.heard('online', true);
    expect(w.seen).toEqual(['answer 1']);
  });
  it('asks one question at a time', async () => {
    const w = windowOf(0);
    let come = (): void => {};
    w.hold(new Promise((ok) => { come = ok; }));
    const both = [w.load(), w.heard('online', true)];
    come();
    await Promise.all(both);
    expect(w.seen).toEqual(['answer 1']);
  });
  it('is left alone by an answer that comes after it closed', async () => {
    for (const silent of [0, 1]) {
      const w = windowOf(silent), late = w.load();
      w.close();
      await late;
      expect(w.seen).toEqual([]);
    }
  });
});
