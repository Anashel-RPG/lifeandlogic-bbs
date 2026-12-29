import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { BOARD, boardAt } from '../../workers/bbs/src/ask';
import { Board, type Face } from '../../workers/bbs/src/board/board';
import { forgetCopies, treeKey } from '../../workers/bbs/src/board/copies';
import type { Tree } from '../../workers/bbs/src/shapes/conf';
import { env, member, ring, visitor } from '../kit';
import { branch, neighbours, newConf, opening } from './play';

const board = () => boardAt(env), face = async () => (await board().face(BOARD)) as Face, tree = async () => (await board().tree(BOARD)) as Tree;
const find = async (id: string) => (await tree()).conferences.find((c) => c.id === id);
beforeEach(async () => { neighbours(); await forgetCopies(); });
afterEach(async () => { vi.restoreAllMocks(); await opening('closed'); });

describe('the tree', () => {
  it('raises its version at each change, and never for the same thing sent twice', async () => {
    const one = branch(), { v } = await tree();
    expect(await board().plant(BOARD, one)).toBe(true);
    expect(await board().plant(BOARD, one)).toBe(true);
    expect((await face()).v).toBe(v + 1);
    await board().moved(BOARD, one.id, 4, 50);
    await board().moved(BOARD, one.id, 4, 50);
    expect(await find(one.id)).toEqual({ ...one, last: 4, at: 50 });
    expect((await tree()).v).toBe(v + 2);
    await board().uproot(BOARD, one.id);
    await board().uproot(BOARD, one.id);
    expect([await find(one.id), (await face()).v]).toEqual([undefined, v + 3]);
  });
  it('is the same after the object slept', async () => {
    const one = branch({ last: 7 });
    await board().plant(BOARD, one);
    // The board opens its own conferences by its clock, which rings when it wants. The last of them is the File Library.
    for (let i = 0; i < 10 && !await find('c-library'); i++) await ring(board());
    const before = await tree();
    await evictDurableObject(board());
    expect(await tree()).toEqual(before);
  });
  it('never names a closed conference: neither the one that moved, nor the parent of an open one', async () => {
    const closed = newConf(), child = branch({ parent: closed });
    await board().plant(BOARD, child);
    await board().moved(BOARD, closed, 3, 9);
    expect((await find(child.id))?.parent).toBeNull();
    expect(JSON.stringify([await tree(), await face()])).not.toContain(closed);
  });
  it('gives the place of a conference inside another one, and cuts a long « About »', async () => {
    const top = branch({ about: 'word '.repeat(200) }), child = branch({ parent: top.id });
    await board().plant(BOARD, top); await board().plant(BOARD, child);
    expect((await find(child.id))?.parent).toBe(top.id);
    expect((await find(top.id))?.about).toMatch(/^word .{200,296} …$/);
  });
  it('holds the rooms, the main one first, and lets a room go', async () => {
    await board().room(BOARD, 'r-quiet', { id: 'r-quiet', name: 'A quiet one', about: '', here: 0 });
    await board().room(BOARD, 'r-main', { id: 'r-main', name: 'Public Chat', about: '', here: 2 });
    expect((await tree()).rooms.map((r) => [r.id, r.here])).toEqual([['r-main', 2], ['r-quiet', 0]]);
    await board().room(BOARD, 'r-quiet', null);
    expect((await tree()).rooms.map((r) => r.id)).toEqual(['r-main']);
  });
  it('starts above every version that anybody has seen, after a copy came back', async () => {
    const after = await runInDurableObject(board(), (object) => {
      (object as unknown as { opening(a: object): void }).opening({ sent: [], erased: [], highest: 9000 });
      return (object as Board).tree(BOARD) as Tree;
    });
    expect(after.v).toBe(9001);
  });
});

describe('the wrong caller', () => {
  it('another name gets nothing, and a lobby has no tree, no face and no settings', async () => {
    const lobby = env.BOARDS.getByName('lobby-00'), one = branch(), notices = { signUps: true, holdNew: false };
    const all = (at: typeof lobby, name: string) => [
      at.face(name), at.tree(name), at.settings(name), at.set(name, notices), at.plant(name, one),
      at.uproot(name, one.id), at.moved(name, one.id, 1, 1), at.room(name, 'r-xxxx', null), at.notice(name, 'n', 'x'),
    ];
    for (const answer of await Promise.all([...all(board(), 'lobby-00'), ...all(lobby, 'lobby-00'), ...all(lobby, BOARD)])) expect(answer).toEqual({ refused: 'NOT_FOUND' });
    expect(await lobby.hear(BOARD, { v: 1, moved: true, closed: [], notices: [], release: null })).toEqual({ refused: 'NOT_FOUND' });
    expect(await lobby.quit(BOARD, 'p_x', null)).toEqual({ refused: 'NOT_FOUND' });
  });
});

describe('the settings and the notice', () => {
  it('sign-ups are open only when the setting of the place and the switch of the console both say so', async () => {
    const say = async (how: 'open' | 'closed', signUps: boolean) => { await opening(how); await board().set(BOARD, { signUps, holdNew: false }); return (await face()).signUps; };
    expect([await say('closed', true), await say('closed', false), await say('open', false), await say('open', true)]).toEqual([false, false, false, true]);
    expect(await face()).toMatchObject({ name: env.BOARD, contact: env.CONTACT });
  });
  it('keeps the two switches, and refuses what is not one', async () => {
    expect(await board().set(BOARD, { signUps: true, holdNew: true })).toEqual({ signUps: true, holdNew: true });
    expect(isRefusal(await board().set(BOARD, { signUps: 'yes' } as never))).toBe(true);
    await evictDurableObject(board());
    expect(await board().settings(BOARD)).toEqual({ signUps: true, holdNew: true });
    expect((await face()).holdNew).toBe(true);
    await board().set(BOARD, { signUps: true, holdNew: false });
  });
  it('shows the last notice, takes the same one once, and an empty text takes it down', async () => {
    await board().notice(BOARD, 'one', 'The board sleeps tonight.');
    const first = (await face()).notice;
    await board().notice(BOARD, 'one', 'Something else');
    expect((await face()).notice).toEqual(first);
    expect(first).toMatchObject({ id: 'one', text: 'The board sleeps tonight.' });
    await scheduler.wait(5);
    await board().notice(BOARD, 'two', '');
    expect((await face()).notice).toBeNull();
  });
});

describe('the door of the tree', () => {
  it('gives a member every conference of the tree, and somebody with no account only those that a visitor may read', async () => {
    const seen = branch(), top = branch({ open: false, name: 'Members' }), child = branch({ parent: top.id });
    for (const one of [seen, top, child]) await board().plant(BOARD, one);
    const ids = async (who: { ask: typeof visitor.ask }) => {
      const { status, body } = await who.ask('GET /api/desk/board');
      expect(status).toBe(200);
      return new Map(body.conferences.map((c) => [c.id, c.parent]));
    };
    const a = await ids(await member('Ada Tree'));
    expect([a.has(seen.id), a.has(top.id), a.get(child.id)]).toEqual([true, true, top.id]);
    for (const who of [visitor, await member('Sam Tree', { standing: 'suspended' })]) {
      const v = await ids(who);
      expect([v.has(seen.id), v.has(top.id), v.get(child.id)]).toEqual([true, false, null]);
    }
  });
  it('1,000 readers at once make one question for the face and one for the tree, and 1,000 more make none', async () => {
    await board().plant(BOARD, branch());
    const faces = vi.spyOn(Board.prototype, 'face'), trees = vi.spyOn(Board.prototype, 'tree'), t0 = Date.now();
    const all = () => Promise.all(Array.from({ length: 1000 }, async () => (await visitor.ask('GET /api/desk/board')).status));
    expect(new Set(await all())).toEqual(new Set([200]));
    const first = Date.now() - t0;
    // A full computer takes more than a second to answer them all, and a new second is a new question.
    expect(faces.mock.calls.length).toBeLessThanOrEqual(1 + Math.floor(first / 1000));
    expect(trees.mock.calls.length).toBe(1);
    await all();
    console.info(`measure: 1,000 readers of the tree at once in ${first} ms, ${faces.mock.calls.length + trees.mock.calls.length} calls to the board; 2,000 in ${Date.now() - t0} ms`);
    expect(trees.mock.calls.length).toBe(1);
    expect(faces.mock.calls.length).toBeLessThanOrEqual(2 + Math.floor((Date.now() - t0) / 1000));
  });
  it('a page that heard a version never receives an older one', async () => {
    await visitor.ask('GET /api/desk/board');
    const one = branch();
    await board().plant(BOARD, one);
    const { v } = await face(), { body } = await visitor.ask('GET /api/desk/board', {}, { v });
    expect(body.v).toBeGreaterThanOrEqual(v);
    expect(body.conferences.some((c) => c.id === one.id)).toBe(true);
  });
  it('a version that nobody has yet costs the board a question a second at most, and becomes the name of no copy', async () => {
    const faces = vi.spyOn(Board.prototype, 'face'), t0 = Date.now(), { v } = await face();
    const all = await Promise.all(Array.from({ length: 300 }, () => visitor.ask('GET /api/desk/board', {}, { v: 999_999_999 })));
    expect(all.every((a) => a.status === 200 && a.body.v === v)).toBe(true);
    expect(faces.mock.calls.length).toBeLessThanOrEqual(3 + Math.ceil((Date.now() - t0) / 1000));
    expect(await caches.default.match(treeKey(999_999_999))).toBeUndefined();
  });
  it('holds 2,000 conferences, and draws them once for each version', async () => {
    await runInDurableObject(board(), (object, state) => {
      const add = "INSERT INTO branches (id, name, parent, about, icon, kind, open, last, at, place) VALUES (?, ?, NULL, 'What this one is about, in one sentence of a usual length.', 'news', 'talk', 1, 12, 1766000000000, 20)";
      state.storage.transactionSync(() => { for (let i = 0; i < 2000; i++) state.storage.sql.exec(add, `c-many${String(i).padStart(5, '0')}`, `Conference ${i}`); });
      const b = object as Board, cold = Date.now(); b.plant(BOARD, branch());
      const sql = vi.spyOn(state.storage.sql, 'exec'), t0 = Date.now();
      b.tree(BOARD); const ms = Date.now() - t0, reads = sql.mock.calls.filter(([q]) => String(q).includes('FROM branches')).length;
      for (let i = 0; i < 100; i++) b.tree(BOARD);
      expect(sql.mock.calls.filter(([q]) => String(q).includes('FROM branches')).length).toBe(reads);
      console.info(`measure: 2,000 conferences, ${JSON.stringify(b.tree(BOARD)).length} bytes of JSON, drawn in ${ms} ms (${t0 - cold} ms for the write)`);
      state.storage.sql.exec("DELETE FROM branches WHERE id LIKE 'c-many%'");
      b.plant(BOARD, branch());
    });
  });
});
