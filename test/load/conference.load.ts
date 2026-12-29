// follows: proof, view, ceiling
// One open conference with 200,000 posts by 5,000 people, 500 readers with a role of their own, a discussion of 2,000 answers and an author of 5,000 posts.
// One post in thirty-three was removed long ago and keeps its place under its answers, as after a few hundred departures.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { conferenceAt } from '../../workers/bbs/src/ask';
import { folded, titleKey } from '../../workers/bbs/src/conf/letters';
import { Board, Desk, Index, Person, type Conference } from '../../workers/bbs/src/index';
import type { NewPost } from '../../workers/bbs/src/inside';
import type { Posts } from '../../workers/bbs/src/shapes/conf';
import { DAY, env } from '../kit';
import { dice, fill, jobOf, measured, nightly, rows, say, small, wordAt, wordy, type Bench } from './kit';

const ID = 'c-load0conference', POSTS = 200_000, YEARS = 2 * 365 * DAY, LONG = 100_001, ANSWERS = 2_000;
const FOUNDER = { id: 'p_founder', name: 'Night Desk' }, PLAIN = 'p_plainmember00000', BUSY = 'p_busyauthor000000';
const roll = dice(11), who = (i: number): string => `p_${String(i).padStart(16, '0')}`, start = Date.now() - YEARS;
/** Words that repeat as they do when people write. A post of this store has 60 of them, and 20 at least. */
const text = (words: number): string => Array.from({ length: words }, () => wordy(roll, 20_000)).join(' ');
const names = Array.from({ length: 5_000 }, (_, i) => `${wordAt(200 + (i % 97))} ${wordAt(3_000 + i)}`);
const newPost = (n: number, more: Partial<NewPost> = {}): NewPost =>
  ({ id: `load-${n}`, from: { id: PLAIN, name: 'Plain Member' }, subject: 'Fog signals', body: text(60), files: [], parent: null, at: Date.now(), ...more });
/** One post of the store, as the table keeps it. */
function postAt(n: number): (string | number | null)[] {
  const first = Math.floor((n - 1) / 10) * 10 + 1, long = n >= LONG && n <= LONG + ANSWERS, thread = long ? LONG : n > LONG + ANSWERS && first <= LONG + ANSWERS ? n : first;
  const parent = n === thread ? null : thread, gone = n % 33 === 0 && n < POSTS - 5_000, busy = n % 40 === 0, i = roll(5_000), lately = !gone && n % 5_001 === 0;
  const author = gone ? null : busy ? BUSY : who(i), name = gone ? 'Former member' : busy ? 'Busy Author' : names[i]!, state = gone || lately ? 'removed' : n % 40_001 === 0 ? 'pending' : 'live';
  const subject = gone ? '' : `${parent ? 'Re: ' : ''}${text(4)}`, body = gone ? '' : text(20 + roll(80)), held = !gone && n % 33 === 1;
  const files = held ? JSON.stringify([{ id: `f-${n}`, key: `files/${crypto.randomUUID()}`, name: `chart-${n}.pdf`, size: 200_000, type: 'pdf', print: 'abc' }]) : '';
  return [n, gone ? null : `d-${n}`, author, name, folded(name), subject, titleKey(subject), start + Math.floor((n / POSTS) * YEARS), gone ? 0 : body.length + (held ? 200_000 : 0),
    files, held ? 1 : 0, state, 1, gone ? 0 : 1, lately ? 'live' : null, thread, parent, parent ? 1 : 0, '', '', gone || lately ? 'author' : null, lately ? Date.now() + DAY : null, body];
}

afterEach(() => { vi.restoreAllMocks(); });
/** The neighbours answer at once: what they do is measured in their own files. */
function neighbours(): Record<'learn' | 'unlearn' | 'moved', number> {
  const calls = { learn: 0, unlearn: 0, moved: 0 };
  vi.spyOn(Board.prototype, 'plant').mockReturnValue(true);
  vi.spyOn(Board.prototype, 'settings').mockReturnValue({ signUps: true, holdNew: false });
  vi.spyOn(Board.prototype, 'moved').mockImplementation(() => { calls.moved++; return true; });
  vi.spyOn(Index.prototype, 'learn').mockImplementation(() => { calls.learn++; return true; });
  vi.spyOn(Index.prototype, 'unlearn').mockImplementation(() => { calls.unlearn++; return true; });
  vi.spyOn(Desk.prototype, 'note').mockReturnValue(true);
  vi.spyOn(Desk.prototype as unknown as { waits(): true }, 'waits').mockReturnValue(true);
  vi.spyOn(Person.prototype, 'decided').mockReturnValue(true);
  vi.spyOn(Person.prototype, 'seat').mockReturnValue(true);
  return calls;
}

describe('a conference', () => {
  it('with 200,000 posts', async () => {
    neighbours();
    const c = conferenceAt(env, ID) as unknown as DurableObjectStub<Conference>;
    await c.open(ID, FOUNDER, { name: 'Harbour Watch', about: 'What we see from the shore.', parent: null, hidden: false, supervised: false, everyone: 'contributor', visitors: 'reader' });
    await fill(c, 500, 500, (sql) => {
      rows(sql, 'OR REPLACE INTO rights (who, name, role, at)', Array.from({ length: 500 }, (_, i) => [who(i), names[i]!, i < 5 ? 'approver' : 'reader', start + i]));
    });
    await fill(c, POSTS, 5_000, (sql, from, to) => {
      const posts = Array.from({ length: to - from }, (_, i) => postAt(from + i + 1));
      rows(sql, 'INTO posts (n, draft, who, name, fold, subject, key, at, size, files, held, state, shown, kept, was, thread, parent, depth, about, why, hand, ends, body)', posts);
      rows(sql, 'INTO acts (n, act, who, name, at, note)', posts.map((p) => [p[0]!, 'sent', p[2]!, p[3]!, p[7]!, '']));
    });

    const figures = await measured('Conference', c, async (bench) => {
      const { ask, object, state } = bench, { storage } = state;
      storage.kv.put('now', { v: 200_001, w: 100, top: POSTS, last: POSTS, at: Date.now(), live: POSTS - 6_000 });
      const list = (name: string, asked: Parameters<Conference['posts']>[2], by: string | null = 'anyone') => ask(name, (o) => o.posts(ID, by, asked)) as Promise<Posts>;
      // A change of a post empties what the object holds of itself, so the first face after it is the dear one.
      await object.takeBack(ID, PLAIN, 'never-sent');
      await ask('its face, after a change', (o) => o.face(ID));
      await ask('its face, asked again', (o) => o.face(ID));
      await ask('what it is, for a member', (o) => o.view(ID, PLAIN));
      await ask('its newest number, for a Desktop', (o) => o.last(ID, PLAIN));
      expect((await list('the first page', {})).rows.length).toBe(50);
      await list('the first page, for a member with a post of their own that waits', {}, PLAIN);
      await list('the first page, for its controller', {}, FOUNDER.id);
      await list('a page before the 1,000th', { before: 1_000 });
      await list('what came after the 199,900th', { after: 199_900 });
      for (const [sort, name] of [['who', 'name'], ['size', 'size'], ['subject', 'subject'], ['at', 'date']] as const) {
        const page = await list(`sorted by ${name}`, { sort, down: sort === 'size' });
        expect(page.rows.length).toBe(50);
        await list(`sorted by ${name}, from the middle`, { sort, down: sort === 'size', next: 100_000 });
      }
      const thread = await list('a discussion of 2,000 answers', { thread: LONG });
      expect(thread.rows.length).toBe(200);
      await list('its next page', { thread: LONG, after: thread.rows.at(-1)!.n });
      await list('its last page', { thread: LONG, after: LONG + ANSWERS - 100 });
      await list('the same discussion sorted by name', { thread: LONG, sort: 'who' });
      await list('a discussion of 10, sorted by name', { thread: 51, sort: 'who' });
      await ask('its discussions, the first page', (o) => o.talks(ID, 'anyone', {}));
      await ask('its discussions, for a visitor', (o) => o.talks(ID, null, {}));
      await ask('the older answers of the discussion of 2,000', (o) => o.answers(ID, 'anyone', LONG, LONG + 1_000));
      for (const letters of ['busy', wordAt(3_042).slice(0, 4), 'fog', 'zzzz']) await ask('the filter: « ' + letters + ' »', (o) => o.proposals(ID, 'anyone', letters));
      await list('the messages of an author of 5,000', { who: BUSY, sort: 'at', down: true });
      await ask('one post', (o) => o.read(ID, 'anyone', 150_000));
      await ask('what was done with it', (o) => o.history(ID, PLAIN, 150_000));
      await ask('the files, first page', (o) => (o as unknown as { withFiles(before: number | null, most: number): unknown }).withFiles(null, 50));
      await ask('the list of the 500 readers', (o) => o.rights(ID, FOUNDER.id));
      await ask('a new post', (o) => o.post(ID, newPost(1)));
      await ask('an answer', (o) => o.post(ID, newPost(2, { parent: LONG, subject: '' })));
      await ask('a page of 200 posts for the search', (o) => o.wordsFor(ID, 100_000));
      await ask('its author removes a post', (o) => o.remove(ID, { id: PLAIN, name: 'Plain Member' }, POSTS + 1, ''));
      await ask('and brings it back', (o) => o.restore(ID, { id: PLAIN, name: 'Plain Member' }, POSTS + 1));
      await ask('a role is given', (o) => o.setRight(ID, FOUNDER, { id: who(9_999), name: 'New Reader' }, 'reader'));
      await ask('what leaves after 30 days', (o) => jobOf(o, 'ends')());
      await ask('the count of the night', (o) => jobOf(o, 'ceiling')());
      await erase(bench);
    });
    const calls = neighbours();
    await measured('Conference', c, async (bench) => {
      await bench.ask('what is owed after the erase leaves', async (o) => { for (let i = 0; i < 400; i++) if (!owed(bench)) return i; else await jobOf(o, 'outbox')(); return -1; });
    });
    say('fact', { store: 'Conference', what: 'calls to the search and to the board after the erase', ...calls });
    await measured('Conference', c, async (bench) => { await nightly(bench, env.COPIES); await nightly(bench, env.COPIES, 100); });
    const by = (name: string) => figures.find((f) => f.ask === name);
    for (const name of ['its face, asked again', 'what it is, for a member', 'a page before the 1,000th', 'one post', 'a new post']) small(by(name), 300);
  });
});
const owed = ({ state }: Bench<Conference>): number => state.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM owed').one().n;

/** The account of the author of 5,000 posts ends: one page of 200 posts for each call. */
async function erase({ ask, object }: Bench<Conference>): Promise<void> {
  let pages = 1;
  await ask('an author of 5,000 posts leaves: the first page', (o) => o.forget(ID, BUSY));
  await ask('the second page', (o) => o.forget(ID, BUSY));
  pages++;
  await ask('all the others', async () => { for (;;) { const said = object.forget(ID, BUSY); pages++; if (isRefusal(said) || !said.more) return { said, pages }; } });
}
