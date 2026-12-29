// follows: proof, door, quiet
import { listDurableObjectIds, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdClock, letGo, together } from '#hub-core/check/cut';
import { insideObject } from '#hub-core/check/kept';
import { Person } from '../../workers/bbs/src/index';
import { mayStart, lettersToday, placeOf } from '../../workers/bbs/src/sign/counts';
import { env, HOST, HOUR, DAY } from '../kit';
import { arrive, browser, deliver, home, lettersLeft, lettersTo, linkFor, linkIn, MINUTE, neighbours, network, numOf, ROBOT, rows, someone } from './help';

let called: { code: string; subject: string }[], lines: string[];
beforeEach(() => {
  holdClock();
  ({ called } = neighbours());
  lines = [];
  for (const how of ['log', 'error', 'warn'] as const) vi.spyOn(console, how).mockImplementation((...given) => { lines.push(JSON.stringify(given)); });
});
afterEach(() => { letGo(); Object.assign(env, { OPENING: 'closed', INVITED: '' }); });
const later = (ms: number): void => void vi.setSystemTime(Date.now() + ms);
const whole = async (answer: Response): Promise<string> =>
  JSON.stringify([answer.status, [...answer.headers].map(([k, v]) => [k, k === 'set-cookie' ? v.replace(/a1\.[^;]+/, 'MARK') : v]), await answer.text()]);
/** How many members' objects exist. */
const counts = async (): Promise<[number]> => [(await listDurableObjectIds(env.PEOPLE)).length];
vi.setConfig({ testTimeout: 60_000 });

describe('one letter, one click', () => {
  it('brings somebody new in with one click, and the name opens the board', async () => {
    const a = browser(), address = someone(), link = await linkFor(a, address, { next: '/c/c-arrivals' });
    expect(link).toMatch(/^https:\/\/bbs\.example\.com\/sign-in#p_[0-9a-f]{32}\.[0-9a-f]{64}\.v1\.[\w-]{43}$/);
    const answer = await a.click(link);
    expect([answer.status, await answer.json()]).toEqual([200, { next: '/c/c-arrivals', fresh: true }]);
    expect((await a.hello()).me).toMatchObject({ name: '', standing: 'new', operator: false });
    expect(await (await a.join('Ada Lark')).json()).toEqual({ id: await numOf(address), name: 'Ada Lark' });
    expect((await a.hello()).me).toMatchObject({ name: 'Ada Lark', standing: 'member', look: 'stripes' });
    expect(await lettersTo(address)).toHaveLength(1);
  });

  it('says nothing of the link, and keeps the address nowhere in clear', async () => {
    const a = browser(), address = someone(), answer = await a.ask(address), text = await whole(answer), num = (await numOf(address))!;
    await deliver(num);
    const secret = linkIn((await lettersTo(address))[0]!).split('#')[1]!.split('.')[1]!;
    const kept = JSON.stringify(await runInDurableObject(home(num)(), (_, { storage }) => insideObject('Person', storage)));
    for (const place of [text, kept, lines.join('\n')]) for (const never of [address, address.split('@')[0]!, secret]) expect(place).not.toContain(never);
  });

  it('tells the page that an app asked, in the letter of an app that can open its link, and the same secret opens the account', async () => {
    const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Version/26.0 Mobile/15E148 Safari/605.1.15', address = someone(), end = /#p_[0-9a-f]{32}\.[0-9a-f]{64}\.v1\.[\w-]{43}$/;
    const app = browser(network(), `${phone} LifeAndLogicBBS/1.1`), link = await linkFor(app, address);
    expect([link.split('#')[0], end.test(link)]).toEqual(['https://bbs.example.com/sign-in?app=phone', true]);
    expect((await app.click(link)).status).toBe(200);
    for (const agent of [phone, `${phone} LifeAndLogicBBS/1.0`]) expect((await linkFor(browser(network(), agent), someone())).split('#')[0], agent).toBe('https://bbs.example.com/sign-in');
  });

  it('writes the letter in the language of the person, with a page for programs that show pages', async () => {
    const address = someone();
    await linkFor(browser(), address, { lang: 'fr' });
    const [letter] = await lettersTo(address);
    expect(letter!.subject).toContain('Votre lien');
    expect(letter!.html).toContain('<html lang="fr">');
  });

  it('dresses the sign-in letter with one picture that is the same for everybody, and it reads without it', async () => {
    const [one, two] = [someone(), someone()], links = [await linkFor(browser(), one), await linkFor(browser(), two)], letters = [(await lettersTo(one))[0]!, (await lettersTo(two))[0]!];
    const [first, second] = letters.map(({ html }) => html), sources = (html: string): string[] => [...html.matchAll(/<img[^>]* src="([^"]*)"/g)].map((m) => m[1]!);
    expect(sources(first!)).toEqual(['https://bbs.example.com/letter.jpg']);
    // Nothing but the link is another one from a person to the next: no number in it says who opened what.
    expect(first!.replaceAll(links[0]!, '')).toBe(second!.replaceAll(links[1]!, ''));
    expect(first!.split(links[0]!)).toHaveLength(2);
    expect(first).not.toMatch(/<(script|style|link|iframe|form)|url\(|@import/);
    const words = first!.replace(/<title>[^]*?<\/title>|<[^>]+>/g, ' ').replace(/&#39;|&#x27;/g, '’').replace(/\s+/g, ' ');
    for (const part of (letters[0]?.text ?? '').split('\n').filter((l) => l.trim() && !l.includes('http'))) expect(words).toContain(part.trim().replace(/:$/, ''));
    expect(first).toMatch(/alt="[^"]+"/);
  });
});

describe('the same answer for everybody', () => {
  it('is word for word the same for a member, a stranger while the board is closed, and a barred address, and the last two leave no trace', async () => {
    const { address, num } = await arrive('Bo Heron'), shut = await arrive('Cy Marten');
    await home(shut.num)().bar(shut.num, true);
    Object.assign(env, { OPENING: 'closed' });
    later(HOUR + MINUTE);
    const before = await counts(), sent = (await lettersTo(shut.address)).length, nobody = someone();
    const answers = [await whole(await browser().ask(nobody)), await whole(await browser().ask(shut.address)), await whole(await browser().ask(address))];
    expect(new Set(answers.map((one) => one.replace(/\\"(again|now)\\":\d+/g, '$1'))).size).toBe(1);
    expect([await counts(), await numOf(nobody)]).toEqual([before, null]);
    expect((await lettersTo(shut.address)).length).toBe(sent);
    expect(await rows(num, "owed WHERE kind = 'link'")).toBe(1);
    expect(await rows(shut.num, "owed WHERE kind = 'link'")).toBe(0);
  });

  it('leaves before anybody looks for the address, so the time tells nothing', async () => {
    let looked = false;
    const address = someone(), prints = async ({ value }: { value: string }) => {
      if (value !== address) return ['a'.repeat(64)]; // whether the seal can work is asked first, with a value that is nobody's
      await new Promise((done) => setTimeout(done, 200));
      looked = true;
      return { refused: 'TRY_AGAIN' };
    };
    const SEAL = { prints } as unknown as Cloudflare.Env['SEAL'];
    const answer = await browser().ask(address, { more: { SEAL }, wait: false });
    expect([answer.status, looked]).toEqual([200, false]);
    await vi.waitFor(() => expect(looked).toBe(true));
  });

  it('still owes one letter when the seal is silent for a moment after the answer', async () => {
    let asked = 0;
    const SEAL = new Proxy(env.SEAL, { get: (all, key) => (key === 'prints' && ++asked === 2 ? async () => ({ refused: 'TRY_AGAIN' }) : Reflect.get(all, key) as unknown) }), address = someone();
    expect((await browser().ask(address, { more: { SEAL } })).status).toBe(200);
    expect(await rows((await numOf(address))!, "owed WHERE kind = 'link'")).toBe(1);
  });

  it('still owes one letter when the member\'s object is silent for a moment, before its write or after it', async () => {
    const real = Person.prototype.askLink;
    for (const writes of [false, true]) {
      const address = someone();
      let asked = 0;
      vi.spyOn(Person.prototype, 'askLink').mockImplementation(function silent(this: Person, ...given) {
        const said = ++asked > 1 || writes ? real.apply(this, given) : true;
        return asked > 1 ? said : { refused: 'TRY_AGAIN' };
      });
      expect((await browser().ask(address)).status).toBe(200);
      expect([asked, await rows((await numOf(address))!, "owed WHERE kind = 'link'")]).toEqual([2, 1]);
    }
  });

  it('owes no second letter when the first one left before the new try, and a new request still gets its own', async () => {
    const { num } = await arrive('Ivo Lark'), asked = (once: string) => home(num)().askLink(num, { next: '/', lang: 'en', mark: '', marks: null, once }, 'print');
    expect(await asked('one')).toBe(true);
    await deliver(num);
    expect(await asked('one')).toBe(true);
    expect(await rows(num, "owed WHERE kind = 'link'")).toBe(0);
    expect(await asked('two')).toBe(true);
    expect(await rows(num, "owed WHERE kind = 'link'")).toBe(1);
  });

  it('refuses what is not an address, and reads one form of each address', async () => {
    for (const wrong of ['nobody', 'a@b', 'a b@example.com', 'a@example.com\nbcc: b@example.com', '']) expect((await browser().ask(wrong)).status).toBe(400);
    const { address, num } = await arrive('Dee Finch');
    expect(await numOf(` ${address.toUpperCase()} `)).toBe(num);
  });

  it.each([
    ['the secret of the sessions', { SESSION_SECRET_1: undefined }], ['the secret of the sessions, empty', { SESSION_SECRET_1: '' }],
    ['the list of operators', { OPERATORS: undefined }], ['the seal', { SEAL: undefined }],
    ['the secret of the seal', { SEAL: { prints: async () => ({ refused: 'TRY_AGAIN' }) } }],
    ['the prints', { PRINTS: undefined }], ['the counter', { TRIES: undefined }], ['the page of the link', { PAGE: undefined }], ['a page of ours', { PAGE: 'https://elsewhere.example/sign-in' }],
  ])('is « try again » for everybody without %s', async (_, more) => {
    const { address } = await arrive(`Eli ${crypto.randomUUID().slice(0, 6)}`), had = (await lettersTo(address)).length;
    for (const email of [address, someone()]) expect((await browser().ask(email, { more: more as never })).status).toBe(503);
    expect((await lettersTo(address)).length).toBe(had);
  });
});

describe('who may join', () => {
  it('lets in the two lists alone while the board is closed, and says it in hello', async () => {
    Object.assign(env, { OPENING: 'closed', INVITED: ' Guest-One@example.com , ' });
    expect((await browser().hello()).board.signUps).toBe(false);
    await browser().ask('guest-one@example.com');
    await browser().ask('operator@example.com');
    const nobody = someone();
    await browser().ask(nobody);
    expect([await numOf('guest-one@example.com'), await numOf('operator@example.com')]).toEqual([expect.stringMatching(/^p_/), expect.stringMatching(/^p_/)]);
    expect(await numOf(nobody)).toBeNull();
  });

  it('serves a member while the board is closed', async () => {
    const { address } = await arrive('Fay Otter');
    Object.assign(env, { OPENING: 'closed' });
    later(2 * MINUTE);
    const b = browser();
    expect((await b.click(await linkFor(b, address))).status).toBe(200);
  });

  it('says nothing of an address when the new accounts of a network are used up: everybody still gets a letter', async () => {
    const ip = network(), { address, num } = await arrive('Hal Dunlin'), nobody = someone(), place = await placeOf(new Request(HOST, { headers: { 'cf-connecting-ip': ip } }), env);
    for (let i = 0; i < 30; i++) await mayStart(env, place);
    const had = (await lettersTo(address)).length;
    later(2 * MINUTE);
    for (const one of [address, nobody]) await browser(ip).ask(one);
    await deliver(num);
    await deliver((await numOf(nobody))!);
    expect([(await lettersTo(address)).length, (await lettersTo(nobody)).length]).toEqual([had + 1, 1]);
  });
});

describe('the link', () => {
  it('opens five times within five minutes of its first use, and the sixth is refused', async () => {
    const link = await linkFor(browser(), someone()), status = [];
    for (let i = 0; i < 6; i++) status.push((await browser().click(link)).status);
    expect(status).toEqual([200, 200, 200, 200, 200, 401]);
  });

  it('is over five minutes after its first use, and a day after its letter when nobody used it', async () => {
    const link = await linkFor(browser(), someone());
    await browser().click(link);
    later(5 * MINUTE + 1000);
    expect((await browser().click(link)).status).toBe(401);
    const other = await linkFor(browser(), someone());
    later(DAY + 1000);
    const late = await browser().click(other);
    expect([late.status, late.headers.getSetCookie()]).toEqual([401, []]);
  });

  it('signs nobody in once one sign of it is changed, whatever the sign', async () => {
    const link = (await linkFor(browser(), someone())).split('#')[1]!, turned = (at: number) => link.slice(0, at) + (link[at] === 'a' ? 'b' : 'a') + link.slice(at + 1);
    for (const wrong of [turned(5), turned(50), turned(link.length - 5), `${link}x`, link.replace('.v1.', '.v2.'), '', 'p_1']) {
      const answer = await browser().click(wrong);
      expect([answer.status, answer.headers.getSetCookie()]).toEqual([401, []]);
    }
    expect((await browser().click(link)).status).toBe(200);
  });

  it('says the same of an account that ended as of a link that is over', async () => {
    const address = someone(), link = await linkFor(browser(), address), num = (await numOf(address))!;
    await runInDurableObject(home(num)(), (_, { storage }) => storage.kv.put(`erased:${num}`, new Date().toISOString()));
    const gone = await browser().click(link), over = await browser().click(`${link}x`);
    expect([gone.status, (await gone.json<{ error: string }>()).error]).toEqual([over.status, (await over.json<{ error: string }>()).error]);
    expect(gone.status).toBe(401);
  });

  it('stays whole after a robot, and the person who asked still enters', async () => {
    const b = browser(), address = someone(), link = await linkFor(b, address), robot = browser(), num = (await numOf(address))!;
    expect((await robot.go('/sign-in')).status).not.toBe(500);
    for (let i = 0; i < 7; i++) expect((await robot.click(link, { cf: ROBOT })).status).toBe(403);
    // A robot that asked for a link of its own has a mark, and it is not the mark of this link.
    await robot.ask(someone());
    for (let i = 0; i < 7; i++) expect((await robot.click(link, { cf: ROBOT })).status).toBe(403);
    expect([await rows(num, 'links WHERE uses > 0'), await rows(num, 'sessions')]).toEqual([0, 0]);
    expect((await b.click(link)).status).toBe(200);
  });

  it('lets in the browser that asked, even when it looks like a robot, and a person on another device', async () => {
    const b = browser(), link = await linkFor(b, someone());
    expect((await b.click(link, { cf: { botManagement: { score: 1 } } })).status).toBe(200);
    expect((await browser().click(link)).status).toBe(200);
  });

  it('takes no mark that we did not make', async () => {
    const b = browser(), link = await linkFor(b, someone()), mark = b.jar.get('__Host-bbs_asked')!, forged = browser();
    // The mark itself is the right one, and the signature is not ours.
    const at = mark.length - 20;
    forged.jar.set('__Host-bbs_asked', `${mark.slice(0, at)}${mark[at] === 'A' ? 'B' : 'A'}${mark.slice(at + 1)}`);
    expect((await forged.click(link, { cf: ROBOT })).status).toBe(403);
  });
});

describe('a network that is cut', () => {
  it('leaves one account and one session when the answer of the click is lost and the click comes again', async () => {
    const b = browser(), address = someone(), link = await linkFor(b, address), num = (await numOf(address))!;
    await b.click(link);
    b.jar.delete('__Host-session'); // the answer never arrived
    expect(await (await b.click(link)).json()).toEqual({ next: '/', fresh: true });
    expect([await rows(num, 'sessions'), await rows(num, 'arrivals')]).toEqual([1, 1]);
    expect((await b.hello()).me?.id).toBe(num);
    // The same browser with another link: its mark says that it is the same one.
    later(2 * MINUTE);
    const next = await linkFor(b, address);
    b.jar.delete('__Host-session');
    await b.click(next);
    expect((await b.hello()).me?.id).toBe(num);
    expect(await rows(num, 'sessions')).toBe(1);
  });

  it('gives the name that was kept when the join comes twice, at once or later', async () => {
    const b = browser(), address = someone();
    await b.click(await linkFor(b, address));
    const both = await together(2, async (n) => (await b.join(n ? 'Gil Swift' : 'Gil Wren')).json<{ name: string }>());
    expect(both[0]!.name).toBe(both[1]!.name);
    expect(await (await b.join('Another Name')).json()).toEqual({ id: await numOf(address), name: both[0]!.name });
  });

  it('makes one person of two requests that come together', async () => {
    const address = someone(), [before] = await counts();
    await together(3, () => browser().ask(address));
    expect((await counts())[0]).toBe(before + 1);
  });
});

describe('the counts', () => {
  it('lets one letter leave a minute, then after 2, 5 and 15 minutes, and says when', async () => {
    const b = browser(), address = someone(), waits = [];
    for (let i = 0; i < 5; i++) {
      const { again, now } = await (await b.ask(address)).json<{ again: number; now: number }>();
      waits.push(Math.round((again - Date.now()) / MINUTE));
      expect(Math.abs(now - Date.now()), 'the hour of the board').toBeLessThan(1_000);
      // Asked too early: the same words, the same time, and no letter.
      expect((await (await b.ask(address)).json<{ again: number }>()).again).toBe(again);
      vi.setSystemTime(again + 1);
    }
    expect(waits).toEqual([1, 2, 5, 15, 15]);
    expect(await rows((await numOf(address))!, "owed WHERE kind = 'link'")).toBe(5);
  });

  it('lets a stranger fill their own network only: the owner of the address still gets a letter', async () => {
    const address = someone(), stranger = browser();
    await stranger.ask(address);
    await stranger.ask(address);
    await browser().ask(address);
    expect(await rows((await numOf(address))!, "owed WHERE kind = 'link'")).toBe(2);
  });

  it('gives each address its own letters, when the first one was a mistake', async () => {
    const a = browser(), wrong = someone(), right = someone();
    await linkFor(a, wrong);
    const link = await linkFor(a, right);
    expect([(await lettersTo(wrong)).length, (await lettersTo(right)).length]).toEqual([1, 1]);
    expect(link.split('#')[1]!.split('.')[0]).toBe(await numOf(right));
  });

  it('slows down fifty requests from one place, calls the operator once, and a member elsewhere signs in meanwhile', async () => {
    const { address } = await arrive('Hal Dunlin'), ip = network(), status: number[] = [];
    later(2 * MINUTE);
    for (let i = 0; i < 25; i++) status.push((await browser(ip).ask(someone())).status);
    const b = browser();
    expect((await b.click(await linkFor(b, address))).status).toBe(200);
    for (let i = 0; i < 25; i++) status.push((await browser(ip).ask(someone())).status);
    expect(status.filter((one) => one === 200)).toHaveLength(30);
    expect(status.slice(30)).toEqual(Array(20).fill(429));
    expect(called.filter((one) => one.code === 'PLACE_SLOWED')).toHaveLength(1);
    expect(JSON.stringify(called)).not.toContain(ip.slice(0, 18));
  });

  it('calls the operator for a place that sends nothing but errors', async () => {
    const ip = network();
    for (let i = 0; i < 32; i++) await browser(ip).ask('nobody');
    expect(called.map((one) => one.code)).toEqual(['PLACE_SLOWED']);
  });

  it('keeps letters for the members when newcomers use up their part of the day, and calls the operator', async () => {
    const { address, num } = await arrive('Ida Plover');
    later(2 * DAY);
    const was = env.LIMITS;
    Object.assign(env, { LIMITS: { ...was, letters: 4 } });
    try {
      const news = [someone(), someone(), someone(), someone()];
      for (const one of news) { await browser().ask(one); await deliver((await numOf(one))!); }
      expect((await Promise.all(news.map(lettersTo))).map((all) => all.length)).toEqual([1, 1, 1, 0]);
      const had = (await lettersTo(address)).length;
      await browser().ask(address);
      await deliver(num);
      expect((await lettersTo(address)).length).toBe(had + 1);
      expect(called.map((one) => one.code)).toEqual(['LETTERS_USED_UP']);
    } finally { Object.assign(env, { LIMITS: was }); }
  });

  it.each([[60, 45, 10], [1000, 750, 20], [1001, 750, 30], [20_000, 15_000, 40]])('counts %i letters in a day to the last one, and %i for the newcomers', async (most, news, days) => {
    later(days * DAY);
    const { address, num } = await arrive('Jo Pipit'), had = (await lettersTo(address)).length;
    const more = async (): Promise<number> => { later(HOUR); await browser().ask(address); await deliver(num); return (await lettersTo(address)).length - had; };
    const day = Date.now() - (Date.now() % DAY) + DAY, was = env.LIMITS;
    vi.setSystemTime(day);
    Object.assign(env, { LIMITS: { ...was, letters: most } });
    try {
      await lettersLeft(most - 1);
      expect(await lettersToday(env)).toBe(most - 1);
      expect([await more(), await lettersToday(env), await more(), await lettersToday(env)]).toEqual([1, most, 1, most]);
      expect(called.map((one) => one.code)).toEqual(['LETTERS_USED_UP']);
      vi.setSystemTime(day + DAY);
      await lettersLeft(news - 1, 'new');
      const got = [];
      for (const one of [someone(), someone()]) { await browser().ask(one); await deliver((await numOf(one))!); got.push((await lettersTo(one)).length); }
      expect(got).toEqual([1, 0]);
      expect(await more()).toBeGreaterThan(1);
    } finally { Object.assign(env, { LIMITS: was }); }
  });

  const WRONG = [['a text', '5000'], ['nothing', undefined], ['zero', 0], ['a part', 1.5], ['too many', 100_001]] as const;
  it.each(WRONG)('says « try again » to everybody and names the setting in the log when the day are %s', async (_, letters) => {
    const answer = await browser().ask(someone(), { more: { LIMITS: { ...env.LIMITS, letters: letters as unknown as number } } });
    expect([answer.status, lines.some((one) => one.includes('SETTING_MISSING') && one.includes('LIMITS.letters'))]).toEqual([503, true]);
  });

  it('lets twenty letters a day leave for one address, whoever asks, with the same answer, and the others keep theirs', async () => {
    later(50 * DAY);
    const { address, num } = await arrive('Kit Knot'), had = (await lettersTo(address)).length, answers = new Set<string>();
    later(DAY + HOUR);
    for (let i = 0; i < 25; i++) {
      const answer = await browser().ask(address);
      answers.add(`${answer.status} ${Object.keys(await answer.json<object>()).join()}`);
      await deliver(num);
    }
    const all = await lettersTo(address);
    expect([all.length - had, [...answers]]).toEqual([20, ['200 sent,again,now']]);
    // The owner of the address is not locked out: what is there opens the account.
    expect((await browser().click(linkIn(all.at(-1)!))).status).toBe(200);
    const other = browser();
    expect((await other.click(await linkFor(other, someone()))).status).toBe(200);
    later(DAY + HOUR);
    await browser().ask(address);
    await deliver(num);
    expect((await lettersTo(address)).length - had).toBe(21);
  });

  it('keeps ten links a day for an operator when the letters of the board are used up, and none for a member', async () => {
    later(60 * DAY);
    const { address, num } = await arrive('Lea Smew'), had = (await lettersTo(address)).length, before = (await lettersTo('operator@example.com')).length;
    later(DAY + HOUR);
    await lettersLeft(env.LIMITS.letters);
    await browser().ask(address);
    await deliver(num);
    for (let i = 0; i < 12; i++) { await browser().ask('operator@example.com'); await deliver((await numOf('operator@example.com'))!); }
    expect([(await lettersTo(address)).length - had, (await lettersTo('operator@example.com')).length - before]).toEqual([0, 10]);
  });

  it('asks as many counters for an address that nobody knows as for one that asked before, and they are shared', async () => {
    const { address } = await arrive('Max Gadwall'), asked: string[] = [], real = env.TRIES.getByName.bind(env.TRIES);
    later(2 * HOUR);
    const TRIES = { getByName: (name: string) => { asked.push(name.replace(/\d+$/, 'N').replace(/^network:.*/, 'network')); return real(name); } } as unknown as typeof env.TRIES;
    const seen = [];
    for (const one of [address, someone()]) { asked.length = 0; await browser().ask(one, { more: { TRIES } }); seen.push(asked.filter((name) => name.startsWith('addresses'))); }
    expect(seen).toEqual([['addresses:N'], ['addresses:N']]);
  });
});
