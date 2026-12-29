// follows: owner, door, edge
import { isRefusal, exit, refuse, Refused, type Refusal, type Word } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { Gauge, nightAfter } from '#hub-core/object/ceiling';
import { erased, eraseHere } from '#hub-core/object/erase';
import { Lines, type Seat } from '#hub-core/object/lines';
import type { Handler } from '#hub-core/outbox';
import { CLOSED } from '#hub-core/page/closing';
import { sessionTag } from '#hub-core/session/person';
import type { Step } from '#hub-core/steps';
import { isPerson } from '#hub-core/vault/person';
import { BOARD, boardAt, conferenceAt, deskAt, personAt } from '../ask';
import { iconFor } from '../icons';
import type { Place, Shut, Trail } from '../inside';
import { Kept } from '../kept';
import { say } from '../say';
import { FORMER, type Can, type Num, type Page, type PersonRef, type Role } from '../shapes/base';
import type { Branch, ConferenceChange, ConferenceView, RightRow } from '../shapes/conf';
import type { Dress, Entry, Folder, HomeView } from '../shapes/home';
import type { ConferenceSays } from '../shapes/lines';
import { atLeast, borrowed, canOf, closed, common, doorsOf, isPublic, markOf, roleOf, type ActIn, type Founding, type Open } from './rules';

export type { ActIn } from './rules';
/** The entry `about`: what a conference is. `ended`: it was taken away, and every question about it is answered as if it had never existed. */
export interface About extends Open {
  readonly name: string; readonly about: string; readonly parent: string | null; readonly icon: string; readonly kind: Branch['kind']; readonly order: number;
  readonly supervised: boolean; readonly made: number; readonly by: PersonRef; readonly ended?: number;
  /** Who wrote the description, null for the board. A conference made before this was kept says nothing, and it is then its maker. */
  readonly wrote?: Num | null;
  /** The BBS of a member (`kind` is « home »): its one switch, its dress and its folders. */
  readonly home?: Dress & { readonly entry: Entry; readonly folders: readonly Folder[] };
}
/** The entry `now`. `v` changes with every list, `w` when a post that was already there changes, `top` is the highest number given, `last` the newest one that readers can open. */
export interface Now { readonly v: number; readonly w: number; readonly top: number; readonly last: number; readonly at: number; readonly live: number }
/** What the Worker keeps for one second of a conference that every member may read. `aside`: the marks of those who see it otherwise, who ask the conference itself. Null: too many, so all ask. */
export interface Face { readonly v: number; readonly w: number; readonly view: Omit<ConferenceView, 'role' | 'can'>; readonly aside: readonly number[] | null }

const STEPS: readonly Step[] = [
  // One place for each person who has a role of their own here.
  { name: 'rights', sql: 'CREATE TABLE rights (who TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID; CREATE INDEX rights_role ON rights (role)' },
  // The conferences inside this one.
  { name: 'inside', sql: 'CREATE TABLE inside (id TEXT PRIMARY KEY) WITHOUT ROWID' },
];
/** The line of a member also says which session opened it, and it ends with that session. */
export interface Held extends Seat { readonly session?: string }
/** `giver`: who gave this role last (`late.ts`). */
type Own = { role: Role; giver: Num | null };
const FEW = 2000, ROWS = 500, GAP = 1000, CROWD = 100;

/** What another object answered. « Not found » is the end of the work when its owner is gone, and anything else is tried again. */
export async function served(call: PromiseLike<unknown>, gone = false): Promise<void> {
  const said = await call;
  if (isRefusal(said) && !(gone && said.refused === 'NOT_FOUND')) throw new Refused(said.refused as Word, said.why);
}

/** What a conference is, who may do what in it, and its lines. `null` is a visitor. */
export abstract class ConferenceBase extends Kept {
  static override readonly STEPS: readonly Step[] = [...Kept.STEPS, ...STEPS];
  protected readonly lines = new Lines(this.ctx, (at) => this.wakeFor('lines', at));
  readonly #gauge = new Gauge(this.ctx, 'Conference', this.env.CEILINGS);
  #movedAt = 0;
  #face: Face | null | undefined;

  protected override jobs(): Readonly<Record<string, Job>> {
    // A conference that nobody writes in is not woken each night to be measured.
    return { ...super.jobs(), lines: this.lines.job, ceiling: { seconds: 30, run: async (signal) => { await this.#gauge.job.run(signal); return null; } } };
  }
  protected override owes(): Readonly<Record<string, Handler>> {
    return {
      ...super.owes(),
      'conf:plant': async () => { const b = this.branch; await served(b ? boardAt(this.env).plant(BOARD, b) : boardAt(this.env).uproot(BOARD, this.me)); },
      'conf:moved': async () => {
        const free = this.#movedAt + GAP, now = this.now;
        if (!this.about) return;
        if (Date.now() < free) return { again: free };
        this.#movedAt = Date.now();
        await served(boardAt(this.env).moved(BOARD, this.me, now.last, now.at));
      },
      'conf:seat': async ({ target }) => this.#seat(target),
      'conf:within': async ({ target }) => this.#within(target),
      'conf:unnest': async ({ target }) => served(conferenceAt(this.env, target).unnest(target, this.me), true),
      // Somebody who made this BBS runs it no more, or it ended: they may make another one.
      'conf:homeless': async ({ target }) => served(personAt(this.env, target).homeless(target, this.me), true),
      'conf:note': async ({ ref }) => served(deskAt(this.env).note('desk', JSON.parse(ref) as Trail)),
    };
  }

  // ── What it holds ──
  protected get me(): string { return this.ctx.id.name ?? ''; }
  protected get about(): About | null { const a = this.ctx.storage.kv.get<About>('about'); return a && !a.ended ? a : null; }
  protected get now(): Now { return this.ctx.storage.kv.get<Now>('now') ?? { v: 1, w: 1, top: 0, last: 0, at: 0, live: 0 }; }
  protected set now(value: Now) { this.ctx.storage.kv.put('now', value); }
  /** How many posts wait for a yes. */
  protected waiting(): number { return 0; }
  /** What the BBS of a member shows of itself. Undefined for any other conference. */
  protected homeOf(_about: About): HomeView | undefined { return undefined; }
  /** How many people ask to join it. */
  protected asking(): number { return 0; }
  /** Those who see a post that others do not: their own that waits, or that was removed. */
  protected particular(_most: number): readonly Num[] { return []; }
  protected override write<T>(work: () => T): T {
    this.wakeFor('ceiling', nightAfter());
    this.#face = undefined;
    try { return super.write(work); } finally { this.#face = undefined; }
  }
  #back = false;
  /**
   * A copy came back, and the object is still closed to everybody. Our own erase and our own closing go through the same methods as every day, so the door lets them in for this one stretch.
   * No wait inside, so nobody else can enter with them.
   */
  protected inside(work: () => void): void { this.#back = true; try { work(); } finally { this.#back = false; } }
  protected override bindTo(account: string): Refusal | undefined { return this.#back && account === this.me ? undefined : super.bindTo(account); }
  /** The first line of each public method: it is this conference, and it is here. */
  protected known(id: string): Refusal | undefined {
    const no = this.bindTo(id) ?? (this.about ? undefined : refuse('NOT_FOUND'));
    if (!no) this.#gauge.call();
    return no;
  }
  protected roleHere(who: Num | null, staff = false): Role {
    const about = this.about;
    if (!about) return 'none';
    return roleOf(about, who, (who === null ? undefined : this.own(who))?.role ?? null, staff, !staff || !closed(about) || this.controllers() > 0);
  }
  protected can(who: Num | null, staff = false): Can { return canOf(this.roleHere(who, staff), who === null && !staff); }
  protected own(who: Num): Own | undefined { return this.sql.exec<Own>('SELECT role, giver FROM rights WHERE who = ?', who).toArray()[0]; }
  /** The one controller, when there is exactly one. */
  get #alone(): Num | null { const all = this.sql.exec<{ who: Num }>("SELECT who FROM rights WHERE role = 'controller' LIMIT 2").toArray(); return all.length === 1 ? all[0]!.who : null; }
  /** A closed conference that nobody runs any more. The operator may then open it. */
  protected unled(): boolean { const about = this.about; return about !== null && closed(about) && this.controllers() === 0; }
  protected controllers(): number { return this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM rights WHERE role = 'controller'").one().n; }
  #crowd({ made }: About): { made: number; members: number } { return { made, members: this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM rights WHERE role <> 'none'").one().n }; }
  protected get branch(): Branch | null {
    const a = this.about, { last, at } = this.now, portal = a?.home?.folders.some((f) => f.shelf && f.shelf !== 'events') && { portal: true as const };
    const home = a?.home && { entry: a.home.entry, theme: a.home.theme, art: a.home.art, by: a.by, ...this.#crowd(a), ...portal };
    // A BBS that one asks to join shows its card, and no number of what is written there.
    const card = a !== null && home?.entry === 'ask' && !a.covered, shown = a !== null && (card || (!closed(a) && a.everyone !== 'none'));
    if (!shown) return null;
    const { name, parent, about, icon, kind, order } = a, open = isPublic(a);
    return { id: this.me, name, parent, about, icon, kind, open, last: card ? 0 : last, at: card ? 0 : at, order, ...(home && { home }) };
  }
  #viewOf(a: About): Face['view'] {
    const { last, at, live } = this.now, { name, about, parent, icon, kind, order, supervised, everyone, visitors, made, by } = a;
    const home = this.homeOf(a);
    const doors = { open: isPublic(a), hidden: closed(a), supervised, everyone, visitors };
    return { id: this.me, name, about, parent, icon, kind, order, ...doors, made, by, last, at, count: live, pending: 0, ...(home && { home }) };
  }
  protected viewAs(role: Role, visitor = false): ConferenceView {
    const can = canOf(role, visitor), view = this.#viewOf(this.about!), asks = can.rights && view.home ? this.asking() : 0;
    return { ...view, role, can, pending: can.approve ? this.waiting() : 0, ...(view.home && asks && { home: { ...view.home, asks } }) };
  }

  // ── Questions ──
  /** `parent` may name a closed conference: a door gives it only to who may see that one too (`parentFor` of copies.ts). */
  view(id: string, who: Num | null, staff = false): ConferenceView | Refusal {
    const no = this.known(id); if (no) return no;
    const role = this.roleHere(who, staff);
    return atLeast(role, 'browser') ? this.viewAs(role, who === null && !staff) : refuse('NOT_FOUND');
  }
  /** Its newest number, for the Desktop of a member who has a place here. Light: nothing else is read. */
  last(id: string, who: Num): { last: number; at: number; card?: Pick<Branch, 'about' | 'icon' | 'home'> } | Refusal {
    const no = this.may(id, who, 'list'); if (isRefusal(no)) return no;
    const { home, icon, about, by } = this.about!, crowd = this.#crowd(this.about!), { last, at } = this.now;
    return { last, at, ...(home && { card: { about, icon, home: { entry: home.entry, theme: home.theme, art: home.art, by, ...crowd } } }) };
  }
  /** Asked again just before each write and each download. A closed conference answers « not found » to who has no place there. */
  may(id: string, who: Num | null, act: ActIn, staff = false): Role | Refusal {
    const no = this.known(id); if (no) return no;
    const role = this.roleHere(who, staff), can = canOf(role, who === null && !staff);
    if (!can.list) return refuse('NOT_FOUND');
    return can[act] ? role : refuse('CLOSED', act === 'post' ? 'reader' : undefined);
  }
  /** Who alone runs this conference, for somebody who has a place in it. */
  alone(id: string, who: Num): Num | null | Refusal {
    const no = this.known(id); if (no) return no;
    return (this.own(who)?.role ?? 'none') === 'none' ? refuse('NOT_FOUND') : this.#alone;
  }
  seatOf(id: string, who: Num): Role | Refusal { return this.known(id) ?? this.roleHere(who); }
  /** Null: a conference that not everybody reads, or none at all. The two are one answer, and the caller then asks for itself. */
  face(id: string): Face | null | Refusal {
    const no = this.known(id); if (no) return no.refused === 'NOT_FOUND' ? null : no;
    if (this.#face === undefined) {
      const a = this.about!, { v, w } = this.now;
      const some = common(a) ? new Set([...this.sql.exec<{ who: Num }>('SELECT who FROM rights LIMIT ?', FEW + 1).toArray().map((r) => r.who), ...this.particular(FEW + 1)]) : null;
      this.#face = some && { v, w, view: this.#viewOf(a), aside: some.size > FEW ? null : [...some].map((who) => markOf(id, who)) };
    }
    return this.#face;
  }

  // ── What changes it ──
  /** Made once, by its first controller, or by the board itself (`by.id` is null). The same call twice changes nothing. */
  open(id: string, by: PersonRef, what: Founding): (ConferenceView & { readonly checkedLayout?: true }) | Refusal {
    const no = this.bindTo(id); if (no) return no;
    const saved = this.ctx.storage.kv.get<About>('about'), prior = what.earlier;
    if (saved) {
      // Only the board can refresh its own original titles. Leave private, ended and customised conferences alone.
      if (prior && by.id === null && saved.by.id === null && !saved.wrote && !saved.ended && saved.kind === 'talk' && saved.parent === null
        && isPublic(saved) && saved.everyone === 'contributor' && !saved.supervised && saved.name === prior.name && saved.about === prior.about && saved.icon === prior.icon) {
        this.write(() => this.settle({ ...saved, name: what.name, about: what.about, icon: what.icon ?? saved.icon, order: what.order ?? saved.order }));
      }
      const view = this.view(id, by.id, by.id === null);
      // An older object returns its original view without checking the requested layout.
      return prior && by.id === null && !isRefusal(view) ? { ...view, checkedLayout: true } : view;
    }
    if (by.id !== null && erased(this.ctx.storage, by.id)) return refuse('NOT_FOUND');
    if (what.home && borrowed(what.name, this.env.BOARD)) return refuse('BAD_REQUEST', 'taken');
    const { name, about, parent, hidden, supervised, kind = 'talk', everyone = 'contributor', visitors = 'none', order = 1000, covered = false, home } = what;
    const made = Date.now(), icon = what.icon ?? iconFor(home ? 'home' : kind);
    this.write(() => {
      this.ctx.storage.kv.put('about', { name, about, parent, hidden, covered, supervised, kind, icon, everyone, visitors, order, made, by, wrote: by.id,
        ...(home && { ...doorsOf(home.entry), kind: 'home' as const, home: { ...home, folders: [] } }) } satisfies About);
      this.now = { v: 1, w: 1, top: 0, last: 0, at: made, live: 0 };
      if (by.id !== null) this.place(by.id, by.name, 'controller', by.id);
      this.owe('conf:plant', BOARD, '');
    });
    return this.viewAs(by.id === null ? 'controller' : this.roleHere(by.id));
  }
  change(id: string, by: PersonRef, what: ConferenceChange, staff = false): ConferenceView | Refusal {
    const no = this.may(id, by.id, 'rights', staff); if (isRefusal(no)) return no;
    const { entry, ...given } = what, { home } = this.about!;
    // A home has one switch. The doors of the other conferences would open it behind its back, and its own means nothing to them.
    if (home ? given.hidden !== undefined || given.everyone !== undefined || given.visitors !== undefined : entry !== undefined) return refuse('CLOSED');
    if (home && given.name !== undefined && borrowed(given.name, this.env.BOARD)) return refuse('BAD_REQUEST', 'taken');
    // An operator alone opens a conference to people with no account.
    if (what.visitors && what.visitors !== 'none' && what.visitors !== this.about!.visitors && !staff) return refuse('CLOSED');
    this.write(() => {
      const was = this.about!, wrote = what.about !== undefined && what.about !== was.about;
      // What an operator writes in a conference where they run nothing themselves is the board's.
      this.settle({ ...was, ...given, ...(entry && was.home && { ...doorsOf(entry), home: { ...was.home, entry } }), ...(wrote && { wrote: this.roleHere(by.id) === 'controller' ? by.id : null }) });
      this.note(by.id, 'conference changed', this.me, Object.keys(what).join(', '));
    });
    this.recheck();
    return this.viewAs(no);
  }
  /**
   * The new state of the conference, and all that follows from it: the tree, the places on each Desktop, the conferences inside.
   * What is written while it is private is for the people in it, so visitors lose their right in the same act. An operator gives it again once it is open.
   */
  protected settle(given: About): void {
    const was = this.about!, moved = closed(was) !== closed(given), next: About = closed(given) || (closed(was) && given.visitors === was.visitors) ? { ...given, visitors: 'none' } : given;
    this.ctx.storage.kv.put('about', next);
    this.touch(true);
    this.owe('conf:plant', BOARD, '');
    if (moved) for (const { id } of this.sql.exec<{ id: string }>('SELECT id FROM inside').toArray()) this.owe('conf:within', id, '');
    // While nobody else gets in, a « none » says nothing on a Desktop. It does once the others do.
    const seats = moved || was.name !== next.name || was.parent !== next.parent || (was.everyone === 'none') !== (next.everyone === 'none');
    if (seats) this.#seats();
    if (moved || was.name !== next.name) this.owe('conf:waits', 'desk', '');
  }
  #seats(): void { for (const { who } of this.sql.exec<{ who: Num }>('SELECT who FROM rights').toArray()) this.owe('conf:seat', who, ''); }
  /** A new name for the edge copies. `old`: a post that was already there reads otherwise. */
  protected touch(old: boolean): number { const { now } = this, v = now.v + 1; this.now = { ...now, v, w: old ? now.w + 1 : now.w }; return v; }

  /** Who has a role of their own, the newest first. `next` is the place of the last row, so a right that changes between two pages hides nobody. */
  rights(id: string, who: Num | null, staff = false, next: string | null = null): Page<RightRow> | Refusal {
    const no = this.may(id, who, 'rights', staff); if (isRefusal(no)) return no;
    const dot = next?.indexOf('.') ?? 0, at = next ? Number(next.slice(0, dot)) : Number.MAX_SAFE_INTEGER, after = next?.slice(dot + 1) ?? '';
    const rows = this.sql.exec<{ who: Num; name: string; role: Role; at: number }>(
      'SELECT * FROM rights WHERE at < ? OR (at = ? AND who > ?) ORDER BY at DESC, who LIMIT ?', at, at, after, ROWS + 1).toArray();
    const page = rows.slice(0, ROWS), last = page.at(-1);
    return { rows: page.map((r) => ({ who: { id: r.who, name: r.name }, role: r.role, at: r.at })), next: rows.length > ROWS && last ? `${last.at}.${last.who}` : null };
  }
  /**
   * Gives a role by name. `none` shuts the door to this person: the line stays in the list, and it still holds when the conference opens one day.
   * `away` takes the line off, and so does the role that everybody has in a conference that everybody sees.
   */
  setRight(id: string, by: PersonRef, person: { readonly id: Num; readonly name: string }, role: Role | 'away', staff = false): Page<RightRow> | Refusal {
    const no = this.may(id, by.id, 'rights', staff); if (isRefusal(no)) return no;
    if (erased(this.ctx.storage, person.id)) return refuse('BAD_REQUEST', 'who');
    const about = this.about!;
    if (role !== 'controller' && this.#last(person.id, staff)) return refuse('CHANGED', 'kept');
    this.write(() => {
      // In a home, a row says that somebody joined. It stays, even with the role that everybody has.
      const off = role === 'away' || (role !== 'none' && !about.home && !closed(about) && role === about.everyone);
      this.place(person.id, person.name, off ? null : role, by.id);
      this.note(by.id, 'right given', this.me, `${person.id}: ${role}`);
    });
    this.recheck(person.id);
    // Somebody who gave their own right away sees the list no more.
    const after = this.rights(id, by.id, staff);
    return isRefusal(after) ? { rows: [], next: null } : after;
  }
  /** A member gives back the place that somebody gave them. It asks for no right but the place itself, and the controllers see « none ». */
  leave(id: string, by: PersonRef & { readonly id: Num }, staff = false): true | Refusal {
    const no = this.may(id, by.id, 'list'); if (isRefusal(no)) return no;
    if ((this.own(by.id)?.role ?? 'none') === 'none') return refuse('CLOSED');
    if (this.#last(by.id, staff)) return refuse('CHANGED', 'kept');
    // Somebody who leaves a home may join it again. The « none » of those who run it is the one that holds.
    this.write(() => { this.place(by.id, by.name, this.about!.home ? null : 'none', by.id); this.note(by.id, 'right given', this.me, `${by.id}: none`); });
    this.recheck(by.id);
    return true;
  }
  /** Somebody always runs a conference. The last one names another first. */
  #last(who: Num, staff: boolean): boolean { return this.own(who)?.role === 'controller' && this.controllers() === 1 && !(staff && !closed(this.about!)); }
  protected place(who: Num, name: string, role: Role | null, giver: Num | null): void {
    this.#led(() => {
      if (role) this.sql.exec('DELETE FROM asks WHERE who = ?', who);
      if (role) this.sql.exec('INSERT OR REPLACE INTO rights (who, name, role, at, giver) VALUES (?, ?, ?, ?, ?)', who, name, role, Date.now(), giver);
      else this.sql.exec('DELETE FROM rights WHERE who = ?', who);
    });
    this.owe('conf:seat', who, '');
    // Its card says about how many people are in: each one up to ten, then every ten, then every hundred. Each new card makes every open page ask for the tree.
    if (this.about?.home) { const { members } = this.#crowd(this.about); if (members % 10 ** (String(members).length - 1) === 0) this.owe('conf:plant', BOARD, ''); }
    if (role !== 'controller' && this.about?.home && this.about.by.id === who) this.owe('conf:homeless', who, '');
  }
  /** Inside a write. When a closed conference is run by others than before, the operator hears whether somebody still runs it, and each Desktop who runs it alone. */
  #led(work: () => void): void {
    const lead = (): string => `${this.controllers()} ${this.#alone ?? ''}`, was = lead();
    work();
    if (!this.about || !closed(this.about) || lead() === was) return;
    this.owe('conf:waits', 'desk', '');
    this.#seats();
  }

  /** The first call says how many conferences are inside. With `sure`, it ends: those inside go up one place, and its posts leave. */
  end(id: string, by: PersonRef, sure: boolean, staff = false): { inside: number; done: boolean } | Refusal {
    const no = this.may(id, by.id, 'rights', staff); if (isRefusal(no)) return no;
    const about = this.about!, inside = this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM inside').one().n;
    if (!sure) return { inside, done: false };
    this.write(() => {
      this.note(by.id, 'conference ended', this.me, '');
      const home = about.home && { home: { ...about.home, folders: [] } };
      this.ctx.storage.kv.put('about', { ...about, name: '', about: '', by: { id: null, name: '' }, wrote: null, ended: Date.now(), ...home } satisfies About);
      this.owe('conf:plant', BOARD, '');
      if (about.parent) this.owe('conf:unnest', about.parent, '');
      if (about.home && about.by.id) this.owe('conf:homeless', about.by.id, '');
      for (const { id: child } of this.sql.exec<{ id: string }>('SELECT id FROM inside').toArray()) this.owe('conf:within', child, '');
      for (const { who } of this.sql.exec<{ who: Num }>('SELECT who FROM rights').toArray()) this.owe('conf:seat', who, '');
      this.sql.exec('DELETE FROM rights');
      this.sql.exec('DELETE FROM inside');
      this.ending();
    });
    this.lines.end();
    return { inside, done: true };
  }
  /** In the write that ends the conference. */
  protected ending(): void { /* the layer of the posts */ }
  /** The operator decided for what stands before the first post, whose number is 0. */
  protected shutFront(_how: Shut, _file?: string): true | Refusal { return refuse('NOT_FOUND'); }

  // ── One conference inside another. Asked by our own objects and by the door that makes one ──
  /** A place for a new one, when this person may make one here. `covered`: this one is closed, so the new one is. */
  adopt(id: string, who: Num, child: string, staff = false): { covered: boolean } | Refusal {
    const no = this.may(id, who, 'remove', staff); if (isRefusal(no)) return no;
    if (this.about!.home) return refuse('CLOSED'); // it has folders, and no conference inside
    this.write(() => this.sql.exec('INSERT OR IGNORE INTO inside (id) VALUES (?)', child));
    return { covered: closed(this.about!) };
  }
  nest(id: string, child: string): { covered: boolean } | Refusal {
    const no = this.known(id); if (no) return no;
    this.write(() => this.sql.exec('INSERT OR IGNORE INTO inside (id) VALUES (?)', child));
    return { covered: closed(this.about!) };
  }
  unnest(id: string, child: string): true | Refusal { return this.bindTo(id) ?? (this.write(() => this.sql.exec('DELETE FROM inside WHERE id = ?', child)), true); }
  /**
   * What stands around this one: which conference, and whether it is closed. `ended`: the closed conference around it that has just ended.
   * What it protected stays closed: this one is private by itself from now on, and those who have a place in it keep it.
   */
  within(id: string, parent: string | null, covered: boolean, ended: string | null = null): true | Refusal {
    const no = this.known(id); if (no) return no.refused === 'NOT_FOUND' ? true : no;
    const about = this.about!;
    const alone = ended !== null && about.parent === ended;
    if (!alone && about.parent === parent && about.covered === covered) return true;
    this.write(() => this.settle({ ...about, parent, covered, ...(alone && { hidden: true, everyone: 'none', visitors: 'none' }) }));
    this.recheck();
    return true;
  }
  async #within(child: string): Promise<void> {
    const about = this.about, was = this.ctx.storage.kv.get<About>('about'), up = was?.parent ?? null;
    let parent: string | null = about ? this.me : up, covered = about ? closed(about) : false;
    if (!about && up) {
      const said = await conferenceAt(this.env, up).nest(up, child);
      if (isRefusal(said)) { if (said.refused !== 'NOT_FOUND') throw new Refused(said.refused); parent = null; } else covered = said.covered;
    }
    await served(conferenceAt(this.env, child).within(child, parent, covered, !about && was && closed(was) ? this.me : null));
  }
  /** The place of one person, as it is now, laid on their Desktop. */
  async #seat(who: Num): Promise<void> {
    const parent = await this.parentFor(who), about = this.about, person = personAt(this.env, who);
    const own = this.own(who), shut = !about || !own || (own.role === 'none' && (closed(about) || about.everyone === 'none'));
    if (shut) return served(person.unseat(who, this.me), true);
    const place: Place = { conference: this.me, name: about.name, parent, last: this.now.last, hidden: closed(about), role: own.role, by: own.giver, alone: this.#alone };
    await served(person.seat(who, place), true);
  }
  /** The conference around this one, or null when it is closed to this person: its number alone would say that it exists. */
  protected async parentFor(who: Num): Promise<string | null> {
    const about = this.about;
    if (!about?.parent || !about.covered) return about?.parent ?? null;
    const said = await conferenceAt(this.env, about.parent).may(about.parent, who, 'list');
    if (isRefusal(said) && said.refused === 'TRY_AGAIN') throw new Refused('TRY_AGAIN');
    return isRefusal(said) ? null : about.parent;
  }

  /** One line of the operator's log. Of a closed conference it says the act, and neither a name nor a reason. */
  protected note(who: Num | null, act: string, on: string, why: string): void {
    const line: Trail = { who: who ?? 'board', act, on, why: closed(this.about!) ? 'In a private conference' : why, at: Date.now() };
    this.owe('conf:note', crypto.randomUUID(), JSON.stringify(line));
  }

  // ── The lines ──
  #whoOf(seat: Seat): Num | null { return isPerson(seat.person) ? seat.person : null; }
  /** The door opened it for this person. The right is asked here, and visitors never take the last half of the room. */
  override fetch(request: Request): Response {
    const seat = this.lines.seatIn(request) as Held | null, no = this.known(this.me);
    if (!seat || no) return exit(new Refused(no?.refused ?? 'NOT_FOUND'));
    const who = this.#whoOf(seat);
    if (!this.can(who, seat.rights.includes('staff')).list) return exit(new Refused('NOT_FOUND'));
    if (who === null && this.ctx.getWebSockets().length >= (this.env.CEILINGS.Conference?.lines ?? 0) / 2) return exit(new Refused('WAIT'));
    return this.lines.take(request, seat.session ? [sessionTag(seat.session)] : []);
  }
  /** A session of this member ended, or all of them: null. Its lines close here too. */
  close(id: string, who: Num, session: string | null): true | Refusal {
    const no = this.bindTo(id); if (no) return no;
    if (session === null) this.lines.closeOf(who, 'notAllowed');
    else for (const line of this.ctx.getWebSockets(sessionTag(session))) if (this.lines.of(line)?.person === who) line.close(CLOSED.notAllowed, 'notAllowed');
    return true;
  }
  override webSocketMessage(): void { /* a page sends its sign of life alone, and the platform answers it */ }
  override webSocketClose(line: WebSocket, code: number): void { this.lines.closed(line, code); }
  /** To every line. In a crowd it says about how many hear it, so that the pages ask one after the other. A small figure stays here: in a private conference it would tell who is there. */
  protected tell(words: ConferenceSays): number {
    const crowd = Math.floor(this.ctx.getWebSockets().length / CROWD) * CROWD;
    return say(this.ctx, this.lines, crowd ? { ...words, here: crowd } : words);
  }
  /** A right changed, for everybody or for one person: the lines of who may no longer see it close now, and the others ask what they may do. */
  protected recheck(only?: Num): void {
    const out = new Set<string>();
    for (const line of this.ctx.getWebSockets()) {
      const seat = this.lines.of(line);
      if (seat && (!only || seat.person === only) && !this.can(this.#whoOf(seat), seat.rights.includes('staff')).list) out.add(seat.person);
    }
    for (const person of out) this.lines.closeOf(person, 'notAllowed');
    if (only) say(this.ctx, this.lines, { say: 'about' } satisfies ConferenceSays, { who: (seat) => seat.person === only }); else this.tell({ say: 'about' });
  }

  /** The account of this member ended: their place, their name, the description that they wrote and their lines leave. The name of the conference stays with the people in it. */
  forget(id: string, who: Num): { gone: number; more: boolean } | Refusal {
    const no = this.bindTo(id); if (no) return no;
    const { storage } = this.ctx, about = storage.kv.get<About>('about');
    if (!about) return { gone: 0, more: false };
    const gone = this.write(() => eraseHere(storage, who, () => {
      let rowsWritten = 0;
      this.#led(() => { ({ rowsWritten } = this.sql.exec('DELETE FROM rights WHERE who = ?', who)); });
      this.sql.exec('UPDATE rights SET giver = NULL WHERE giver = ?', who);
      const mine = about.by.id === who, wrote = (about.wrote === undefined ? about.by.id : about.wrote) === who;
      this.sql.exec("DELETE FROM owed WHERE kind = 'conf:seat' AND target = ?", who);
      if (mine || wrote) {
        storage.kv.put('about', { ...about, ...(mine && { by: { id: null, name: FORMER } }), ...(wrote && { about: '', wrote: null }) } satisfies About);
        this.touch(false);
        if (wrote || (mine && about.home)) this.owe('conf:plant', BOARD, ''); // the card of a home says who made it
      }
      return (rowsWritten ? 1 : 0) + (mine || wrote ? 1 : 0);
    }).gone);
    if (this.about?.about === '' && about.about) this.recheck();
    this.lines.closeOf(who, 'notAllowed');
    return { gone, more: false };
  }
}
