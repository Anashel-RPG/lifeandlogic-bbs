// follows: proof, need, vault
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alarmNow, cut, holdAfter, holdClock, letGo } from '#hub-core/check/cut';
import { Conference, Desk, Directory, Index, Person, Room } from '../../workers/bbs/src/index';
import { PersonFiles } from '../../workers/bbs/src/files/person';
import { RECEIPT } from '../../workers/bbs/src/leave/receipt';
import { BOARD, boardAt, directoryAt, personAt } from '../../workers/bbs/src/ask';
import { DAY, env, HOUR, member, visitor } from '../kit';
import { gone, home, inside, leaves, quiet, receiptOf, ringUntil, traced } from './play';

type Forget = (at: string, who: string) => { gone: number; more: boolean } | { refused: 'NOT_FOUND' | 'TRY_AGAIN' };
/** Every neighbour is played: it answers what the test says, and its calls are kept. */
function neighbours(answer: (cls: string, id: string, turn: number) => ReturnType<Forget> = () => ({ gone: 0, more: false })) {
  const calls: { cls: string; id: string; who: string; at: number }[] = [];
  for (const [name, cls] of Object.entries({ Conference, Room, Directory, Index, Desk })) vi.spyOn(cls.prototype as unknown as { forget: Forget }, 'forget').mockImplementation((id, who) => {
    calls.push({ cls: name, id, who, at: Date.now() });
    return answer(name, id, calls.filter((c) => c.cls === name && c.id === id).length);
  });
  return calls;
}
type Letter = { letter: (name: string, values: Record<string, string>, key: string) => Promise<'sent' | 'later'> };
const lastLetter = () => vi.spyOn(Person.prototype as unknown as Letter, 'letter').mockResolvedValue('sent');

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 }); // many rings, on a computer that is busy
beforeEach(() => { holdClock(); quiet(); lastLetter(); });
afterEach(letGo);

describe('the door of the end', () => {
  it('asks for the name of the account, and nothing happens before it is right', async () => {
    neighbours();
    const a = await member('Ada Harbour');
    for (const sure of ['', 'ada harbour', 'Ada', 'yes']) expect((await a.ask('POST /api/leave', {}, { sure })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'sure' });
    expect((await a.ask('GET /api/export')).status).toBe(200);
    expect((await a.ask('POST /api/leave', {}, { sure: ' Ada Harbour ' })).body.number).toMatch(new RegExp(`^${RECEIPT.source}$`));
  });

  it('opens for its own member alone, signed in for less than 12 hours, a suspended one too', async () => {
    neighbours();
    const a = await member('Ada Late'), b = await member('Bo Shut', { standing: 'suspended', why: 'spam', until: null });
    expect((await visitor.ask('POST /api/leave', {}, { sure: 'Ada Late' })).status).toBe(401);
    expect((await b.ask('POST /api/leave', {}, { sure: 'Ada Late' })).status).toBe(400);
    expect((await b.ask('POST /api/leave', {}, { sure: 'Bo Shut' })).status).toBe(200);
    vi.setSystemTime(Date.now() + 12 * HOUR);
    expect(await a.ask('POST /api/leave', {}, { sure: 'Ada Late' })).toMatchObject({ status: 403, body: { why: 'recent' } });
    expect((await a.ask('GET /api/export')).status).toBe(200);
  });

  it('ends every session in the same moment, and no method answers for this member any more', async () => {
    neighbours();
    const a = await member('Ada Gone');
    await inside(a.num, (_, person) => { (person as unknown as { sessions: { open(id: string, device: string): void } }).sessions.open('b'.repeat(64), 'A phone'); });
    const heard: string[] = [], line = await inside(a.num, (_, person) => {
      const seat = { account: a.num, person: 'b'.repeat(64), rights: ['member'], until: Date.now() + DAY }, { webSocket } = person.fetch(new Request('https://object/line?at=',
        { headers: { upgrade: 'websocket', 'x-seat': JSON.stringify(seat) } }));
      const said = { code: 0 };
      webSocket!.addEventListener('message', ({ data }) => heard.push(String(data)));
      webSocket!.addEventListener('close', ({ code }) => { said.code = code; });
      webSocket!.accept();
      return said;
    });
    await a.ask('POST /api/leave', {}, { sure: a.name });
    await vi.waitFor(() => { expect([line.code, heard]).toEqual([4401, [JSON.stringify({ say: 'over', why: 'deleted' })]]); });
    expect((await a.ask('GET /api/export')).status).toBe(401);
    expect(await inside(a.num, (s) => [s.sql.exec('SELECT * FROM sessions').toArray(), s.kv.get(`erasing:${a.num}`) !== undefined])).toEqual([[], true]);
    expect(await personAt(env, a.num).went(a.num, 'person', 'x')).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await personAt(env, a.num).askCopy(a.num)).toMatchObject({ refused: 'NOT_FOUND' });
  });
});

describe('the end that the operator decides', () => {
  const seat = { standing: 'suspended', why: 'under 16', until: null } as const;
  it('is the same end, whatever the hour of the last sign-in: the letter, the receipt and the second visit', async () => {
    neighbours();
    const sent = lastLetter(), a = await member('Ada Young', seat);
    vi.setSystemTime(Date.now() + 40 * HOUR);
    const { number } = await personAt(env, a.num).endSuspended(a.num, 'under 16') as { number: string };
    expect((await a.ask('GET /api/export')).status).toBe(401);
    await ringUntil(a.num, async () => (await receiptOf(number))?.ended != null);
    const last = await gone(a, number);
    expect(last.stores.filter((s) => s.left || !s.visited)).toEqual([]);
    // The last letter says who ended the account and why, so that nobody believes that a stranger did it.
    expect(sent.mock.calls.map(([name, values]) => [name, values['reason']])).toEqual([['erased', 'under 16']]);
  });
  it('is for a suspended member alone, and once', async () => {
    neighbours();
    const a = await member('Ada Member'), b = await member('Bo Young', seat);
    expect(await personAt(env, a.num).endSuspended(a.num)).toEqual({ refused: 'CHANGED', why: 'standing' });
    expect((await a.ask('GET /api/export')).status).toBe(200);
    expect(await personAt(env, b.num).endSuspended(a.num)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await personAt(env, b.num).endSuspended(b.num)).toHaveProperty('number');
    expect(await personAt(env, b.num).endSuspended(b.num)).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('is out of reach of every ordinary session: only the operator’s door names it, and that door is closed to members', async () => {
    neighbours();
    const end = vi.spyOn(Person.prototype, 'endSuspended'), a = await member('Ada Asks'), b = await member('Bo Shut', seat);
    const input = { act: 'erase', why: 'under 16', sure: true } as never;
    for (const one of [a, b, visitor]) for (const id of [a.num, b.num]) expect((await one.ask('POST /api/ops/members/:id', { id }, input)).status).toBe(401);
    vi.setSystemTime(Date.now() + 13 * HOUR);
    for (const extra of [{}, { act: 'erase' }, { suspended: true }]) expect((await b.ask('POST /api/leave', {}, { sure: b.name, ...extra })).status).toBe(403);
    expect(end).not.toHaveBeenCalled();
    const code = import.meta.glob(['../../workers/bbs/src/**/*.ts'], { eager: true, query: '?raw', import: 'default' });
    const names = Object.entries(code).filter(([, text]) => text.includes('endSuspended(')).map(([path]) => path.replace(/.*\/src\//, ''));
    expect(names.filter((path) => !path.startsWith('ops/'))).toEqual(['leave/person.ts']);
  });
});

describe('the browser that ends the account', () => {
  it('loses its cookie in the same answer, and keeps it when the answer is no', async () => {
    neighbours();
    const a = await member('Ada Cookie'), end = (sure: string): Promise<Response> =>
      a.fetch('/api/leave', { method: 'POST', body: JSON.stringify({ sure }), headers: { 'content-type': 'application/json' } });
    const no = await end('Somebody'), yes = await end(a.name);
    expect([no.status, no.headers.get('set-cookie')]).toEqual([400, null]);
    expect([yes.status, yes.headers.get('cache-control')]).toEqual([200, 'private, no-store']);
    expect(yes.headers.get('set-cookie')).toMatch(/^__Host-session=; Max-Age=0; /);
    expect(await yes.json()).toHaveProperty('number');
  });
});

describe('the receipt', () => {
  it('is there at once, says nothing of anybody, and is found by its number alone', async () => {
    neighbours();
    const a = await member('Ada Receipt'), { number } = (await a.ask('POST /api/leave', {}, { sure: a.name })).body, paper = await receiptOf(number);
    expect(paper).toMatchObject({ number, ended: null });
    // Nobody has answered yet, so nothing is said of what is left.
    expect(paper!.stores.filter((s) => s.visited !== null || s.left !== null)).toEqual([]);
    const text = await (await env.FILES.get(`receipts/${number}.json`))!.text();
    expect(text).not.toContain(a.num);
    expect(text).not.toContain('Ada');
    for (const wrong of ['', 'x', number.toLowerCase(), `${number}A`, 'AAAA-AAAA-AAAA-AAAA', '..%2Fexports'])
      expect((await visitor.fetch(`/api/receipts/${encodeURIComponent(wrong) || 'x'}`)).status, wrong).toBe(404);
  });

  it('lists every store as visited within ten minutes, then the second visit a day later', async () => {
    const calls = neighbours((cls, _id, turn) => ({ gone: cls === 'Conference' && turn === 1 ? 3 : 0, more: false }));
    const a = await member('Ada Rounds'), b = await member('Bo Friend');
    await traced(a.num, ['conference', 'c-aaaa'], ['conference', 'c-bbbb'], ['room', 'r-aaaa'], ['person', b.num], ['person', a.num]);
    const first = await leaves(a);
    expect(first.stores.length).toBeGreaterThanOrEqual(10);
    expect(first.stores.filter((s) => !s.visited || !s.again || s.left)).toEqual([]);
    expect(first.ended! - first.asked).toBeLessThan(600_000);
    expect(first.stores.find((s) => s.store === 'conferences')!.removed).toBe(6);
    expect(first.stays.map((s) => s.what)).toContain('sealed-for-the-law');
    expect(first.stays.map((s) => s.what)).toContain('visit-list');
    expect(calls.filter((c) => c.who !== a.num)).toEqual([]);
    const last = await gone(a, first.number);
    expect(last.ended).toBe(first.ended);
    expect(last.stores.filter((s) => s.left || s.visited! < first.ended! + 23 * HOUR).map((s) => s.store)).toEqual([]);
    expect(last.stays.map((s) => s.what)).not.toContain('visit-list');
  });

  it('leaves nothing in the object after the first round but what the second one needs, and nothing at all after it', async () => {
    neighbours();
    const a = await member('Ada Inside');
    await traced(a.num, ['conference', 'c-aaaa']);
    await inside(a.num, (s) => { s.kv.put('settings', { look: 'office' }); s.sql.exec("INSERT INTO copy_files (id, key, name, type, print, size) VALUES ('1', 'k', 'secret.png', 'png', 'p', 1)"); });
    const { number } = await leaves(a);
    const kept = (): Promise<[string[], Record<string, number>]> => inside(a.num, (s) => [Array.from(s.kv.list(), ([k]) => k).filter((k) => !/^(steps|due|copied|erased:|erasing:)/.test(k)),
      Object.fromEntries(s.sql.exec<{ name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf%' ESCAPE '\\'
        AND name NOT LIKE 'sqlite%' AND name NOT GLOB '*_words_*'`).toArray()
        .map(({ name }) => [name, s.sql.exec(`SELECT * FROM "${name}"`).toArray().length] as const).filter(([, n]) => n))]);
    expect(await kept()).toEqual([['leaving'], { traces: 1 }]);
    await gone(a, number);
    expect(await kept()).toEqual([[], {}]);
  });
});

describe('the visits', () => {
  it('goes on when one place is silent, and does not say « ended » before', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let silent = true;
    neighbours((cls) => (['Index', 'Conference'].includes(cls) && silent ? { refused: 'TRY_AGAIN' } : { gone: 0, more: false }));
    const a = await member('Ada Silent');
    await traced(a.num, ['conference', 'c-silent']);
    const { number } = (await a.ask('POST /api/leave', {}, { sure: a.name })).body, from = Date.now();
    while (Date.now() < from + HOUR) await alarmNow<Person>(home(a.num));
    const during = (await receiptOf(number))!;
    expect(during.ended).toBeNull();
    expect(during.stores.filter((s) => !s.visited).map((s) => [s.store, s.left]).sort()).toEqual([['conferences', null], ['words', null]]);
    silent = false;
    await ringUntil(a.num, async () => (await receiptOf(number))!.ended !== null);
    await gone(a, number);
  });

  it('is held back by no silent neighbour: the name leaves every other one at once, and the MailBox of the account too', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    neighbours();
    let silent = true;
    const a = await member('Ada Between'), others = await Promise.all(Array.from({ length: 14 }, (_, i) => member(`Neighbour ${i}`))), nums = others.map((one) => one.num).sort(),
      mute = [nums[0], nums[7]];
    const heard: string[] = [], real = Person.prototype.forget;
    vi.spyOn(Person.prototype, 'forget').mockImplementation(function (this: Person, num, who) {
      if (silent && mute.includes(num)) return { refused: 'TRY_AGAIN' };
      heard.push(num);
      return real.call(this, num, who);
    });
    await traced(a.num, ...nums.map((num) => ['person', num] as const));
    await inside(a.num, (s) => { s.kv.put('settings', { look: 'office' }); });
    const { number } = (await a.ask('POST /api/leave', {}, { sure: a.name })).body, from = Date.now();
    while (Date.now() < from + 10 * 60_000) await alarmNow<Person>(home(a.num));
    expect([...new Set(heard)].sort()).toEqual(nums.filter((num) => !mute.includes(num)));
    expect(await inside(a.num, (s) => [s.kv.get('settings'), s.kv.get('facts')])).toEqual([undefined, undefined]);
    const during = (await receiptOf(number))!;
    expect([during.ended, during.stores.filter((s) => s.left !== 0).map((s) => [s.store, s.left, s.visited])]).toEqual([null, [['people', null, null]]]);
    // Only the silent ones are asked again.
    heard.length = 0; silent = false;
    await ringUntil(a.num, async () => (await receiptOf(number))!.ended !== null);
    expect(heard.sort()).toEqual(mute);
    expect((await receiptOf(number))!.stores.filter((s) => s.left !== 0)).toEqual([]);
    await gone(a, number);
    expect([...new Set(heard)].sort()).toEqual(nums);
  });

  it('takes a big place page by page, and passes over a place that is gone', async () => {
    neighbours((cls, id, turn) => (id === 'c-gone' ? { refused: 'NOT_FOUND' } : cls === 'Conference' && turn < 4 ? { gone: 100, more: true } : { gone: 0, more: false }));
    const a = await member('Ada Pages');
    await traced(a.num, ['conference', 'c-gone'], ['conference', 'c-long']);
    expect((await leaves(a)).stores.find((s) => s.store === 'conferences')).toMatchObject({ removed: 300, left: 0 });
  });

  it('visits each conference, however many there are', async () => {
    const calls = neighbours(), a = await member('Ada Many'), all = Array.from({ length: 20 }, (_, i) => `c-many${String(i).padStart(4, '0')}`);
    await traced(a.num, ...all.map((id) => ['conference', id] as const));
    await leaves(a);
    expect(calls.filter((c) => c.cls === 'Conference').map((c) => c.id).sort()).toEqual(all);
  });

  it('goes on after a stop in the middle', async () => {
    neighbours();
    const a = await member('Ada Stopped');
    await env.FILES.put(`exports/${a.num}/one/1`, 'a piece');
    const { number } = (await a.ask('POST /api/leave', {}, { sure: a.name })).body, answer = holdAfter(env.FILES, 'delete');
    await cut(alarmNow<Person>(home(a.num)), answer.holding);
    answer.release(); vi.restoreAllMocks(); quiet(); lastLetter(); neighbours();
    await ringUntil(a.num, async () => (await receiptOf(number))!.ended !== null);
    expect((await env.FILES.list({ prefix: `exports/${a.num}/` })).objects).toEqual([]);
    await gone(a, number);
  });

  it('comes back a day later for what was on its way, then once more', async () => {
    neighbours();
    const a = await member('Ada Way'), { number } = await leaves(a), piece = `exports/${a.num}/late/1`;
    await env.FILES.put(piece, 'it was on its way');
    const last = await gone(a, number);
    expect(await env.FILES.head(piece)).toBeNull();
    const { removed, visited } = last.stores.find((s) => s.store === 'exports')!;
    expect(removed).toBe(1);
    expect(visited! - last.ended!).toBeGreaterThan(47 * HOUR); // the visit that found something is followed by another one
  });

  it('stops the copy that was being made', async () => {
    neighbours();
    const a = await member('Ada Both');
    await a.ask('POST /api/export');
    const put = vi.spyOn(env.FILES, 'put'), { number } = await leaves(a);
    await gone(a, number);
    const written = put.mock.calls.map(([key]) => key.split('/')[0]);
    expect([written.includes('receipts'), written.includes('exports')]).toEqual([true, false]);
    expect((await env.FILES.list({ prefix: `exports/${a.num}/` })).objects).toEqual([]);
  });

  it('takes the name of somebody who left out of what another member keeps, and that one stays whole', async () => {
    neighbours();
    const page = PersonFiles.prototype as unknown as { drops: (who: string) => { gone: number; more: boolean } };
    const drops = vi.spyOn(page, 'drops').mockReturnValueOnce({ gone: 2, more: true }).mockReturnValue({ gone: 0, more: false });
    const a = await member('Ada Named'), b = await member('Bo Keeps');
    await traced(a.num, ['person', b.num]);
    expect((await leaves(a)).stores.find((s) => s.store === 'people')!.removed).toBe(2);
    expect(drops).toHaveBeenCalledWith(a.num);
    expect((await b.ask('GET /api/export')).status).toBe(200);
  });
});

describe('the last letter', () => {
  it('leaves once, while the address is there, with the number of the receipt', async () => {
    neighbours();
    const there: boolean[] = [], a = await member('Ada Letter');
    const sent = lastLetter().mockImplementation(function (this: Person) { there.push((this as unknown as { facts: unknown }).facts !== null); return Promise.resolve('sent'); });
    const { number } = await leaves(a);
    await gone(a, number);
    expect(sent.mock.calls).toEqual([['deleted', { number, receipt: `https://bbs.example.com/#open=receipt&number=${number}` }, `deleted:${number}`]]);
    expect(there).toEqual([true]);
  });

  it('waits when the mail service is silent, and the address leaves after a day whatever happens', async () => {
    let silent = false;
    neighbours((cls) => (cls === 'Index' && silent ? { refused: 'TRY_AGAIN' } : { gone: 0, more: false }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    lastLetter().mockResolvedValue('later');
    const a = await member('Ada Waits'), first = await leaves(a), names = (): Promise<unknown> => inside(a.num, (s) => s.kv.get('facts'));
    expect(first.stores.filter((s) => s.left).map((s) => s.store)).toEqual(['account']);
    expect(await names()).toBeDefined();
    silent = true; // the second visit goes on for days, and the address waits for nothing
    await ringUntil(a.num, async () => (await receiptOf(first.number))!.stores.every((s) => !s.left), 400);
    expect(Date.now() - first.asked).toBeLessThan(DAY + 2 * HOUR);
    expect(await names()).toBeUndefined();
  });

  it('is not sent to somebody who never chose a name, whose account ends by itself', async () => {
    neighbours();
    const sent = lastLetter(), a = await member('', { standing: 'new' });
    await inside(a.num, (_, person) => { (person as unknown as { finish(): void }).finish(); });
    await ringUntil(a.num, () => inside(a.num, (s) => s.kv.get(`erased:${a.num}`) !== undefined));
    expect(sent).not.toHaveBeenCalled();
  });
});

describe('after an older state came back', () => {
  it('asks every place that the board can name, because what came after the copy is not in the list of the member any more', async () => {
    const calls = neighbours((cls, _id, turn) => (turn === 1 && (cls === 'Conference' || cls === 'Room') ? { gone: 1, more: false } : { gone: 0, more: false }));
    const a = await member('Ada Loaded'), b = await member('Bo Met'), c = await member('Cy Never Loaded'), board = boardAt(env), hears = vi.spyOn(Person.prototype, 'forget');
    for (const id of ['c-after-1', 'c-after-2']) await board.plant(BOARD, { id, name: id, about: '', parent: null, icon: 'talk', kind: 'talk', open: true, last: 0, at: 0, order: 0 } as never);
    await board.room(BOARD, 'r-after-1', { id: 'r-after-1', name: 'Quay', about: '', here: 0 } as never);
    for (const one of [a, b, c]) await directoryAt(env).claim('directory', one.num, one.name);
    await inside(a.num, (_, person) => { (person as unknown as { opening(o: object): void }).opening({ sent: [], erased: [], highest: null }); });
    // Neither of the two people is in a list of A or of C.
    const asked = (cls: string, who: string): string[] => [...new Set(calls.filter((one) => one.cls === cls && one.who === who).map((one) => one.id))].sort();
    const first = await leaves(a), met = (): string[] => hears.mock.calls.filter(([, who]) => who === a.num).map(([num]) => num);
    expect(asked('Conference', a.num)).toEqual(expect.arrayContaining(['c-after-1', 'c-after-2']));
    expect(asked('Room', a.num)).toContain('r-after-1');
    expect(met()).toEqual(expect.arrayContaining([b.num, c.num]));
    expect(met()).not.toContain(a.num);
    expect(first.stores.filter((s) => s.left !== 0)).toEqual([]);
    // An object that never came back asks its own list, and nobody else.
    await leaves(c);
    expect([asked('Conference', c.num), asked('Room', c.num)]).toEqual([[], []]);
    await gone(a, first.number);
  });
  it('erases again whoever left since then', async () => {
    const calls = neighbours(), sent = lastLetter(), a = await member('Ada Back'), b = await member('Bo Back');
    const drops = vi.spyOn(PersonFiles.prototype as unknown as { drops: (who: string) => { gone: number; more: boolean } }, 'drops');
    const opening = (num: string, erased: string[]): Promise<void> => inside(num, (_, person) => { (person as unknown as { opening(o: object): void }).opening({ sent: [], erased, highest: null }); });
    await opening(b.num, [a.num]);
    expect(drops).toHaveBeenCalledWith(a.num);
    expect((await b.ask('GET /api/export')).status).toBe(200);
    await opening(a.num, [a.num]);
    expect((await a.ask('GET /api/export')).status).toBe(401);
    await ringUntil(a.num, () => inside(a.num, (s) => s.kv.get(`erased:${a.num}`) !== undefined));
    expect(calls.some((c) => c.cls === 'Directory' && c.who === a.num)).toBe(true);
    expect(sent).not.toHaveBeenCalled();
  });
});
