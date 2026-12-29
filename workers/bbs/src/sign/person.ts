// follows: owner, door, vault
// The first layer of a member's object: who this is, the sealed address, the links, the sessions, and the member's own line. The other layers are built on it.
import { count, giveBack } from '#hub-core/door/count';
import { ask } from '#hub-core/door/private';
import { exit, Refused, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { erased, type Place as Visit } from '#hub-core/object/erase';
import { Lines } from '#hub-core/object/lines';
import { failed } from '#hub-core/log';
import type { Handler } from '#hub-core/outbox';
import type { Hold, Marks } from '#hub-core/session/access';
import { LINKS, Links, linkLimits } from '#hub-core/session/link';
import { SESSIONS, Sessions, lifeOf, sessionTag, type Session } from '#hub-core/session/person';
import type { Step } from '#hub-core/steps';
import { indexOf, WAYS, Ways, type Lead, type Way } from '#hub-core/vault/person';
import { sha256 } from '#hub-core/vault/ring';
import { BOARD, directoryAt, patient } from '../ask';
import { leaveLobby } from '../board/lobby';
import { ringOf } from '../gates';
import type { Here, Part } from '../inside';
import { Kept } from '../kept';
import { operatorNow } from '../ops/gate';
import { tidy } from '../people/names';
import { say } from '../say';
import type { At, IconSet, Lang, Look, Num, PersonRef, Standing } from '../shapes/base';
import type { MineSays } from '../shapes/lines';
import type { Join, Joined, Me, SessionStatus } from '../shapes/sign';
import { LETTERS, type LetterName } from '../words/letters';
import type { Values } from '../words/say';
import { open, shut } from './barred';
import { linkFor } from './browser';
import { LINKS_EACH, mayStart } from './counts';
import { send } from './letter';
import { isListed } from './named';

/** What the board knows of a member, one entry of the object. `why` and `until` are those of a suspension. */
export interface Facts { readonly name: string; readonly standing: Standing; readonly lang: Lang; readonly zone: string; readonly joined: At; readonly why?: string; readonly until?: At | null }
export type Seen = Session & Here;
/** What the Desktop and the Session Status show of the layers above, in one look: letters not read, dates of today, bytes used and allowed, the people blocked. `waiting`: letters that leave later. */
export interface Glance { readonly unread: number; readonly today: number; readonly used: number; readonly most: number; readonly blocked: readonly Num[]; readonly waiting?: number }
/** Where a member left something outside their own object. The end of the account visits each one. */
export type Trace = 'conference' | 'room' | 'person' | 'date';
/** What waits with a link until the click. `mark`: the browser that asked. `marks`: those of an operator, made while the address was known. `app`: the device whose app asked.
 *  `once`: the same for each try of one request. */
export interface Asked { readonly next: string; readonly lang: Lang; readonly mark: string; readonly marks: Marks | null; readonly app?: string; readonly once?: string }
/** The browser that brings a link. `before`: the session of this member that it holds already. */
export interface Browser { readonly id: string; readonly device: string; readonly mark: string | null; readonly robot: boolean; readonly before: string | null }
/** Where somebody chooses a name from: whether the board takes new members now, and the print of the network. */
export interface From { readonly open: boolean; readonly place: string }
/** Of somebody who has not chosen a name: the language of their letters, and when they last asked for a link. */
interface Arrival { readonly lang: Lang; readonly asked: At }

const DAY = 86_400_000, UNFINISHED = 30 * DAY, KIND = 'email', EVERY = 'all', KEY = /^[\w.:/-]{1,120}$/;
const LINK = linkLimits({ hours: 24, again: 300, uses: 5, late: 900 });
const TRACES: Step = { name: 'traces', sql: 'CREATE TABLE traces (place TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY (place, id)) WITHOUT ROWID' };
/** Which browser opened each session. The same one with the same link, after an answer that was lost, takes the place of its own first try. */
const ARRIVALS: Step = { name: 'arrivals', sql: 'CREATE TABLE arrivals (session TEXT PRIMARY KEY, mark TEXT NOT NULL) WITHOUT ROWID' };
type Replaced = Readonly<Record<string, 'again' | 'signed-out'>>;
/** Thrown inside the change, so that the link is not spent. */
class Robot extends Error {}

export abstract class PersonBase extends Kept {
  static override readonly STEPS: readonly Step[] = [...Kept.STEPS, SESSIONS, TRACES, LINKS, WAYS, ARRIVALS];
  static override readonly LEFT_OUT: readonly string[] = ['sessions', 'links', 'arrivals', 'again', 'brought', 'listed', 'hold'];
  protected readonly sessions = new Sessions(this.ctx, lifeOf(90), (at) => this.wakeFor('sessions', at));
  protected readonly lines = new Lines(this.ctx, (at) => this.wakeFor('lines', at));
  readonly #links = new Links<Asked>(this.ctx.storage, LINK, (job, at) => this.wakeFor(job, at));
  readonly #ways = new Ways(this.ctx.storage, { client: BOARD, person: this.num, index: indexOf(this.env.PRINTS, BOARD), wake: () => this.wakeFor('outbox') });
  /** Two joins that come together are served one after the other, so the second one finds the name of the first. */
  #joining: Promise<unknown> = Promise.resolve();

  protected override jobs(): Readonly<Record<string, Job>> {
    return {
      ...super.jobs(), sessions: this.sessions.job, lines: this.lines.job, links: this.#links.job,
      unfinished: { seconds: 10, run: () => this.#unfinished() },
      standing: { seconds: 10, run: () => this.#lift() },
    };
  }
  protected override owes(): Readonly<Record<string, Handler>> {
    const link: Handler = (owed, signal) => this.#links.letters({
      person: this.num, page: this.env.PAGE, hosts: this.env.HOSTS.split(',').filter(Boolean), ring: () => ringOf(this.env),
      send: async (link) => {
        // Somebody who knows this address cannot use up the letters of everybody. The links that are there already still open.
        const { storage } = this.ctx, mine = count(storage, 'links', { most: LINKS_EACH, seconds: DAY / 1000 });
        if (!mine.ok) return void failed('COUNT_REACHED', null, { kind: 'links-of-one', count: LINKS_EACH });
        let how: Awaited<ReturnType<typeof send>> = 'later';
        try {
          const print = await sha256(link), operator = await isListed(this.env, [this.env.OPERATORS], storage.kv.get<string>('listed'));
          how = await this.#send('signIn', { link: linkFor(link, (JSON.parse(owed.ref) as Asked).app), hours: LINK.hours }, `link:${print.slice(0, 32)}`, operator);
        } finally { if (how !== 'sent') giveBack(storage, 'links', mine.id); }
        // The library knows this word: no try will pass. Everything else is tried again while the request is young.
        if (how === 'never') throw Object.assign(new Error('the letter will never leave'), { code: 'E_VALIDATION_ERROR' });
        if (how === 'later') throw new Error('the letter did not leave');
      },
    }).link(owed, signal);
    return {
      ...super.owes(), link,
      print: ({ target }) => this.#ways.leave([target]),
      'sign:lobby': ({ target }) => leaveLobby(this.env, this.num, target === EVERY ? undefined : target),
      'sign:letter': async ({ target, ref }) => {
        const { name, values } = JSON.parse(ref) as { name: LetterName; values: Values };
        if (await this.letter(name, values, target) === 'later') throw new Error('the letter did not leave');
      },
    };
  }
  /** Somebody else's number, and a member who left, hear « not found ». */
  protected override bindTo(num: Num): Refusal | undefined { return super.bindTo(num) ?? erased(this.ctx.storage, num); }

  protected get num(): Num { return this.ctx.id.name ?? ''; }
  protected get facts(): Facts | null { return this.ctx.storage.kv.get<Facts>('facts') ?? null; }
  protected set facts(value: Facts) { this.changed(); this.ctx.storage.kv.put('facts', value); }
  /** The number and the name of today, as they travel on a letter or a post. */
  protected get ref(): PersonRef { return { id: this.num, name: this.facts?.name ?? '' }; }
  get #arrival(): Arrival | undefined { return this.ctx.storage.kv.get<Arrival>('arrival'); }

  /** The places outside this object that hold something of this member, by their name in stores.txt. A layer adds its own to `super.visits()`, and the end of the account visits them all, twice. */
  protected visits(): Readonly<Record<string, Visit>> { return { prints: () => this.#ways.leaveAll() }; }
  /** What each layer gives to the copy of the account, by name and a page at a time. */
  protected parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> { return { account: () => Promise.resolve(this.#account()) }; }
  #account(): Part {
    const { name = '', joined = null, lang = 'en', zone = 'UTC' } = this.facts ?? {}, sessions = this.sessions.list();
    return { rows: [{ kind: 'account', value: { name, joined, lang, zone, agreed: this.ctx.storage.kv.get('agreed') ?? null } },
      ...sessions.map(({ device, signedIn, seen, ends }) => ({ kind: 'session', value: { device, signedIn, seen, ends } }))], files: [], next: null };
  }

  /** Takes the name of somebody who left out of what this member keeps: letters, guests, blocks. Each layer adds its own to `super.drops(who)`. One page at a time. */
  protected drops(_who: Num): { gone: number; more: boolean } { return { gone: 0, more: false }; }
  /** The name was just chosen. The mail lays the welcome letter, the desk its first objects. Same change as the name: no wait inside. */
  protected joined(): void { /* nothing of its own here */ }
  /** Each layer lays its own over `super.glance()`. */
  protected glance(): Glance { return { unread: 0, today: 0, used: 0, most: 0, blocked: [] }; }
  /** Ends the account: asked by the member, or by the clock when nobody chose a name in 30 days. The last layer does it. */
  protected finish(): void { /* the last layer */ }
  /** The first page of this member opened, or the last one closed. */
  protected present(_yes: boolean): void { /* nothing of its own here */ }
  /** A session ended, or all of them (null): signed out, ended from another device, suspended. Same change, no wait inside. */
  protected ended(_session: string | null): void { /* nothing of its own here */ }

  /** Written before the thing itself, and in the same change when it is owed work, so that nothing is ever left where no visit goes. */
  protected trace(place: Trace, id: string): void { this.sql.exec('INSERT OR IGNORE INTO traces (place, id) VALUES (?, ?)', place, id); }
  /** The same, asked by a door before it writes for this member in another object. */
  went(num: Num, place: Trace, id: string): true | Refusal { return this.bindTo(num) ?? (this.write(() => this.trace(place, id)), true); }

  // ── The address, sealed. `visit` of the library asks these three ──

  expects(num: Num, kind: string, prints: readonly string[], known: boolean): Lead | Refusal {
    const no = this.bindTo(num); if (no) return no;
    return this.write(() => {
      // The clock of an account that nobody finishes starts before the first print leads here, so a stop in the middle leaves nothing for ever.
      if (!this.facts?.name && !this.#arrival) this.#came('en');
      return this.#ways.expects(kind, prints, known);
    });
  }
  keeps(num: Num, way: Way): Refusal | null {
    const no = this.bindTo(num); if (no) return no;
    this.changed();
    return this.#ways.keep(way);
  }
  /** An erased home answers too: its prints stop leading here at once, for the person who comes back. */
  async leaves(num: Num, prints: readonly string[]): Promise<Refusal | null> {
    const no = super.bindTo(num); if (no) return no;
    await this.#ways.leave(prints);
    return null;
  }

  // ── The link ──

  /** Owes one letter with a link. The answer says nothing of it. A try whose answer was lost comes again with the same `once`, and its letter is owed or has left already. */
  askLink(num: Num, asked: Asked, listed: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (!this.#ways.box(KIND)) return refuse('NOT_FOUND');
    if (asked.once && this.#hasAsked(asked.once)) return true;
    return this.write(() => {
      if (!this.facts?.name) this.#came(asked.lang);
      this.ctx.storage.kv.put('listed', listed);
      this.#links.owe(asked);
      return true;
    });
  }
  #hasAsked(once: string): boolean {
    return this.sql.exec(`SELECT 1 FROM owed WHERE kind = 'link' AND json_extract(ref, '$.once') = ?1
      UNION ALL SELECT 1 FROM links WHERE json_extract(what, '$.once') = ?1 LIMIT 1`, once).toArray().length > 0;
  }
  #came(lang: Lang): void {
    this.wakeFor('unfinished', Date.now() + UNFINISHED);
    this.ctx.storage.kv.put('arrival', { lang, asked: Date.now() } satisfies Arrival);
  }
  /** An account that nobody finished in 30 days since its last link ends. */
  #unfinished(): number | null {
    if (this.facts?.name) return null;
    const due = (this.#arrival?.asked ?? 0) + UNFINISHED;
    if (due > Date.now()) return due;
    this.finish();
    return null;
  }

  /** By each session that nobody has used yet: the sessions that it takes the place of, with the word that each one hears. « again » is for the same browser. */
  get #replaced(): Readonly<Record<string, Replaced>> { return this.ctx.storage.kv.get<Record<string, Replaced>>('again') ?? {}; }
  /** By each session: the print of the link that made it. */
  get #opened(): Readonly<Record<string, string>> { return this.ctx.storage.kv.get<Record<string, string>>('brought') ?? {}; }
  /** The first use of a session proves that its answer arrived. What it replaces ends here, and not before: until then, that browser goes on with what it has. */
  #arrived(id: string): void {
    const { [id]: old, ...others } = this.#replaced;
    if (old) this.write(() => {
      this.ctx.storage.kv.put('again', others);
      for (const [one, why] of Object.entries(old)) this.#end(one, why);
      if (Object.keys(old).length) this.says({ say: 'desk' });
    });
  }

  /** Spends the link and opens the session in one change: both are kept, or neither is. */
  enter(num: Num, print: string, by: Browser): { readonly next: string; readonly fresh: boolean; readonly marks: Marks | null } | Refusal {
    const no = this.bindTo(num); if (no) return no;
    try {
      return this.write(() => {
        const asked = this.#links.spend(print);
        if (!asked) return refuse('SIGN_IN');
        if (by.robot && by.mark !== asked.mark) throw new Robot();
        const mine = by.mark ? this.sql.exec<{ session: string }>('SELECT session FROM arrivals WHERE mark = ?', by.mark).toArray().map((one) => one.session) : [];
        // One link leaves one session, whoever brings it and with or without a mark.
        const opened = this.#opened, same = new Set([...mine, ...(by.before ? [by.before] : [])]), waiting = this.#replaced, old = new Set<string>();
        for (const id of new Set([...same, ...Object.keys(opened).filter((one) => opened[one] === print)])) {
          const unused = waiting[id];
          // Its answer was lost, so nobody holds it. What it was to replace waits for the new one.
          if (unused) this.#end(id);
          for (const one of unused ? Object.keys(unused) : [id]) old.add(one);
        }
        this.sessions.open(by.id, by.device);
        const live = new Set(this.sessions.list().map((one) => one.id)), still = <T>(all: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(all).filter(([id]) => live.has(id)));
        const ends = [...old].filter((id) => live.has(id)).map((id) => [id, same.has(id) ? 'again' : 'signed-out']);
        this.ctx.storage.kv.put('again', { ...still(waiting), [by.id]: Object.fromEntries(ends) as Replaced });
        this.ctx.storage.kv.put('brought', { ...still(opened), [by.id]: print });
        if (by.mark) this.sql.exec('INSERT INTO arrivals (session, mark) VALUES (?, ?)', by.id, by.mark);
        this.sql.exec('DELETE FROM arrivals WHERE session NOT IN (SELECT id FROM sessions)');
        if (!asked.marks) this.ctx.storage.kv.delete('hold');
        this.says({ say: 'desk' });
        return { next: asked.next, fresh: !this.facts?.name, marks: asked.marks };
      });
    } catch (e) {
      if (e instanceof Robot) return refuse('CLOSED');
      throw e;
    }
  }
  /** What the list of operators gave at this sign-in. Null takes it away. */
  holds(num: Num, hold: Hold | null): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (hold) this.ctx.storage.kv.put('hold', hold); else this.ctx.storage.kv.delete('hold');
    return true;
  }

  /** Whether this member is an operator now, for work that is written later with no request. It throws when the list is silent, and the caller tries again. */
  async operates(num: Num): Promise<boolean | Refusal> {
    const no = this.bindTo(num); if (no) return no;
    this.#lift();
    return this.facts?.standing === 'member' && (await operatorNow(this.env, this.ctx.storage.kv.get<Hold>('hold') ?? null));
  }

  // ── The sessions ──

  /** Asked at each request, by the gate. Null when the session is over. */
  readSession(num: Num, id: string): Seen | null | Refusal {
    const no = this.bindTo(num); if (no) return no.refused === 'NOT_FOUND' ? null : no;
    this.#lift();
    const session = this.sessions.read(id), facts = this.facts;
    if (session) this.#arrived(id);
    return session && { ...session, name: facts?.name ?? '', standing: facts?.standing ?? 'new', hold: this.ctx.storage.kv.get<Hold>('hold') ?? null };
  }
  renewSession(num: Num, id: string): Session | null | Refusal { return this.bindTo(num) ?? this.sessions.renew(id); }
  /** Signs one browser out. The link that brought it in ends too: it stays in the mail box, and it opened again for five minutes. */
  endSession(num: Num, id: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    return this.write(() => { this.sql.exec('DELETE FROM links WHERE print = ?', this.#opened[id] ?? ''); this.#end(id); this.says({ say: 'desk' }); return true; });
  }
  /** Ends one of this member's sessions, or all the others, with every link that is still good: the device that was cut may hold one. An id that is over, or that is nobody's, changes nothing. */
  endSessions(num: Num, mine: string, which: string): SessionStatus | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (!this.sessions.read(mine)) return refuse('SIGN_IN');
    const list = this.sessions.list().map((one) => one.id), ending = which === 'others' ? list.filter((id) => id !== mine) : list.filter((id) => id === which);
    if (ending.length || which === 'others') this.write(() => { this.#links.dropLinks(); for (const id of ending) this.#end(id); this.says({ say: 'desk' }); });
    return this.status(num, mine);
  }
  status(num: Num, mine: string): SessionStatus | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const { unread, waiting = 0, used, most } = this.glance();
    return { rows: this.sessions.list().map(({ id, device, signedIn, seen, ends }) => ({ id, device, signedIn, seen, ends, here: id === mine })), mail: { unread, waiting }, storage: { used, most } };
  }
  /** One session, its lines everywhere, and what the layers hold for it. */
  #end(id: string, why: 'signed-out' | 'again' = 'signed-out'): void {
    say(this.ctx, this.lines, { say: 'over', why } satisfies MineSays, { tag: sessionTag(id) });
    this.sessions.end(id);
    this.sql.exec('DELETE FROM arrivals WHERE session = ?', id);
    this.owe('sign:lobby', id, '');
    this.ended(id);
  }

  // ── Who this is ──

  /** What the page needs to know of the person who opens it. */
  me(num: Num, id: string): Omit<Me, 'operator'> | null | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const session = this.sessions.read(id), facts = this.facts, own = this.ctx.storage.kv.get<{ look?: Look; icons?: IconSet }>('settings');
    if (!session) return null;
    const suspended = facts?.standing === 'suspended' ? { suspended: { why: facts.why ?? '', until: facts.until ?? null } } : {};
    return { id: num, name: facts?.name ?? '', standing: facts?.standing ?? 'new', lang: facts?.name ? facts.lang : this.#arrival?.lang ?? 'en',
      look: own?.look ?? 'stripes', icons: own?.icons ?? 'workshop', session: id, signedIn: session.signedIn, ...suspended };
  }

  /** One line of the operator's console. `seen`: the last visit of a session that is still open, or the day the account was finished. */
  card(num: Num): { readonly name: string; readonly lang: Lang; readonly standing: Standing; readonly until: At | null; readonly joined: At; readonly seen: At } | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const { name = '', lang = this.#arrival?.lang ?? 'en', standing = 'new', until = null, joined = 0 } = this.facts ?? {};
    return { name, lang, standing, until, joined, seen: Math.max(joined, ...this.sessions.list().map((one) => one.seen)) };
  }

  /** The name, once. Asked again after an answer that was lost, it gives the name that was kept the first time. */
  join(num: Num, id: string, given: Join, at: From): Promise<Joined | Refusal> {
    const next = this.#joining.then(() => this.#join(num, id, given, at));
    this.#joining = next.catch(() => undefined);
    return next;
  }
  /** Null: go on. A person who left, a session that ended or a suspension stops here, before the name is asked for and again after. */
  #mayJoin(num: Num, id: string): Refusal | Joined | null {
    const no = this.bindTo(num); if (no) return no;
    if (!this.sessions.read(id)) return refuse('SIGN_IN');
    if (this.facts?.standing === 'suspended') return refuse('CLOSED');
    return this.facts?.name ? { id: num, name: this.facts.name } : null;
  }
  async #join(num: Num, id: string, { name: given, listed, online, sixteen, rules, lang, zone }: Join, at: From): Promise<Joined | Refusal> {
    const before = this.#mayJoin(num, id); if (before) return before;
    if (sixteen !== true) return refuse('BAD_REQUEST', 'sixteen');
    if (rules !== true) return refuse('BAD_REQUEST', 'rules');
    // The account is born here, so the board is asked again here. The addresses of the two lists always come in, and are not counted.
    const { OPERATORS, INVITED } = this.env, invited = await isListed(this.env, [OPERATORS, INVITED], this.ctx.storage.kv.get<string>('listed'));
    if (!invited && !at.open) return refuse('CLOSED', 'closed');
    const one = invited ? null : await mayStart(this.env, at.place), name = tidy(given);
    if (one && !one.ok) return refuse('WAIT', 'slow');
    const back = async (): Promise<void> => { if (one?.ok) await one.back().catch(() => undefined); };
    try { await ask(async () => directoryAt(this.env).claim('directory', num, name), patient(5), 'directory'); } catch (e) {
      await back();
      if (!(e instanceof Refused)) throw e;
      return refuse(e.word, e.why === 'empty' ? 'short' : e.why);
    }
    const after = this.#mayJoin(num, id); if (after) return await back(), after;
    return this.write(() => {
      const now = Date.now(), { kv } = this.ctx.storage;
      // The card says that members can invite who shows when they are online. The settings separate the two afterwards.
      kv.put('settings', { ...kv.get<object>('settings'), listed, online, chat: online });
      kv.put('agreed', { sixteen: now, rules: now });
      this.facts = { name, standing: 'member', lang, zone, joined: now };
      kv.delete('arrival');
      this.joined();
      this.says({ say: 'desk' });
      return { id: num, name };
    });
  }

  // ── What the operator decides ──

  /** A suspension ends every session and every link at once, erases nothing, and lifts by itself at `until`. `member` lifts it now. The same call twice is one change. */
  standing(num: Num, to: 'member' | 'suspended', why = '', until: At | null = null): Standing | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const was = this.facts;
    if (to === 'member') { if (was?.standing === 'suspended') this.#restore(was); return this.facts?.standing ?? 'new'; }
    if (until !== null && !(until > Date.now())) return refuse('BAD_REQUEST', 'until');
    if (was?.standing === 'suspended' && was.why === why && was.until === until) return 'suspended';
    this.write(() => {
      if (until !== null) this.wakeFor('standing', until);
      this.facts = { name: '', lang: this.#arrival?.lang ?? 'en', zone: 'UTC', joined: 0, ...was, standing: 'suspended', why, until };
      this.#endEvery({ say: 'over', why: 'suspended', suspended: { why, until } });
    });
    return 'suspended';
  }
  #restore({ why: _why, until: _until, ...facts }: Facts): void { this.write(() => { this.facts = { ...facts, standing: facts.name ? 'member' : 'new' }; }); }
  /** Lifts a suspension whose time has come, at the alarm or at the first request after it. */
  #lift(): number | null {
    const facts = this.facts;
    if (facts?.standing !== 'suspended' || !facts.until) return null;
    if (facts.until > Date.now()) return facts.until;
    this.#restore(facts);
    return null;
  }
  /** Every session, every link and every line, in the caller's change. `last`: what the pages that are open hear before their line closes. */
  #endEvery(last: MineSays): void {
    this.says(last);
    this.sessions.endEvery();
    this.#links.dropLinks();
    this.sql.exec('DELETE FROM arrivals');
    this.ctx.storage.kv.delete('again');
    this.ctx.storage.kv.delete('brought');
    this.owe('sign:lobby', EVERY, '');
    this.ended(null);
  }

  /** Shuts the address of this member out of the board, or opens it again. What it gives back opens the address once the member is gone: `unbar` of barred.ts. */
  async bar(num: Num, yes: boolean): Promise<{ readonly prints: readonly string[] } | Refusal> {
    const no = this.bindTo(num); if (no) return no;
    const prints = this.sql.exec<{ print: string }>("SELECT print FROM prints WHERE state <> 'former'").toArray().map((one) => one.print);
    if (yes) this.write(() => this.#links.dropLinks());
    try { await (yes ? shut : open)(this.env, prints, num); } catch (e) { if (e instanceof Refused) return refuse(e.word); throw e; }
    return { prints };
  }

  // ── A letter of the board by email ──

  /** Owes one letter to this member. `key` is the caller's: the same one is one letter. */
  sendLetter(num: Num, key: string, name: LetterName, values: Values): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (!KEY.test(key) || !Object.hasOwn(LETTERS, name)) return refuse('BAD_REQUEST', 'letter');
    return this.write(() => { this.owe('sign:letter', key, JSON.stringify({ name, values })); return true; });
  }
  /** Sends one now, for a member who is leaving too. « later »: the letters of the day are used up, or the mail service is silent. What will never leave counts as sent, and our log has why. */
  protected async letter(name: LetterName, values: Values, key: string): Promise<'sent' | 'later'> {
    return await this.#send(name, values, `${this.num}:${key}`) === 'later' ? 'later' : 'sent';
  }
  async #send(name: LetterName, values: Values, key: string, operator = false): Promise<'sent' | 'never' | 'later'> {
    const box = this.#ways.box(KIND), facts = this.facts, newcomer = !facts?.name;
    if (!box) return 'never';
    return send(this.env, { num: this.num, box, newcomer, operator, lang: newcomer ? this.#arrival?.lang ?? 'en' : facts.lang, name, values, key });
  }

  // ── The member's own line ──

  /** The door opens it, once the gate has said who calls. The session is read here again. */
  override fetch(request: Request): Response {
    const seat = this.lines.seatIn(request);
    if (!seat || this.bindTo(this.num) || !this.sessions.read(seat.person)) return exit(new Refused('SIGN_IN'));
    const first = !this.#pages().length, answer = this.lines.take(request, [sessionTag(seat.person)]);
    if (first && answer.webSocket) this.ctx.storage.transactionSync(() => this.present(true));
    return answer;
  }
  /** The page says nothing on this line but its sign of life, which the platform answers. A line whose session ended closes here. */
  override webSocketMessage(line: WebSocket): void { this.lines.of(line); }
  override webSocketClose(line: WebSocket, code: number): void { this.lines.closed(line, code); this.#left(line); }
  override webSocketError(line: WebSocket): void { this.#left(line); }
  #pages(but?: WebSocket): WebSocket[] { return this.ctx.getWebSockets().filter((one) => one !== but && one.readyState === WebSocket.OPEN); }
  #left(line: WebSocket): void { if (!this.bindTo(this.num) && !this.#pages(line).length) this.ctx.storage.transactionSync(() => this.present(false)); }

  /** Tells every open page of this member that something changed. Another object calls `tell`, and a layer calls `says`. */
  tell(num: Num, words: MineSays): true | Refusal { return this.bindTo(num) ?? (this.says(words), true); }
  protected says(words: MineSays): void { say(this.ctx, this.lines, words); }
}

