// follows: proof, owner
// What a person types in a draft: kept at once, saved at each pause, and never lost.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Draft, DraftView } from '../../workers/bbs/src/shapes/mail';
import {
  BLANK, contentOf, draftOf, failureOf, isEmpty, LONGEST, PAUSE, Pen, same, Steps, WAITS, type Content, type Held, type Told, type World,
} from '../../workers/bbs/app/mail/pen';

class No extends Error { readonly kind: string; readonly code: string; constructor(kind: string, code: string) { super(code); this.kind = kind; this.code = code; } }
const mara = { kind: 'person', id: 'p_mara', name: 'Mara Chen' } as const;
const content = (body: string, more: Partial<Content> = {}): Content => ({ ...BLANK, body, ...more });

/** A board with one table of drafts, a shelf, and a clock that a test moves. */
class Board implements World {
  drafts = new Map<string, Draft>(); once = new Map<string, number>(); closed = new Set<string>(); shelf = new Map<string, Held>(); heard: Told[] = []; saves: Draft[] = [];
  clock = 0; ids = 0; tries = 0; full = false; off = false; loseAnswer = false; refuse: No | null = null;
  timers: { at: number; fn: () => void }[] = [];
  hang: Promise<void> | null = null;
  async save(draft: Draft, once: string) {
    this.tries++;
    if (this.off) throw new No('offline', 'OFFLINE');
    this.saves.push(draft);
    await this.hang;
    if (this.refuse) throw this.refuse;
    // Sent or discarded: the number of a draft never comes back, and the board says « closed ».
    if (this.closed.has(draft.id)) throw new No('refused', 'CHANGED');
    let rev = this.once.get(once);
    if (rev === undefined) {
      if ((this.drafts.get(draft.id)?.rev ?? 0) !== draft.rev) throw new No('refused', 'CHANGED');
      rev = draft.rev + 1; this.once.set(once, rev); this.drafts.set(draft.id, { ...draft, rev });
    }
    if (this.loseAnswer) { this.loseAnswer = false; throw new No('lost', 'LOST'); }
    return { rev };
  }
  async load(id: string): Promise<DraftView> {
    if (this.off) throw new No('offline', 'OFFLINE');
    const d = this.drafts.get(id);
    if (!d) throw new No('refused', 'NOT_FOUND');
    return { ...d, attached: [] };
  }
  async beside(words: Content) { const id = `beside-${++this.ids}`; this.drafts.set(id, { ...draftOf({ id, rev: 1, at: 0, content: words }) }); }
  keep(held: Held) { if (this.full) return false; this.shelf.set(held.id, held); return true; }
  drop(id: string) { this.shelf.delete(id); }
  failure(e: unknown) { return e instanceof No ? failureOf(e) : null; }
  newId() { return `id-${++this.ids}`; }
  now() { return this.clock; }
  later(ms: number, fn: () => void) { const one = { at: this.clock + ms, fn }; this.timers.push(one); return () => { this.timers = this.timers.filter((t) => t !== one); }; }
  told(what: Told) { this.heard.push(what); }
  async pass(ms: number) {
    const end = this.clock + ms;
    for (;;) {
      const one = this.timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!one) break;
      this.clock = Math.max(this.clock, one.at); this.timers = this.timers.filter((t) => t !== one); one.fn(); await settled();
    }
    this.clock = end;
    await settled();
  }
}
const settled = async (): Promise<void> => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
let board: Board;
const start = (words: Content = BLANK, more: Partial<Held> = {}): Pen => new Pen(board, { id: 'd1', rev: 0, at: 0, dirty: false, content: words, attached: [], ...more });
beforeEach(() => { board = new Board(); });

describe('saving', () => {
  it('keeps each letter on this device before anything is sent', () => {
    const pen = start();
    pen.write(content('H'));
    expect(board.shelf.get('d1')).toMatchObject({ dirty: true, content: { body: 'H' } });
    expect(board.saves).toHaveLength(0);
  });
  it('sends one save at the pause', async () => {
    const pen = start();
    for (const body of ['H', 'He', 'Hel']) { pen.write(content(body)); await board.pass(200); }
    await board.pass(PAUSE);
    expect(board.saves.map((s) => s.body)).toEqual(['Hel']);
    expect([pen.state, pen.held.rev, pen.held.dirty]).toEqual(['saved', 1, false]);
  });
  it('does not wait for a pause that never comes', async () => {
    const pen = start();
    for (let i = 0; i < 40; i++) { pen.write(content('x'.repeat(i + 1))); await board.pass(300); }
    expect(board.saves.length).toBeGreaterThanOrEqual(Math.floor(12_000 / (LONGEST + PAUSE)));
  });
  it('sends what was typed during a save in the next one', async () => {
    let free = (): void => undefined;
    board.hang = new Promise((ok) => { free = ok; });
    const pen = start();
    pen.write(content('one')); await board.pass(PAUSE);
    pen.write(content('one two')); board.hang = null; free(); await board.pass(PAUSE);
    expect(board.saves.map((s) => [s.body, s.rev])).toEqual([['one', 0], ['one two', 1]]);
    expect(pen.held.dirty).toBe(false);
  });
  it('never saves a message in which nothing was written',
    async () => { const pen = start(); pen.write(content('a')); pen.write(BLANK); await board.pass(9_000); expect(board.saves).toHaveLength(0); expect(pen.state).toBe('new'); });
  it('says when this browser keeps nothing', () => { board.full = true; const pen = start(); pen.write(content('a')); expect(pen.kept).toBe(false); });
});

describe('without the network', () => {
  it('keeps the text, tries again slower and slower, and saves once at the return', async () => {
    const pen = start();
    board.off = true; pen.write(content('kept')); await board.pass(PAUSE);
    expect(pen.state).toBe('device');
    expect(board.shelf.get('d1')).toMatchObject({ dirty: true, content: { body: 'kept' } });
    for (const [i, ms] of WAITS.entries()) { await board.pass(ms - 1); expect(board.tries).toBe(i + 1); await board.pass(1); expect(board.tries).toBe(i + 2); }
    board.off = false; pen.wake(); await board.pass(0);
    expect(board.saves).toHaveLength(1);
    expect(pen.state).toBe('saved');
  });
  it('tries again by itself', async () => { const pen = start(); board.off = true; pen.write(content('kept')); await board.pass(PAUSE); board.off = false;
    await board.pass(WAITS[0]!); expect(pen.state).toBe('saved'); });
  it('makes one draft when the answer was lost', async () => {
    const pen = start();
    board.loseAnswer = true; pen.write(content('once')); await board.pass(PAUSE); await board.pass(WAITS[0]!);
    expect(board.drafts.size).toBe(1);
    expect([pen.held.rev, pen.state]).toEqual([1, 'saved']);
  });
  it('knows its own text when it went on typing after a lost answer', async () => {
    const pen = start();
    board.loseAnswer = true; pen.write(content('once')); await board.pass(PAUSE); pen.write(content('once more')); await board.pass(WAITS[0]!);
    expect([...board.drafts.values()].map((d) => d.body)).toEqual(['once more']);
  });
  it('knows its own text after the page was closed in the middle of a save', async () => {
    const pen = start();
    board.loseAnswer = true; pen.write(content('once')); await board.pass(PAUSE); pen.write(content('once more')); await pen.rest();
    new Pen(board, JSON.parse(JSON.stringify(board.shelf.get('d1'))) as Held); await board.pass(0);
    expect([...board.drafts.values()].map((d) => d.body)).toEqual(['once more']);
  });
  it('a page that comes back gives what the board does not have', async () => {
    start(content('from yesterday'), { dirty: true }); await board.pass(0);
    expect(board.drafts.get('d1')?.body).toBe('from yesterday');
  });
});

describe('two devices', () => {
  const both = async (): Promise<Pen> => { const pen = start(); pen.write(content('first')); await board.pass(PAUSE);
    board.drafts.set('d1', { ...board.drafts.get('d1')!, rev: 2, body: 'theirs' }); return pen; };
  it('keeps the text of both, each in its own draft', async () => {
    const pen = await both();
    pen.write(content('ours')); await board.pass(PAUSE);
    expect([...board.drafts.values()].map((d) => d.body).sort()).toEqual(['ours', 'theirs']);
    expect(board.heard.some((t) => t.twice)).toBe(true);
    expect(pen.held.dirty).toBe(false);
  });
  it('shows the other text when nothing was written here', async () => { const pen = await both(); expect((await pen.look())?.content.body).toBe('theirs'); });
  it('never takes the other text over words that are not saved',
    async () => { const pen = await both(); pen.write(content('ours')); expect(await pen.look()).toBeNull(); expect(pen.held.content.body).toBe('ours'); });
  it('keeps the words typed while the other text arrives', async () => {
    const pen = await both(), looked = pen.look(); pen.write(content('ours'));
    expect(await looked).toBeNull(); expect(pen.held.content.body).toBe('ours');
  });
  it('says when the message was sent or discarded elsewhere, and keeps the words', async () => {
    const pen = await both();
    board.drafts.delete('d1'); board.closed.add('d1'); pen.write(content('late words')); await board.pass(PAUSE);
    expect(pen.state).toBe('gone');
    expect(board.shelf.get('d1')?.content.body).toBe('late words');
  });
});

describe('a refusal', () => {
  it('keeps the text here and says why', async () => {
    const pen = start(); board.refuse = new No('refused', 'TOO_LARGE'); pen.write(content('long')); await board.pass(PAUSE);
    expect([pen.state, pen.held.dirty, board.shelf.get('d1')?.content.body]).toEqual(['refused', true, 'long']);
  });
  it('lets the person go on after a message came back', async () => {
    const pen = start(content('hello'), { dirty: true }); await board.pass(0); await pen.rest();
    pen.goOn('reader');
    expect(board.shelf.get('d1')).toMatchObject({ returned: 'reader', dirty: true });
    pen.write(content('hello again')); await board.pass(PAUSE);
    expect(board.drafts.get('d1')?.body).toBe('hello again');
  });
  it('waits when the board asks to wait or to sign in', () => {
    expect([['refused', 'WAIT'], ['refused', 'SIGN_IN'], ['offline', 'OFFLINE'],
      ['fault', 'TRY_AGAIN']].map(([kind, code]) => failureOf({ kind: kind!, code: code! }))).toEqual(['wait', 'wait', 'wait', 'wait']);
    expect(['CHANGED', 'NOT_FOUND', 'TOO_LARGE'].map((code) => failureOf({ kind: 'refused', code }))).toEqual(['changed', 'gone', 'refused']);
  });
});

it('nothing leaves after the message was sent', async () => {
  const pen = start(); pen.write(content('a')); await pen.flush(); await pen.rest(); pen.over(); pen.write(content('b')); await board.pass(9_000);
  expect(board.saves).toHaveLength(1); expect(board.shelf.has('d1')).toBe(false);
});
it('the ends of the lines and the blanks at the end are no change', () => {
  expect(same(content('a\r\nb '), content('a\nb'))).toBe(true);
  expect(same(content('a'), content('a', { typed: { to: 'mar', cc: '', bcc: '' } }))).toBe(false);
  expect(isEmpty(content(' \n'))).toBe(true);
  expect(isEmpty(content('', { typed: { to: 'mar', cc: '', bcc: '' } }))).toBe(false);
  expect(contentOf(draftOf({ id: 'd', rev: 1, at: 2, content: content('x', { to: [mara] }) }))).toEqual(content('x', { to: [mara] }));
});

describe('undo and redo', () => {
  it('takes back what was typed together, then gives it again', () => {
    const steps = new Steps(BLANK);
    steps.note(content('H'), 0); steps.note(content('He'), 100); steps.note(content('He l'), 5_000);
    expect(steps.undo()?.body).toBe('He');
    expect(steps.undo()?.body).toBe('');
    expect(steps.can).toEqual({ undo: false, redo: true });
    expect(steps.redo()?.body).toBe('He');
  });
  it('takes back one name', () => { const steps = new Steps(content('a')); steps.note(content('a', { to: [mara] }), 10); expect(steps.undo()?.to).toEqual([]); });
  it('a new letter after an undo ends the redo', () =>
    { const steps = new Steps(BLANK); steps.note(content('a'), 0); steps.undo(); steps.note(content('b'), 5_000); expect(steps.can.redo).toBe(false); });
});
