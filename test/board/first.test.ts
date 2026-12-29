import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOARD, boardAt, CONFERENCE, ROOM } from '../../workers/bbs/src/ask';
import type { Board } from '../../workers/bbs/src/board/board';
import { firstConferences, firstDate, MAIN_ROOM } from '../../workers/bbs/src/board/first';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import type { Tree } from '../../workers/bbs/src/shapes/conf';
import { CONFERENCES } from '../../workers/bbs/src/words/opening';
import { env, visitor } from '../kit';
import { neighbours, opening } from './play';

const board = () => boardAt(env);
const owed = () => runInDurableObject(board(), (_, s) => s.storage.sql.exec<{ kind: string }>("SELECT kind FROM owed WHERE kind LIKE 'board:%'").toArray().length);
const done = () => vi.waitFor(async () => { expect(await owed()).toBe(0); }, { timeout: 5000 });
let calls: ReturnType<typeof neighbours>;
beforeEach(async () => {
  calls = neighbours();
  await runInDurableObject(board(), (_, s) => { s.storage.kv.delete('opened'); s.storage.sql.exec('DELETE FROM owed'); });
});
afterEach(async () => { vi.restoreAllMocks(); await opening('closed'); });

describe('the opening day', () => {
  it('makes the bulletin boards and the room once, by the board itself, whatever the number of pages', async () => {
    await runInDurableObject(board(), (object) => { for (let i = 0; i < 20; i++) { (object as Board).face(BOARD); (object as Board).tree(BOARD); } });
    await done();
    await board().face(BOARD);
    await done();
    expect(calls.open.mock.calls.map(([id]) => id).sort()).toEqual(Object.keys(firstConferences(env)).sort());
    expect(calls.open.mock.calls.every(([, by]) => by.id === null && by.name === env.BOARD)).toBe(true);
    expect(calls.room.mock.calls.map(([id, by]) => [id, by.id])).toEqual([[MAIN_ROOM, null]]);
  });
  it('says that the board is open on the day when anybody may join, and not before', async () => {
    await board().face(BOARD);
    await done();
    expect([calls.post.mock.calls.length, calls.fix.mock.calls.length]).toEqual([0, 0]);
    await opening('open');
    await board().face(BOARD); await board().face(BOARD);
    await done();
    expect(calls.post.mock.calls.map(([id, post]) => [id, post.id, post.from.id, post.subject])).toEqual([['c-news', 'first-news', null, 'The board is open']]);
    expect(calls.fix.mock.calls.map(([id, by, date]) => [id, by.id, date.id])).toEqual([['c-news', null, 'opening']]);
    expect(calls.open).toHaveBeenCalledTimes(19);
    expect(calls.nest).toHaveBeenCalledTimes(6);
  });
  it('updates an open board once without another news item, event or chat', async () => {
    await opening('open');
    await runInDurableObject(board(), (_, s) => { s.storage.kv.put('opened', { conferences: 123, news: 456 }); });
    await board().face(BOARD); await done();
    await board().tree(BOARD); await done();
    expect(calls.open.mock.calls.map(([id]) => id).sort()).toEqual(Object.keys(firstConferences(env)).filter((id) => !['c-news', 'c-library'].includes(id)).sort());
    expect(calls.nest.mock.calls.every(([id]) => id === 'c-languages')).toBe(true);
    expect([calls.room, calls.fix, calls.post].map((call) => call.mock.calls.length)).toEqual([0, 0, 0]);
    expect(await runInDurableObject(board(), (_, s) => s.storage.kv.get('opened'))).toEqual({ boards: true, support: true, apart: true, conferences: 123, news: 456 });
  });
  it('renames the help desk alone on a board that has its topics already, and once', async () => {
    await opening('open');
    await runInDurableObject(board(), (_, s) => { s.storage.kv.put('opened', { boards: true, apart: true, conferences: 123, news: 456 }); });
    await board().face(BOARD); await done();
    await board().tree(BOARD); await done();
    expect(calls.open.mock.calls.map(([id, , what]) => [id, what.name, what.earlier?.name])).toEqual([['c-frontdesk', 'Support', 'Ask the Sysop']]);
    expect([calls.nest, calls.room, calls.fix, calls.post].map((call) => call.mock.calls.length)).toEqual([0, 0, 0, 0]);
  });
  it('gives an open board the two folders of announcements that it lacks, once, and touches nothing that was written', async () => {
    await opening('open');
    await runInDurableObject(board(), (_, s) => { s.storage.kv.put('opened', { boards: true, support: true, conferences: 123, news: 456 }); });
    await board().face(BOARD); await done();
    await board().tree(BOARD); await done();
    expect(calls.open.mock.calls.map(([id, , what]) => [id, what.name, what.kind, what.everyone, what.visitors])).toEqual([
      ['c-bulletins', 'Bulletin Boards', 'news', 'reader', 'reader'], ['c-headlines', 'News', 'news', 'reader', 'reader']]);
    expect([calls.nest, calls.room, calls.fix, calls.post].map((call) => call.mock.calls.length)).toEqual([0, 0, 0, 0]);
  });
  it('keeps a rename owed when an older object acknowledges the old title, then finishes once checked', async () => {
    const games = 'c-gamesandstories', what = firstConferences(env)[games]!;
    let tries = 0;
    calls.open.mockImplementation((id, by) => (id === games && ++tries === 1
      ? { ...what, ...what.earlier, by, open: true } : { ...what, by, checkedLayout: true }) as never);
    await runInDurableObject(board(), (_, s) => { s.storage.kv.put('opened', { conferences: 1, news: 2 }); });
    await board().face(BOARD);
    await vi.waitFor(async () => {
      expect(tries).toBe(1);
      expect(await owed()).toBe(1);
    }, { timeout: 3500 });
    await vi.waitFor(async () => { expect(await owed()).toBe(0); }, { timeout: 10000 });
    expect(tries).toBe(2);
  }, 16000);
  it('with the real conferences, the real room and the real calendar: a visitor finds the board as it opens', async () => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await opening('open');
    await board().face(BOARD);
    await vi.waitFor(async () => {
      expect(await owed()).toBe(0);
      const tree = await board().tree(BOARD) as Tree;
      expect([tree.conferences.map((c) => c.name), tree.rooms.map((r) => r.id)]).toEqual([[env.BOARD, ...CONFERENCES.map((c) => c.name), 'File Library', 'Bulletin Boards', 'News'], [MAIN_ROOM]]);
      expect(tree.conferences[0]?.last).toBe(1);
    }, { timeout: 15_000, interval: 100 });
    await forgetCopies();
    const { body } = await visitor.ask('GET /api/desk/board'), posts = await visitor.ask('GET /api/conferences/:id/posts', { id: 'c-news' });
    expect(body.conferences.map((c) => c.name)).toEqual([env.BOARD, ...CONFERENCES.filter((c) => c.visitors !== 'none').map((c) => c.name), 'Bulletin Boards', 'News']);
    expect(body.conferences.filter((c) => c.parent === 'c-languages').map((c) => c.id)).toEqual(['c-langen', 'c-langfr', 'c-langja', 'c-langko', 'c-langes', 'c-langit']);
    const nested = await runInDurableObject(env.CONFERENCES.getByName('c-languages'), (_, s) => s.storage.sql.exec('SELECT id FROM inside ORDER BY id').toArray());
    expect(nested).toEqual(body.conferences.filter((c) => c.parent === 'c-languages').map(({ id }) => ({ id })).sort((a, b) => a.id.localeCompare(b.id)));
    expect(posts.status).toBe(200);
    expect(JSON.stringify(posts.body)).toContain('The board is open');
    const dates = await runInDurableObject(env.CONFERENCES.getByName('c-news'), (_, s) => s.storage.sql.exec('SELECT id FROM dates').toArray());
    expect(dates).toEqual([{ id: 'opening' }]);
  }, 30_000);
  it('has a purpose for each conference, a good id, and no hole in its texts', () => {
    const all = Object.entries(firstConferences(env));
    expect(all.filter(([, c]) => c.kind === 'talk').map(([, c]) => c.name)).toEqual(CONFERENCES.map((c) => c.name));
    expect(all.map(([, c]) => c.kind).filter((k) => k !== 'talk')).toEqual(['news', 'news', 'news', 'library']);
    for (const [id, c] of all) { expect(id).toMatch(CONFERENCE); expect(c.about.length).toBeGreaterThan(20); expect(c.about + c.name).not.toMatch(/[{}]/); expect(c.hidden).toBe(false); }
    expect(MAIN_ROOM).toMatch(ROOM);
  });
  it('puts the event on the day of Québec', () => {
    const late = Date.UTC(2026, 11, 28, 3, 30), day = firstDate(env, late);
    expect([day.day, new Date(day.starts).toISOString(), day.ends - day.starts]).toEqual(['2026-12-27', '2026-12-27T05:00:00.000Z', 86_400_000]);
  });
});
