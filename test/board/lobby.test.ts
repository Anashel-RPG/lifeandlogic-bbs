import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { refuse } from '#hub-core/door/refusal';
import { BOARD, boardAt } from '../../workers/bbs/src/ask';
import { Board, type Face } from '../../workers/bbs/src/board/board';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import { leaveLobby, lobbies, lobbyAt, lobbyOf } from '../../workers/bbs/src/board/lobby';
import { PersonDesk } from '../../workers/bbs/src/desk/person';
import { env, HOST, member, visitor, type Member } from '../kit';
import { branch, ear, neighbours, newConf, seated, type Ear } from './play';

const board = () => boardAt(env), upgrade = { upgrade: 'websocket' };
const place = (conference: string, more = {}) => ({ conference, name: 'Closed', parent: null, last: 0, hidden: true, role: 'reader' as const, ...more });
const open = async (who: Member): Promise<Ear> => { const answer = await who.fetch('/api/lobby', { headers: upgrade }); expect(answer.status).toBe(101); return ear(answer); };
const told = (one: Ear, n = 1) => vi.waitFor(() => { expect(one.heard.length).toBeGreaterThanOrEqual(n); }, { timeout: 15_000, interval: 5 });
/** The last news has left, and a second has passed. */
const waiting = () => runInDurableObject(board(), (_, s) => [s.storage.kv.get<{ tree: number | null }>('bell')?.tree ?? null, s.storage.sql.exec('SELECT 1 FROM news').toArray().length]);
const quiet = async () => { await vi.waitFor(async () => { expect(await waiting()).toEqual([null, 0]); }, { timeout: 15_000 }); await scheduler.wait(1050); };
beforeEach(async () => { neighbours(); await board().face(BOARD); await quiet(); }, 30_000);
afterEach(() => vi.restoreAllMocks());
it('1,000 lines or fewer hear a word each second, and 20,000 every 20 seconds', async () => {
  for (const [crowd, wait] of [[0, 1000], [1000, 1000], [5000, 5000], [20_000, 20_000], [128_000, 20_000]] as const) {
    const due = await runInDurableObject(board(), (object, s) => {
      const last = Date.now();
      s.storage.kv.put('bell', { last, tree: null, crowd });
      (object as Board).plant(BOARD, branch());
      return s.storage.kv.get<{ tree: number }>('bell')!.tree - last;
    });
    expect(due).toBe(wait);
  }
  await runInDurableObject(board(), (_, s) => { s.storage.kv.put('bell', { last: 0, tree: null, crowd: 0 }); });
}, 30_000);

describe('the door of the lobby', () => {
  it('opens for a member, from our own page, and for nobody else', async () => {
    const a = await member('Ada Hall'), other = { ...upgrade, origin: 'https://evil.example' };
    expect((await a.fetch('/api/lobby', { headers: upgrade })).status).toBe(101);
    expect((await visitor.fetch('/api/lobby', { headers: upgrade })).status).toBe(401);
    expect((await a.fetch('/api/lobby', { headers: other })).status).toBe(403);
    expect((await a.fetch('/api/lobby')).status).toBe(400);
    for (const standing of ['new', 'suspended'] as const) expect((await (await member('Bo Hall', { standing })).fetch('/api/lobby', { headers: upgrade })).status).toBe(403);
  });
  it('takes nothing from the caller, and the object « board » holds no line', async () => {
    const a = await member('Ada Seat'), mine = newConf(), seat = JSON.stringify({ account: lobbyOf(env, a.num), person: a.num, rights: [mine], until: Date.now() + 60_000 });
    const one = ear(await a.fetch(`/api/lobby?closed=${mine}`, { headers: { ...upgrade, 'x-seat': seat } }));
    await board().moved(BOARD, mine, 1, 1);
    await board().plant(BOARD, branch());
    await told(one);
    expect(one.heard.filter((h) => h.closed)).toEqual([]);
    const direct = await board().fetch('https://object/line', { headers: { ...upgrade, 'x-seat': JSON.stringify({ account: BOARD, person: a.num, rights: [], until: Date.now() + 60_000 }) } });
    expect(direct.status).toBe(404);
  });
  it('the lines are shared by a print of the number, the same one for all the screens of a member', () => {
    const count = new Map<string, number>();
    for (let i = 0; i < 16_000; i++) { const l = lobbyOf(env, `p_${i.toString(36).padStart(32, 'x')}`); count.set(l, (count.get(l) ?? 0) + 1); }
    expect(lobbies(env)).toHaveLength(16);
    expect([...count.keys()].sort()).toEqual(lobbies(env));
    expect(Math.max(...count.values())).toBeLessThan(1500);
  });
});

describe('what a line hears', () => {
  it('a closed conference is named only to the lines that had a place in it at their opening', async () => {
    const closed = newConf(), a = await member('Ada Closed'), b = await member('Bo Open');
    vi.spyOn(PersonDesk.prototype, 'places').mockImplementation(function places(num) {
      return num === a.num ? [place(closed), place('c-seenbyall', { hidden: false }), place('c-lostplace', { role: 'none' })] : [];
    });
    const [one, two] = [await open(a), await open(b)];
    await board().moved(BOARD, closed, 5, 10);
    await told(one);
    await board().moved(BOARD, 'c-lostplace', 5, 10);
    await quiet();
    expect(one.heard.map((h) => [h.say, h.closed])).toEqual([['board', closed]]);
    // The word also says about how many hear it, so that 100,000 pages do not all ask in the same second.
    expect(one.heard[0]!.here).toBeGreaterThanOrEqual(lobbies(env).length);
    expect(two.heard).toEqual([]);
  }, 30_000);
  it('a burst of changes is told once a second at most, and the last word has the last version', async () => {
    const one = await seated('lobby-01', 'p_burst'), first = branch(), t0 = Date.now(), rings = new Set<number>();
    const look = async () => { const at = await runInDurableObject(board(), (_, s) => s.storage.kv.get<{ last: number }>('bell')?.last ?? 0); if (at >= t0) rings.add(at); };
    for (let i = 1; rings.size < 4 && Date.now() - t0 < 20_000; i++) { await board().plant(BOARD, { ...first, last: i }); await look(); await scheduler.wait(15); }
    await quiet(); await look();
    // The board's own clock: what the lines receive also has the delays of this computer.
    const at = [...rings], gaps = at.slice(1).map((t, i) => t - at[i]!);
    expect(one.heard.length).toBeGreaterThanOrEqual(3);
    expect(one.heard.length).toBeLessThanOrEqual(1 + Math.ceil((at.at(-1)! - t0) / 1000));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1000);
    expect(one.heard.at(-1)?.v).toBe(((await board().face(BOARD)) as Face).v);
  }, 30_000);
  it('people who come and go in a room wait for a calm moment', async () => {
    const room = { id: 'r-calm', name: 'Calm', about: '', here: 0 };
    await board().room(BOARD, room.id, room);
    await quiet();
    await board().room(BOARD, room.id, { ...room, here: 1 });
    const due = await runInDurableObject(board(), (_, s) => { const b = s.storage.kv.get<{ last: number; tree: number }>('bell')!; return b.tree - b.last; });
    expect(due).toBeGreaterThanOrEqual(10_000);
    await board().plant(BOARD, branch());
    expect(await runInDurableObject(board(), (_, s) => s.storage.kv.get<{ tree: number }>('bell')!.tree - Date.now())).toBeLessThanOrEqual(1000);
  }, 30_000);
  it('with many lines, the word comes less often, and a notice does not wait', async () => {
    await runInDurableObject(board(), (_, s) => { s.storage.kv.put('bell', { last: Date.now(), tree: null, crowd: 128_000 }); });
    await board().plant(BOARD, branch());
    expect(await runInDurableObject(board(), (_, s) => { const b = s.storage.kv.get<{ last: number; tree: number }>('bell')!; return b.tree - b.last; })).toBe(20_000);
    const one = await seated('lobby-02', 'p_notice'), t0 = Date.now();
    await board().notice(BOARD, 'n-crowd', 'A notice for everybody.');
    await told(one);
    expect(Date.now() - t0).toBeLessThan(10_000);
    expect(one.heard[0]).toMatchObject({ say: 'notice', id: 'n-crowd' });
    await runInDurableObject(board(), (_, s) => { s.storage.kv.put('bell', { last: 0, tree: null, crowd: 0 }); });
  }, 30_000);
  it('the word of a notice waits until no older copy of the face serves, and holds back no other news', async () => {
    const a = await member('Ada Notice'), one = await open(a), text = 'The board rests at midnight.';
    const shown = async () => (await a.ask('GET /api/hello')).body.board.notice?.text;
    await forgetCopies();
    expect(await shown()).not.toBe(text);
    await board().notice(BOARD, 'n-copied', text);
    await board().plant(BOARD, branch());
    await told(one);
    expect(one.heard.map((h) => h.say)).toEqual(['board']);
    await told(one, 2);
    expect(one.heard[1]).toMatchObject({ say: 'notice', id: 'n-copied' });
    expect(await shown()).toBe(text);
  }, 30_000);
  it('a new release is told once, and a return to an older one is not', async () => {
    const one = await seated('lobby-04', 'p_release');
    await runInDurableObject(board(), (object, s) => { s.storage.kv.put('release', 0); (object as Board).face(BOARD); (object as Board).face(BOARD); });
    await told(one);
    await quiet();
    await runInDurableObject(board(), (object, s) => { s.storage.kv.put('release', 99); (object as Board).face(BOARD); });
    await quiet();
    // Sixteen lobbies, and as many lines in each as here: a member of another test may sit in this one.
    const here = 100 * Math.ceil(16 * await runInDurableObject(lobbyAt(env, 'lobby-04'), (_, s) => s.getWebSockets('line').length) / 100);
    expect(one.heard).toEqual([expect.objectContaining({ say: 'release', here })]);
  }, 30_000);
  it('a lobby that does not answer makes nobody wait, and hears later what it missed', async () => {
    const closed = newConf(), sick = await seated('lobby-05', 'p_sick', [closed]), well = await seated('lobby-06', 'p_well');
    const real = Board.prototype.hear;
    const hear = vi.spyOn(Board.prototype, 'hear').mockImplementation(function hear(this: Board, lobby, news) { return lobby === 'lobby-05' ? refuse('TRY_AGAIN') : real.call(this, lobby, news); });
    await board().plant(BOARD, branch());
    await told(well);
    expect(sick.heard).toEqual([]);
    hear.mockRestore();
    const owed = () => runInDurableObject(board(), (_, s) => s.storage.sql.exec("SELECT target FROM owed WHERE kind = 'board:hear'").toArray());
    await vi.waitFor(async () => { expect(await owed()).toEqual([{ target: 'lobby-05' }]); });
    await vi.waitFor(async () => {
      await runInDurableObject(board(), (object, s) => {
        s.storage.sql.exec("UPDATE owed SET next = 0, tries = 0 WHERE kind = 'board:hear'");
        (object as unknown as { wakeFor(j: string): void }).wakeFor('outbox');
      });
      expect(sick.heard.map((h) => h.closed)).toContain(closed);
    }, { timeout: 5000, interval: 200 });
  }, 30_000);
});

describe('a line that must end', () => {
  it('closes for one session, then for the whole member, and never for a neighbour', async () => {
    const a = 'p_leaver', lobby = lobbyOf(env, a);
    const one = await seated(lobby, a, [], '1'.repeat(64)), two = await seated(lobby, a, [], '2'.repeat(64)), other = await seated(lobby, 'p_leaver2', [], '1'.repeat(64));
    await leaveLobby(env, a, '1'.repeat(64));
    await vi.waitFor(() => expect(one.closed).toEqual([4401]));
    expect([two.closed, other.closed]).toEqual([[], []]);
    await leaveLobby(env, a); await leaveLobby(env, a);
    await vi.waitFor(() => expect(two.closed).toEqual([4401]));
    expect(other.closed).toEqual([]);
  });
  it('lives no longer than its session, and 12 hours at most', async () => {
    const a = await member('Ada Ends');
    await open(a);
    const until = await runInDurableObject(lobbyAt(env, lobbyOf(env, a.num)), (_, s) =>
      s.getWebSockets(`line:${a.num}`).map((l) => (l.deserializeAttachment() as { until: number }).until - Date.now()));
    expect(until[0]).toBeLessThanOrEqual(12 * 3_600_000);
    expect(until[0]).toBeGreaterThan(11 * 3_600_000);
  });
});

describe('1,000 lines on one lobby', () => {
  it('hear a word in less than a second, while the board and the lobby sleep between two words', async () => {
    const lobby = 'lobby-09', closed = newConf();
    const all: Ear[] = [];
    for (let i = 0; i < 1000; i += 50) all.push(...await Promise.all(Array.from({ length: 50 }, (_, j) => seated(lobby, `p_many${i + j}`, i + j === 7 ? [closed] : []))));
    const spent: number[] = [];
    // This computer runs other work at the same time, and a pause of its own is not a pause of the board. Two turns at least, five at most, and one must be under a second.
    for (let turn = 1; turn <= 2 || (turn <= 5 && Math.min(...spent) >= 1000); turn++) {
      await quiet();
      // An object with a clock running, or with work in the air, cannot be put to sleep.
      await evictDurableObject(lobbyAt(env, lobby)); await evictDurableObject(board());
      const t0 = Date.now();
      await board().plant(BOARD, branch());
      await vi.waitFor(() => { expect(all.every((e) => e.heard.length === turn)).toBe(true); }, { timeout: 15_000, interval: 5 });
      spent.push(Date.now() - t0);
    }
    console.info(`measure: 1,000 lines on one lobby heard a change ${spent.join(', ')} ms after it, each time from a board and a lobby asleep`);
    expect(Math.min(...spent)).toBeLessThan(1000);
    await quiet();
    expect(all[7]!.heard.some((h) => h.closed), 'nothing moved yet in the closed conference').toBe(false);
    await board().moved(BOARD, closed, 2, 2);
    await told(all[7]!, spent.length + 1);
    expect(all.filter((e) => e.heard.some((h) => h.closed)).length).toBe(1);
  }, 120_000);
});
