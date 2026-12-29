// follows: proof, door, edge
import { createExecutionContext, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alarmNow, holdClock, letGo } from '#hub-core/check/cut';
import { insideObject } from '#hub-core/check/kept';
import { knock } from '#hub-core/check/knock';
import register from '../../workers/bbs/stores.txt?raw';
import { unbar } from '../../workers/bbs/src/sign/barred';
import { lettersToday, mayStart, placeOf } from '../../workers/bbs/src/sign/counts';
import { faceOf } from '../../workers/bbs/src/sign/enter';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import { Access, Board, door, Person } from '../../workers/bbs/src/index';
import { call, DAY, env, HOST, HOUR, member, visitor } from '../kit';
import { arrive, browser, deliver, home, lettersTo, linkFor, MINUTE, neighbours, network, numOf, rows, someone, type Browser } from './help';

vi.setConfig({ testTimeout: 60_000 });
let names: ReturnType<typeof neighbours>;
beforeEach(() => { holdClock(); names = neighbours(); for (const how of ['log', 'error', 'warn'] as const) vi.spyOn(console, how).mockImplementation(() => undefined); });
afterEach(() => { letGo(); Object.assign(env, { OPENING: 'closed', INVITED: '' }); });
const later = (ms: number): void => void vi.setSystemTime(Date.now() + ms);
const kept = <T>(num: string, key: string): Promise<T | undefined> => runInDurableObject(home(num)(), (_, { storage }) => storage.kv.get<T>(key));
const ownLines = new Set(['/api/hello', '/sign-in/ask', '/sign-in', '/api/join', '/api/sign-out', '/api/sessions', '/api/sessions/end', '/api/line']);

/** A page that is open: what its line hears, and the code that closed it. */
async function open(who: Browser, path = '/api/line'): Promise<{ heard: string[]; closed: () => number | null }> {
  const cookie = [...who.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const answer = await call(new Request(HOST + path, { headers: { upgrade: 'websocket', origin: HOST, cookie } })), line = answer.webSocket, heard: string[] = [];
  if (!line) throw new Error(`no line: ${answer.status}`);
  let code: number | null = null;
  line.addEventListener('message', ({ data }) => heard.push(String(data)));
  line.addEventListener('close', (e) => { code = e.code; });
  line.accept();
  return { heard, closed: () => code };
}
async function twoDevices(name: string) {
  const { who: computer, num, address } = await arrive(name), phone = browser(undefined, 'Mozilla/5.0 (Linux; Mobile)');
  later(2 * MINUTE);
  await phone.click(await linkFor(phone, address));
  return { computer, phone, num, address };
}
interface Row { id: string; device: string; here: boolean }
const status = async (who: Browser) => (await who.go('/api/sessions')).json<{ rows: Row[] }>();

describe('the ways in', () => {
  it('open for the right caller only: no session, a forged one, no right, another website, a secret that is missing', async () => {
    const good = await member('Ada Lark'), weak = await member('', { standing: 'new' });
    const person = { good: { cookie: good.cookie }, weak: { cookie: weak.cookie }, forged: { cookie: `${good.cookie.slice(0, -3)}AAA` } };
    const mine = door.table.filter((line) => ownLines.has(line.path) && !('method' in line && line.path === '/sign-in' && line.method === 'GET'));
    const self = mine.filter((line) => 'right' in line && line.right === 'self');
    expect(mine).toHaveLength(ownLines.size);
    const at = { fetch: (request: Request, e: typeof env) => call(request, e, createExecutionContext()), env, optional: ['SESSION_SECRET_2'] };
    expect(await knock({ ...door, table: mine.filter((line) => !self.includes(line)) }, { ...at, callers: { person } })).toBeGreaterThan(50);
    // A session with no name may join and leave, so the weak caller of these two lines is nobody.
    expect(await knock({ ...door, table: self }, { ...at, callers: { person: { ...person, weak: 'nobody' } } })).toBeGreaterThan(20);
  });

  it('gives nothing of a member to the number of another', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron'), object = home(a.num)();
    const asks = [object.me(b.num, 'x'), object.status(b.num, 'x'), object.endSessions(b.num, 'x', 'others'), object.standing(b.num, 'suspended', 'x'),
      object.card(b.num), object.sendLetter(b.num, 'k', 'welcome', {}), object.bar(b.num, true)];
    for (const one of await Promise.all(asks)) expect(one).toEqual({ refused: 'NOT_FOUND' });
    expect((await a.ask('GET /api/sessions')).status).toBe(200);
  });

  it('shows a visitor the board and nobody else', async () => {
    const { body } = await visitor.ask('GET /api/hello');
    expect(body).toMatchObject({ me: null, board: { name: 'A board', signUps: true } });
    expect(Object.keys(body.board).sort()).toEqual(['contact', 'name', 'notice', 'portal', 'signUps']);
  });
  it('says the Discord server of the settings, and an address without https is no address', async () => {
    const told = async (DISCORD: string) => (await faceOf(createExecutionContext(), { ...env, DISCORD } as typeof env)).discord;
    expect([await told('https://chat.example.com/invite'), await told(''), await told('javascript:alert(1)')]).toEqual(['https://chat.example.com/invite', undefined, undefined]);
  });
});

describe('two devices', () => {
  it('signs the phone out from the computer: the phone hears it at once and is closed, and the computer stays', async () => {
    const { computer, phone, num } = await twoDevices('Cy Marten'), [far, near] = [await open(phone), await open(computer)];
    const { rows: all } = await status(computer);
    expect(all.map((one) => [one.device, one.here]).sort()).toEqual([['A computer', true], ['A phone', false]]);
    const after = await (await computer.go('/api/sessions/end', { id: all.find((one) => !one.here)!.id })).json<{ rows: Row[] }>();
    expect(after.rows.map((one) => one.device)).toEqual(['A computer']);
    await vi.waitFor(() => expect(far.closed()).toBe(4401), 5000);
    expect(far.heard.at(-1)).toBe(JSON.stringify({ say: 'over', why: 'signed-out' }));
    expect(near.heard).toContain(JSON.stringify({ say: 'desk' }));
    expect(near.heard.join()).not.toContain('over');
    expect([near.closed(), (await phone.go('/api/sessions')).status, (await computer.go('/api/sessions')).status]).toEqual([null, 401, 200]);
    expect(await rows(num, "owed WHERE kind = 'sign:lobby'")).toBeGreaterThan(0);
  });

  it('ends all the others at once, and an id that is nobody\'s changes nothing', async () => {
    const { computer, phone } = await twoDevices('Dee Finch'), stranger = await member('Eli Wren');
    const theirs = (await stranger.ask('GET /api/sessions')).body.rows[0]!.id;
    for (const id of ['0'.repeat(64), theirs]) expect((await (await computer.go('/api/sessions/end', { id })).json<{ rows: Row[] }>()).rows).toHaveLength(2);
    expect((await stranger.ask('GET /api/sessions')).status).toBe(200);
    expect((await (await computer.go('/api/sessions/end', { id: 'others' })).json<{ rows: Row[] }>()).rows).toHaveLength(1);
    expect((await phone.go('/api/sessions')).status).toBe(401);
    expect((await computer.go('/api/sessions/end', { id: 'everything' })).status).toBe(400);
  });

  it('ends the links that are still good with the devices that it ends, the one that was used and the one that nobody opened, and a new letter works', async () => {
    const { who: computer, address } = await arrive('Lou Turnstone'), phone = browser(), third = browser();
    for (const which of ['others', 'one']) {
      later(HOUR);
      const used = await linkFor(phone, address);
      later(2 * MINUTE);
      const unopened = await linkFor(third, address);
      expect((await phone.click(used)).status).toBe(200);
      const far = (await status(computer)).rows.find((one) => !one.here)!;
      await computer.go('/api/sessions/end', { id: which === 'one' ? far.id : which });
      expect([(await phone.go('/api/sessions')).status, (await phone.click(used)).status, (await third.click(unopened)).status]).toEqual([401, 401, 401]);
    }
    // Nobody else is signed in, and a link that waits in a mail box ends all the same.
    later(HOUR);
    const alone = await linkFor(phone, address);
    await computer.go('/api/sessions/end', { id: 'others' });
    expect((await phone.click(alone)).status).toBe(401);
    later(HOUR);
    expect((await phone.click(await linkFor(phone, address))).status).toBe(200);
    expect((await computer.go('/api/sessions')).status).toBe(200);
  });

  it('signs out with the link that brought this browser in, and leaves the other links', async () => {
    const { address } = await arrive('Mo Dotterel'), a = browser(), b = browser();
    later(2 * MINUTE);
    const mine = await linkFor(a, address), other = await linkFor(b, address);
    await a.click(mine);
    await a.go('/api/sign-out', {});
    expect([(await a.click(mine)).status, (await b.click(other)).status]).toEqual([401, 200]);
  });

  it('leaves one session for one link, with no mark at all: an answer that was lost, then another device', async () => {
    const address = someone(), link = await linkFor(browser(), address), num = (await numOf(address))!, first = browser(), again = browser(), far = browser();
    for (const who of [first, again]) expect((await who.click(link)).status).toBe(200);
    expect([(await first.hello()).me, (await again.hello()).me?.id, await rows(num, 'sessions')]).toEqual([null, num, 1]);
    await far.click(link);
    expect((await far.hello()).me?.id).toBe(num);
    expect([(await again.hello()).me, await rows(num, 'sessions')]).toEqual([null, 1]);
  });

  it('signs out here: the cookie goes, the session ends, and the other device stays', async () => {
    const { computer, phone, num } = await twoDevices('Fay Otter'), cookie = computer.jar.get('__Host-session')!;
    expect(await (await computer.go('/api/sign-out', {})).json()).toEqual({ ok: true });
    expect(computer.jar.has('__Host-session')).toBe(false);
    computer.jar.set('__Host-session', cookie);
    expect([(await computer.go('/api/sessions')).status, (await phone.go('/api/sessions')).status, await rows(num, 'sessions')]).toEqual([401, 200, 1]);
  });

  it('keeps the session of a browser that opens its link again until the new one is used, then closes it with its own word', async () => {
    const who = browser(), address = someone(), link = await linkFor(who, address), num = (await numOf(address))!;
    await who.click(link);
    await who.join('Yve Siskin');
    const old = who.jar.get('__Host-session')!, line = await open(who);
    // Two answers that are lost: the browser still holds its first session, and it still works.
    for (let i = 0; i < 2; i++) {
      expect((await who.click(link)).status).toBe(200);
      const made = who.jar.get('__Host-session')!;
      who.jar.set('__Host-session', old);
      expect([(await who.go('/api/sessions')).status, line.closed(), await rows(num, 'sessions')]).toEqual([200, null, 2]);
      expect(line.heard.join()).not.toContain('over');
      if (i) who.jar.set('__Host-session', made);
    }
    // The last answer arrived, and this is its first use.
    expect((await status(who)).rows).toHaveLength(1);
    await vi.waitFor(() => expect(line.closed()).toBe(4401), 5000);
    expect(line.heard.filter((one) => one.includes('over'))).toEqual([JSON.stringify({ say: 'over', why: 'again' })]);
    who.jar.set('__Host-session', old);
    expect((await who.go('/api/sessions')).status).toBe(401);
  });

  it('ends the session of somebody else that this browser held', async () => {
    const { who, num } = await arrive('Gil Wren'), other = someone();
    await who.click(await linkFor(who, other));
    expect([(await who.hello()).me?.id, await rows(num, 'sessions')]).toEqual([await numOf(other), 0]);
  });

  it('is over ninety days after the last visit', async () => {
    const { who } = await arrive('Hal Dunlin');
    later(89 * DAY);
    expect((await who.hello()).me?.name).toBe('Hal Dunlin');
    later(89 * DAY);
    expect((await who.hello()).me?.name).toBe('Hal Dunlin');
    later(91 * DAY);
    expect((await who.hello()).me).toBeNull();
  });
});

describe('the name', () => {
  async function fresh(): Promise<{ who: Browser; num: string }> {
    const who = browser(), address = someone();
    await who.click(await linkFor(who, address));
    return { who, num: (await numOf(address))! };
  }
  it('asks for the age, the rules and a name that is free, and keeps nothing before', async () => {
    const { who, num } = await fresh();
    await arrive('Ida Plover');
    const why = async (name: string, more: object = {}) => { const answer = await who.join(name, more); return [answer.status, (await answer.json<{ why?: string }>()).why]; };
    expect(await why('Jo Teal', { sixteen: false })).toEqual([400, 'sixteen']);
    expect(await why('Jo Teal', { rules: false })).toEqual([400, 'rules']);
    expect(await why('Jo Teal', { sixteen: undefined })).toEqual([400, 'sixteen']);
    expect(await why('ida plover')).toEqual([409, 'taken']);
    names.claim.mockReturnValueOnce({ refused: 'BAD_REQUEST', why: 'empty' });
    expect(await why('')).toEqual([400, 'short']);
    expect([await kept(num, 'facts'), (await who.go('/api/sessions')).status]).toEqual([undefined, 403]);
  });

  it('keeps the two yes with their day, the choices, the language and the zone, in one change with what the layers lay', async () => {
    const laid = vi.spyOn(Person.prototype as unknown as { joined(): void }, 'joined'), { who, num } = await fresh();
    await who.join('  Kim   Avocet ', { listed: true, online: true, lang: 'fr', zone: 'Europe/Paris' });
    expect(await kept(num, 'facts')).toMatchObject({ name: 'Kim Avocet', standing: 'member', lang: 'fr', zone: 'Europe/Paris', joined: Date.now() });
    expect(await kept(num, 'settings')).toMatchObject({ listed: true, online: true });
    expect(await kept(num, 'agreed')).toEqual({ sixteen: Date.now(), rules: Date.now() });
    expect(laid).toHaveBeenCalledTimes(1);
  });

  it('lets members invite the person who shows when they are online, as the card says, and nobody else', async () => {
    const yes = await fresh(), no = await fresh();
    await yes.who.join('Kim Avocet', { online: true }); await no.who.join('Ida Plover', { online: false });
    expect([await kept(yes.num, 'settings'), await kept(no.num, 'settings')]).toMatchObject([{ online: true, chat: true }, { online: false, chat: false }]);
  });

  it('leaves no name and no yes when a layer fails in the middle, and the next try is whole', async () => {
    const { who, num } = await fresh();
    vi.spyOn(Person.prototype as unknown as { joined(): void }, 'joined').mockImplementationOnce(() => { throw new Error('cut'); });
    expect((await who.join('Lou Tern')).status).toBeGreaterThanOrEqual(500);
    expect([await kept(num, 'facts'), await kept(num, 'agreed'), await kept(num, 'settings')]).toEqual([undefined, undefined, undefined]);
    expect((await who.join('Lou Tern')).status).toBe(200);
  });

  it('is not given to a session that ended while the Directory answered', async () => {
    const { who, num } = await fresh();
    const { session } = (await who.hello()).me!;
    names.claim.mockImplementationOnce((async () => { await home(num)().endSession(num, session); return true; }) as never);
    expect((await who.join('Max Rail')).status).toBe(401);
    expect(await kept(num, 'facts')).toBeUndefined();
  });

  it('is refused with the word « closed » once the sign-ups are closed, and an invited address still joins', async () => {
    const address = someone(), before = browser(), guest = browser(), late = browser();
    await before.click(await linkFor(before, someone()));
    await guest.click(await linkFor(guest, address));
    await late.click(await linkFor(late, someone()));
    // The switch of the operator, then the setting. The copy that the pages read still says « open », and nobody comes in by it.
    names.claim.mockClear();
    await forgetCopies();
    expect((await before.hello()).board.signUps).toBe(true);
    vi.mocked(Board.prototype.face).mockReturnValue({ v: 2, name: 'A board', signUps: false, contact: 'https://bbs.example.com/contact', notice: null } as never);
    expect((await before.hello()).board.signUps).toBe(true);
    const no = await before.join('Nan Whinchat');
    expect([no.status, await no.json()]).toEqual([403, { error: 'CLOSED', why: 'closed' }]);
    Object.assign(env, { OPENING: 'closed', INVITED: `other@example.com, ${address.toUpperCase()}` });
    expect([(await late.join('Nan Whinchat')).status, names.claim.mock.calls.length, (await guest.join('Oz Redstart')).status]).toEqual([403, 0, 200]);
    expect((await late.hello()).me).toMatchObject({ standing: 'new', name: '' });
    // A name that was kept is given again, whatever the list says now.
    Object.assign(env, { INVITED: '' });
    expect((await guest.join('Oz Redstart')).status).toBe(200);
    await forgetCopies();
  });

  it('is counted for a network where the account is born: the thirty-first waits, its name stays free, and a name that is taken counts for nothing', async () => {
    const ip = network(), place = await placeOf(new Request(HOST, { headers: { 'cf-connecting-ip': ip } }), env), [a, b, c] = [browser(ip), browser(ip), browser()];
    await c.click(await linkFor(c, someone()));
    await c.join('Pat Ouzel');
    for (let i = 0; i < 29; i++) expect((await mayStart(env, place)).ok).toBe(true);
    for (const who of [a, b]) { await who.click(await linkFor(who, someone())); later(MINUTE); }
    expect((await a.join('Pat Ouzel')).status).toBe(409);
    expect([(await a.join('Quin Siskin')).status, (await b.join('Ros Linnet')).status]).toEqual([200, 429]);
    const elsewhere = browser();
    await elsewhere.click(await linkFor(elsewhere, someone()));
    expect((await elsewhere.join('Ros Linnet')).status).toBe(200);
  });

  it('ends an account that nobody finished in thirty days, and counts from the last link', async () => {
    const finish = vi.spyOn(Person.prototype as unknown as { finish(): void }, 'finish').mockImplementation(() => undefined), who = browser(), address = someone();
    await linkFor(who, address);
    const num = (await numOf(address))!;
    later(20 * DAY);
    await linkFor(who, address);
    later(15 * DAY);
    await deliver(num);
    expect(finish).not.toHaveBeenCalled();
    later(16 * DAY);
    for (let i = 0; i < 6 && !finish.mock.calls.length; i++) await alarmNow(home(num)).catch(() => undefined);
    expect(finish).toHaveBeenCalledTimes(1);
  });

  it('never ends an account that has a name', async () => {
    const finish = vi.spyOn(Person.prototype as unknown as { finish(): void }, 'finish').mockImplementation(() => undefined), { num } = await arrive('Ned Smew');
    later(40 * DAY);
    for (let i = 0; i < 4; i++) await alarmNow(home(num)).catch(() => undefined);
    expect(finish).not.toHaveBeenCalled();
  });
});

describe('with nobody played', () => {
  it('takes somebody from the link to the Desktop: the real Directory holds the name, and one letter waits', async () => {
    vi.restoreAllMocks();
    const [one, two] = [someone(), someone()], a = browser(), b = browser();
    Object.assign(env, { OPENING: 'closed', INVITED: `${one},${two}` });
    await a.click(await linkFor(a, one));
    expect(await (await a.join('Wes Fulmar')).json()).toEqual({ id: await numOf(one), name: 'Wes Fulmar' });
    expect((await (await a.go('/api/sessions')).json<{ mail: { unread: number } }>()).mail.unread).toBe(1);
    expect((await a.go('/api/desk')).status).toBe(200);
    await b.click(await linkFor(b, two));
    const answer = await b.join('wes  FULMAR');
    expect([answer.status, (await answer.json<{ why: string }>()).why]).toEqual([409, 'taken']);
    expect((await b.join('Operator')).status).toBe(409);
    expect((await b.join('Xan Dunnock')).status).toBe(200);
  });
});

describe('what the operator decides', () => {
  it('suspends: every device closes at once, the person reads why, and it lifts by itself', async () => {
    const { computer, phone, num, address } = await twoDevices('Ora Knot'), lines = [await open(computer), await open(phone)], until = Date.now() + 7 * DAY;
    expect(await home(num)().standing(num, 'suspended', 'Repeated insults', until)).toBe('suspended');
    for (const line of lines) await vi.waitFor(() => expect(line.closed()).toBe(4401), 5000);
    for (const line of lines) expect(line.heard.at(-1)).toBe(JSON.stringify({ say: 'over', why: 'suspended', suspended: { why: 'Repeated insults', until } }));
    expect([(await computer.hello()).me, (await phone.hello()).me]).toEqual([null, null]);
    later(HOUR);
    await computer.click(await linkFor(computer, address));
    expect((await computer.hello()).me).toMatchObject({ standing: 'suspended', suspended: { why: 'Repeated insults', until } });
    expect([(await computer.go('/api/sessions')).status, (await computer.join('Another')).status]).toEqual([403, 403]);
    vi.setSystemTime(until + 1);
    expect((await computer.hello()).me).toMatchObject({ standing: 'member', name: 'Ora Knot' });
    expect((await computer.go('/api/sessions')).status).toBe(200);
    expect(await kept(num, 'facts')).not.toHaveProperty('why');
  });

  it('gives the reason to the lines of the suspended person alone: the lobby and the other members hear nothing of it', async () => {
    const { who, num } = await arrive('Una Smew'), { who: other } = await arrive('Vic Teal'), own = await open(who), lobby = await open(who, '/api/lobby');
    const others = [await open(other), await open(other, '/api/lobby')];
    await home(num)().standing(num, 'suspended', 'Sold a boat twice', null);
    await deliver(num);
    for (const line of [own, lobby]) await vi.waitFor(() => expect(line.closed()).toBe(4401), 5000);
    expect(own.heard.at(-1)).toBe(JSON.stringify({ say: 'over', why: 'suspended', suspended: { why: 'Sold a boat twice', until: null } }));
    expect([lobby, ...others].flatMap((line) => line.heard).join()).not.toMatch(/boat|suspended/);
    expect(others.map((line) => line.closed())).toEqual([null, null]);
  });

  it('closes a link that was already sent, and the same decision twice is one', async () => {
    const { address, num } = await arrive('Pia Scaup'), who = browser();
    later(2 * MINUTE);
    const link = await linkFor(who, address);
    await home(num)().standing(num, 'suspended', 'x', null);
    expect((await who.click(link)).status).toBe(401);
    later(HOUR);
    await who.click(await linkFor(who, address));
    await home(num)().standing(num, 'suspended', 'x', null);
    expect(await rows(num, 'sessions')).toBe(1);
    expect(await home(num)().standing(num, 'member')).toBe('member');
    expect(await home(num)().standing(num, 'suspended', 'x', Date.now() - 1)).toEqual({ refused: 'BAD_REQUEST', why: 'until' });
  });

  it('shuts an address out, opens it again for its member, and for somebody new once the member is gone', async () => {
    const { address, num } = await arrive('Quin Rook'), object = home(num)();
    const shut = await object.bar(num, true) as { prints: string[] };
    expect(shut.prints.length).toBeGreaterThan(0);
    expect(await object.bar(num, true)).toEqual(shut);
    const who = browser(), had = (await lettersTo(address)).length;
    later(HOUR);
    await who.ask(address);
    expect([await numOf(address), (await lettersTo(address)).length]).toEqual([`p_${'0'.repeat(32)}`, had]);
    await object.bar(num, false);
    expect(await numOf(address)).toBe(num);
    await object.bar(num, true);
    await unbar(env, shut.prints);
    expect(await numOf(address)).toBeNull();
  });

  it('gives an operator their hold at the sign-in, a member none, and nobody a hold while the list is silent', async () => {
    const enter = vi.spyOn(Access.prototype, 'enter'), address = 'operator@example.com', who = browser();
    enter.mockImplementation(() => { throw new Error('silent'); });
    expect((await who.click(await linkFor(who, address))).status).toBe(200);
    const num = (await numOf(address))!;
    expect(await kept(num, 'hold')).toBeUndefined();
    enter.mockReturnValue({ marks: { person: ['x'], plain: [], domain: [] } } as never);
    later(HOUR);
    await who.click(await linkFor(who, address));
    expect(await kept(num, 'hold')).toBeDefined();
    const calls = enter.mock.calls.length, other = await arrive('Ray Crake');
    expect([await kept(other.num, 'hold'), enter.mock.calls.length]).toEqual([undefined, calls]);
  });

  it('says whether a member is an operator now, and no for a member, a suspended operator and an address that left the secret', async () => {
    const { num } = await arrive('Sal Fulmar', 'operator@example.com'), other = await arrive('Tess Dunnock'), was = env.OPERATORS, ask = (who: string) => home(who)().operates(who);
    expect([await ask(num), await ask(other.num), await home(num)().operates(other.num)]).toEqual([true, false, { refused: 'NOT_FOUND' }]);
    await home(num)().standing(num, 'suspended', 'Away', Date.now() + HOUR);
    expect(await ask(num)).toBe(false);
    later(HOUR + 1);
    expect(await ask(num)).toBe(true);
    Object.assign(env, { OPERATORS: 'second@example.com' });
    try { expect(await ask(num)).toBe(false); } finally { Object.assign(env, { OPERATORS: was }); }
  });

  it('sends a letter once for one key, counts it in the day, and keeps it when the day is full', async () => {
    const { address, num } = await arrive('Sky Dipper'), object = home(num)(), had = (await lettersTo(address)).length, today = await lettersToday(env);
    expect(await object.sendLetter(num, 'report-1', 'suspended', { name: 'Sky Dipper', reason: 'Insults', until: '1 May' })).toBe(true);
    await deliver(num);
    const all = await lettersTo(address);
    expect([all.length, await lettersToday(env)]).toEqual([had + 1, today + 1]);
    expect(all.at(-1)!.text).toContain('Insults');
    expect(await object.sendLetter(num, 'report-2', 'nothing' as never, {})).toEqual({ refused: 'BAD_REQUEST', why: 'letter' });
    const was = env.LIMITS;
    Object.assign(env, { LIMITS: { ...was, letters: today + 1 } });
    try {
      await object.sendLetter(num, 'report-3', 'suspended', { name: 'Sky Dipper', reason: 'Later', until: '2 May' });
      await deliver(num);
      expect([(await lettersTo(address)).length, await rows(num, "owed WHERE kind = 'sign:letter'")]).toEqual([had + 1, 1]);
    } finally { Object.assign(env, { LIMITS: was }); }
  });

  it('reads one card of a member', async () => {
    const { num } = await arrive('Tao Whimbrel'), joined = Date.now();
    later(HOUR);
    expect(await home(num)().card(num)).toMatchObject({ name: 'Tao Whimbrel', lang: 'en', standing: 'member', until: null, joined });
  });
});

describe('what is kept', () => {
  it('has a line in stores.txt for each thing of the sign-in, and the address is nowhere', async () => {
    const { num, address } = await arrive('Una Garganey');
    const inside = await runInDurableObject(home(num)(), (_, { storage }) => insideObject('Person', storage)), known = register.split('\n').map((line) => line.split(' | ')[0]!.trim());
    for (const one of ['facts', 'agreed', 'sessions', 'arrivals', 'brought', 'listed', 'tries/', 'links', 'ways', 'prints']) {
      expect([one, Object.keys(inside).some((key) => key.startsWith(`Person.${one}`)), known.includes(`Person.${one}`)]).toEqual([one, true, true]);
    }
    expect(JSON.stringify(inside)).not.toContain(address.split('@')[0]);
  });

  it('gives a copy with no id of a session and no print', async () => {
    const { num } = await arrive('Val Pintail');
    const part = await runInDurableObject(home(num)(), (object) => (object as unknown as { parts(): Record<string, (next: null) => Promise<unknown>> }).parts().account!(null));
    expect(JSON.stringify(part)).toContain('Val Pintail');
    expect(JSON.stringify(part)).not.toMatch(/[0-9a-f]{40}/);
  });
});
