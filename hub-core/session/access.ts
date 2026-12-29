// follows: door, apart, rule
import { ask } from '#hub-core/door/private';
import { isRefusal, refuse, Refused, type Refusal, type Word } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import { words } from '#hub-core/log';
import { BaseObject } from '#hub-core/object/base';
import { nameOf } from '#hub-core/object/name';
import { addressOf, mailboxOf } from '#hub-core/session/link';
import type { Step } from '#hub-core/steps';
import { Closed, numberOf, type Ring } from '#hub-core/vault/ring';

const { log, failed } = words({ events: ['access_differed'], codes: ['COMPARE_LATE'] });

// ── The roles, as the project writes them. Plain functions. ──

/** `rights` are the words of the door's table. `gives` are the roles that this one may give and take. `ours` marks our own people, and `domain` a role that a whole domain of ours may have. */
export interface Role<R extends string = string> { readonly rights: readonly string[]; readonly gives?: readonly R[]; readonly ours?: true; readonly domain?: true }
export interface Roles {
  readonly names: readonly string[];
  readonly owner: string;
  readonly rightsOf: (held: readonly string[]) => string[];
  readonly givesOf: (held: readonly string[]) => readonly string[];
  readonly is: (what: 'ours' | 'domain', role: string) => boolean;
}

/** Reads the closed list of roles when the file loads. A list that is missing or contradicts itself stops the deploy. The owner gives every role, ours included, so the owner is one of us. */
export function rolesOf<const R extends string>(table: Readonly<Record<R, Role<NoInfer<R>>>>, owner: NoInfer<R>): Roles {
  const all = new Map<string, Role>(Object.entries(table ?? {})), names = [...all.keys()], stop = (role: string, why: string): never => { throw new Closed(`the role « ${role} »: ${why}`); };
  if (!all.get(owner)?.ours || all.get(owner)?.gives || all.get(owner)?.domain) stop(owner, 'the owner is a role of the list, is one of us, gives every role, and is a person');
  for (const [name, role] of all) {
    if (!/^[a-z][a-z-]{1,30}$/.test(name) || !role.rights?.length) stop(name, 'it needs a plain name and one right at least');
    if (role.domain && (!role.ours || role.gives?.length)) stop(name, 'a domain is ours, and gives nothing');
    for (const given of role.gives ?? []) {
      const it = all.get(given);
      if (!it || given === owner) return stop(name, `it cannot give « ${given} »`);
      if (it.rights.some((right) => !role.rights.includes(right))) stop(name, `it gives « ${given} », which has a right that it has not`);
      if (!role.ours && (it.ours || it.gives?.length)) stop(name, `only one of us gives « ${given} »`);
    }
  }
  const union = (held: readonly string[], of: (role: Role) => readonly string[]): string[] => [...new Set(held.flatMap((name) => { const role = all.get(name); return role ? of(role) : []; }))];
  return {
    names, owner,
    rightsOf: (held) => union(held, (role) => role.rights),
    givesOf: (held) => (held.includes(owner) ? names : union(held, (role) => role.gives ?? [])),
    is: (what, role) => all.get(role)?.[what] === true,
  };
}

// ── At the door. The address stops here: only its prints go on. ──

/** The prints of one address, the newest first. `plain` is the mailbox behind the address when it is written in another way, for refusals only. `domain` is there for a domain of ours, and for no other. */
export interface Marks { readonly person: readonly string[]; readonly plain: readonly string[]; readonly domain: readonly string[] }
/** What a session keeps: whose prints, and how many times a right had been taken from each when the person signed in. */
export interface Hold { readonly company: string; readonly marks: Marks; readonly counters: Counters }
type Counters = Readonly<Record<keyof Marks, number>>;

const printsOf = (ring: Ring, company: string, kind: 'person' | 'domain', value: string): Promise<string[]> => ring.prints(`access/${nameOf(company)}/${kind}`, value);

/** Null when it is not an address. `ours` comes from the settings, and an empty list opens no domain. */
export async function marksOf(ring: Ring, company: string, given: unknown, ours: readonly string[]): Promise<Marks | null> {
  const address = addressOf(given);
  if (!address) return null;
  const domain = address.slice(address.indexOf('@') + 1), plain = mailboxOf(address);
  return {
    person: await printsOf(ring, company, 'person', address),
    plain: plain === address ? [] : await printsOf(ring, company, 'person', plain),
    domain: ours.includes(domain) ? await printsOf(ring, company, 'domain', domain) : [],
  };
}

/** The prints of a whole domain. A client's domain is never opened: the person is named. */
export async function domainOf(ring: Ring, company: string, given: string, ours: readonly string[]): Promise<string[]> {
  const domain = given.trim().toLowerCase();
  if (!ours.includes(domain)) throw new Refused('BAD_REQUEST', 'domain');
  return printsOf(ring, company, 'domain', domain);
}

interface Reader { read(company: string, hold: Hold): Promise<string[] | null | Refusal> }
/** The roles of a session as they are now, or null when it is over. It throws « try again » when the list is silent. Called at every request. */
export async function rolesNow(list: Reader, ring: Ring, hold: Hold): Promise<string[] | null> {
  // A block written today would not find a print made with a secret that has left. That person signs in again.
  const numbers = (await ring.prints('access/numbers', 'now')).map(numberOf);
  if (!hold.marks.person.some((print) => numbers.includes(numberOf(print)))) return null;
  return (await ask(() => list.read(hold.company, hold), 5)) as string[] | null;
}

export interface Move { readonly mode: string; readonly until: string }
type Answers = () => Promise<readonly string[] | null>;
let told = false;
/** While an older list is being replaced. « compare »: the older one decides and each difference is one line in our log. The new one is waited for one second, because it decides nothing yet. « list »: the new one decides alone. */
export async function compared(move: Move, person: string, older: Answers, now: Answers): Promise<readonly string[] | null> {
  if (move.mode === 'list') return now();
  if (move.mode !== 'compare' || !/^\d{4}-\d\d-\d\d$/.test(move.until)) throw new Closed('the move to the list has no mode, or no last day');
  if (!told && Date.now() > Date.parse(move.until)) { told = true; failed('COMPARE_LATE', new RangeError('the comparison has passed its last day')); }
  const [was, is] = await Promise.all([older(), within(1, now).catch(() => undefined)]), text = (rights: readonly string[] | null) => JSON.stringify(rights && [...rights].sort());
  if (is === undefined || text(was) !== text(is)) log('access_differed', { owner: person, why: is === undefined ? 'silent' : !was ? 'new_opens' : !is ? 'new_closes' : 'rights' });
  return was;
}

// ── The list of one company, in one object ──

/** The step that starts the list. An entry has a number of its own, and every print of the person leads to it, whichever secret made the print. A line of the history keeps the label of its day, and the store refuses to change or remove one. */
export const ACCESS: Step = {
  name: 'access',
  sql: `CREATE TABLE entries (id TEXT PRIMARY KEY, kind TEXT NOT NULL, label TEXT NOT NULL, roles TEXT NOT NULL, counter INTEGER NOT NULL, ends INTEGER, blocked INTEGER NOT NULL, ours INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE prints (print TEXT PRIMARY KEY, entry TEXT NOT NULL) WITHOUT ROWID;
    CREATE INDEX prints_entry ON prints (entry);
    CREATE TABLE access_lines (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, by TEXT NOT NULL, ours INTEGER NOT NULL, behalf TEXT, entry TEXT NOT NULL, label TEXT NOT NULL, act TEXT NOT NULL, roles TEXT NOT NULL);
    CREATE TRIGGER access_lines_stay BEFORE UPDATE ON access_lines BEGIN SELECT RAISE(ABORT, 'a line of the list never changes'); END;
    CREATE TRIGGER access_lines_keep BEFORE DELETE ON access_lines BEGIN SELECT RAISE(ABORT, 'a line of the list never leaves'); END;
    CREATE TRIGGER access_lines_once BEFORE INSERT ON access_lines WHEN EXISTS (SELECT 1 FROM access_lines WHERE id = NEW.id) BEGIN SELECT RAISE(ABORT, 'a line of the list is written once'); END`,
};
interface Entry extends Record<string, SqlStorageValue> { id: string; kind: string; label: string; roles: string; counter: number; ends: number | null; blocked: number; ours: number }

/** Who acts: the person's number and what their session holds. `behalf` is the number of the person for whom one of us acts. */
export interface Actor { readonly person: string; readonly hold: Hold; readonly behalf?: string }
/** An entry of the page by its number, a person by their prints, or a domain of ours by its prints. */
export type Target = { readonly entry: string } | { readonly person: readonly string[] } | { readonly domain: readonly string[] };
export interface Given { readonly label: string; readonly roles: readonly string[]; readonly ends?: number | null }
export interface Shown { readonly id: string; readonly kind: string; readonly label: string; readonly roles: string[]; readonly ends: number | null; readonly blocked: boolean }
export interface LineShown { readonly id: number; readonly at: number; readonly by: string; readonly ours: boolean; readonly behalf: string | null; readonly entry: string; readonly label: string; readonly act: string; readonly roles: string[] }

interface Acting { readonly by: string; readonly behalf: string | null; readonly ours: boolean; readonly all: boolean; readonly gives: readonly string[] }
type Wrong = readonly [Word, string] | null;
const HOUR = 3_600_000, PRINT = /^[\w.:-]{20,100}$/, US: Acting = { by: 'begin', behalf: null, ours: true, all: true, gives: [] };
const listOf = (roles: string): string[] => JSON.parse(roles) as string[];
const live = (e: Entry | null): e is Entry => !!e && !e.blocked && (e.ends === null || e.ends > Date.now());
const shown = ({ id, kind, label, roles, ends, blocked }: Entry): Shown => ({ id, kind, label, roles: listOf(roles), ends, blocked: blocked === 1 });

/** The project extends it with its roles: `class Access extends AccessList { protected readonly roles = ROLES }`. Named `nameOf(company, 'access')`. */
export abstract class AccessList<Env = Cloudflare.Env> extends BaseObject<Env> {
  static override readonly STEPS: readonly Step[] = [ACCESS];
  protected abstract readonly roles: Roles;

  /** At the sign-in, once the address is proved: what the session keeps, or null for nobody. It gives no right. */
  admit(company: string, marks: Marks): Hold | Refusal | null {
    const no = this.bindTo(company); if (no) return no;
    // The address is here only now, so a print made with the newest secret joins its entry now, a blocked one included.
    for (const prints of [marks.person, marks.plain, marks.domain]) { const entry = this.#find(prints); if (entry) this.#tie(prints, entry.id); }
    const now = this.#look(marks);
    return now && { company, marks, counters: now.counters };
  }

  /** At every request: the roles of this session as they are now, or null when it is over. */
  read(company: string, hold: Hold): string[] | Refusal | null { return this.bindTo(company) ?? this.#look(hold.marks, hold.counters)?.roles ?? null; }

  /** Gives or changes one entry, whole. An entry is ours while it holds a role of ours or a block: what we then give of a client's roles is the client's to manage. Who acts is read again here, so a right taken a moment ago gives nothing. */
  give(company: string, actor: Actor, to: Target, what: Given): Shown | Refusal {
    const me = this.bindTo(company) ?? this.#acting(actor); if (isRefusal(me)) return me;
    const was = 'entry' in to ? this.#entry(to.entry) : this.#find('person' in to ? to.person : to.domain);
    if ('entry' in to && (!was || (was.ours && !me.ours))) return refuse('NOT_FOUND');
    const wrong = this.#wrongWith(me, to, was, what);
    return wrong ? this.#no(me, was, wrong, what.roles) : this.#put(me, to, was, what);
  }

  /** Takes every right of an entry away, or lifts a block. Every session that came in by it is over, even when the right is given again. */
  take(company: string, actor: Actor, entry: string): true | Refusal { return this.#end(company, actor, entry, 'take'); }
  /** Ends every session that came in by an entry, and leaves its rights. */
  signOut(company: string, actor: Actor, entry: string): true | Refusal { return this.#end(company, actor, entry, 'sign_out'); }

  /** Shuts a person out, whatever our domain opens, with every « +tag » of the address. One of us only. */
  block(company: string, actor: Actor, marks: Marks, label: string): true | Refusal {
    const me = this.bindTo(company) ?? this.#acting(actor); if (isRefusal(me)) return me;
    const all = [marks.person, marks.plain].filter((prints) => prints.length).map((prints) => ({ prints, was: this.#find(prints) })), ids = all.flatMap(({ was }) => was?.id ?? []);
    // An owner may have entered with a « +tag ». The block of the plain address would shut them out, and perhaps the last one.
    const { person, plain } = actor.hold.marks, self = [...person, ...plain].some((print) => all.some(({ prints }) => prints.includes(print)));
    const wrong: Wrong = !me.ours ? ['CLOSED', 'block'] : wrongLabel(label) ?? all.map(({ was }) => this.#above(me, was)).find(Boolean) ?? (this.#lastOwner(ids) ? ['CHANGED', 'last_owner'] : self ? ['CHANGED', 'yourself'] : null);
    if (wrong) return this.#no(me, all[0]?.was ?? null, wrong, []);
    this.ctx.storage.transactionSync(() => {
      for (const { prints, was } of all) this.#save(me, 'block', { id: was?.id ?? crypto.randomUUID(), kind: 'person', label, roles: '[]', counter: (was?.counter ?? 0) + 1, ends: null, blocked: 1, ours: 1 }, prints);
    });
    return true;
  }

  /** What the page shows. A client's administrator never sees our own people. */
  list(company: string, actor: Actor): Shown[] | Refusal {
    const me = this.bindTo(company) ?? this.#acting(actor); if (isRefusal(me)) return me;
    return this.#all().filter((e) => me.ours || !e.ours).map(shown);
  }
  /** One page of the history, the newest first. `next` is given back as `before`. */
  lines(company: string, actor: Actor, before: number | null = null, most = 100): { lines: LineShown[]; next: number | null } | Refusal {
    const me = this.bindTo(company) ?? this.#acting(actor); if (isRefusal(me)) return me;
    const rows = this.ctx.storage.sql.exec<Record<string, SqlStorageValue> & { id: number; at: number; by: string; ours: number; behalf: string | null; entry: string; label: string; act: string; roles: string }>(
      'SELECT l.* FROM access_lines l LEFT JOIN entries e ON e.id = l.entry WHERE l.id < ? AND (? OR COALESCE(e.ours, 0) = 0) ORDER BY l.id DESC LIMIT ?', before ?? Number.MAX_SAFE_INTEGER, me.ours ? 1 : 0, most + 1).toArray();
    return { lines: rows.slice(0, most).map((l) => ({ ...l, ours: l.ours === 1, roles: listOf(l.roles) })), next: rows.length > most ? rows[most - 1]!.id : null };
  }
  /** The entries that no print of this secret leads to yet. The secret before it leaves when this is empty. */
  behind(company: string, actor: Actor, number: number): Shown[] | Refusal {
    const me = this.bindTo(company) ?? this.#acting(actor); if (isRefusal(me)) return me;
    const there = new Set(this.ctx.storage.sql.exec<{ print: string; entry: string }>('SELECT print, entry FROM prints').toArray().filter((p) => numberOf(p.print) === number).map((p) => p.entry));
    return this.#all().filter((e) => (me.ours || !e.ours) && !there.has(e.id) && (e.blocked || e.roles !== '[]')).map(shown);
  }

  /** The first entries, all or none, when the list is empty. Called by a command of ours, and never by a check. */
  begin(company: string, first: readonly (Exclude<Target, { entry: string }> & Given)[]): number | Refusal {
    const no = this.bindTo(company); if (no) return no;
    if (this.#all().length) return 0;
    return this.ctx.storage.transactionSync(() => {
      for (const one of first) {
        const was = this.#find('person' in one ? one.person : one.domain), wrong: Wrong = was ? ['CHANGED', 'twice'] : this.#wrongWith(US, one, null, one);
        if (wrong) throw new RangeError(`the list does not begin: ${wrong[1]}`);
        this.#put(US, one, null, one);
      }
      if (!this.#owners().length) throw new RangeError('the list does not begin without an owner');
      return first.length;
    });
  }

  /** An owner put back by one of us, when no owner can enter any more: an address badly written, a mailbox that closed. A command of ours calls it, beside `begin`, and `by` names who runs it. Nobody leaves the list by it. */
  restoreOwner(company: string, by: string, person: readonly string[], label: string): Shown | Refusal {
    const no = this.bindTo(company); if (no) return no;
    const me: Acting = { ...US, by }, to: Target = { person }, was = this.#find(person), what: Given = { label, roles: [...(was ? listOf(was.roles) : []), this.roles.owner] }, wrong = this.#wrongWith(me, to, was, what);
    return wrong ? this.#no(me, was, wrong, what.roles) : this.#put(me, to, was, what, 'restore');
  }

  // ── Nothing below waits, so a check and the write that follows it are one act. ──

  #entry(id: string): Entry | null { return this.ctx.storage.sql.exec<Entry>('SELECT * FROM entries WHERE id = ?', id).toArray()[0] ?? null; }
  #all(): Entry[] { return this.ctx.storage.sql.exec<Entry>('SELECT * FROM entries ORDER BY label, id').toArray(); }
  /** The entry that one of these prints leads to. When two do, because a secret left and came back, a block wins. */
  #find(prints: readonly string[]): Entry | null {
    const found = prints.flatMap((print) => this.ctx.storage.sql.exec<Entry>('SELECT e.* FROM prints p JOIN entries e ON e.id = p.entry WHERE p.print = ?', print).toArray());
    return found.find((e) => e.blocked) ?? found[0] ?? null;
  }

  /** A refusal is read before any rule that opens. With `was`, a counter that moved since the sign-in ends the session, or closes the way of the domain. */
  #look(marks: Marks, was?: Counters): { roles: string[]; counters: Counters } | null {
    const person = this.#find(marks.person), plain = this.#find(marks.plain), domain = this.#find(marks.domain);
    if (person?.blocked || plain?.blocked) return null;
    const counters = { person: person?.counter ?? 0, plain: plain?.counter ?? 0, domain: domain?.counter ?? 0 };
    if (was && (counters.person !== was.person || counters.plain !== was.plain)) return null;
    const own = live(person) ? listOf(person.roles).filter((r) => this.roles.names.includes(r)) : [];
    const wide = live(domain) && (!was || counters.domain === was.domain) ? listOf(domain.roles).filter((r) => this.roles.is('domain', r)) : [];
    const roles = [...new Set([...own, ...wide])];
    return roles.length ? { roles, counters } : null;
  }

  #acting({ person, hold, behalf }: Actor): Acting | Refusal {
    const now = this.#look(hold.marks, hold.counters); if (!now) return refuse('SIGN_IN');
    const gives = this.roles.givesOf(now.roles), ours = now.roles.some((r) => this.roles.is('ours', r));
    return gives.length && (!behalf || ours) ? { by: person, behalf: behalf ?? null, ours, all: now.roles.includes(this.roles.owner), gives } : refuse('CLOSED');
  }

  /** Whether an entry is out of reach. A role that this release does not know is never one that somebody may give. */
  #above(me: Acting, was: Entry | null): Wrong {
    return was && !me.all && ((!me.ours && (was.ours || was.blocked)) || listOf(was.roles).some((r) => !me.gives.includes(r))) ? ['CLOSED', 'above_you'] : null;
  }
  #wrongWith(me: Acting, to: Target, was: Entry | null, { label, roles, ends = null }: Given): Wrong {
    const domain = was ? was.kind === 'domain' : 'domain' in to, owner = roles.includes(this.roles.owner);
    if (!roles.length || roles.some((r) => !this.roles.names.includes(r))) return ['BAD_REQUEST', 'roles'];
    if (!me.all && roles.some((r) => !me.gives.includes(r))) return ['CLOSED', 'above_you'];
    if (domain && !me.ours) return ['CLOSED', 'domain'];
    if (domain && roles.some((r) => !this.roles.is('domain', r))) return ['BAD_REQUEST', 'domain_role'];
    if (ends !== null && (owner || !(ends > Date.now()))) return ['BAD_REQUEST', 'ends'];
    // Two people under one label could not be told apart in a decision or in the history. A name that only one of us may see is not said to a client.
    const taken = this.#all().some((e) => e.id !== was?.id && !e.blocked && e.roles !== '[]' && (me.ours || !e.ours) && e.label.toLowerCase() === label.trim().toLowerCase());
    return wrongLabel(label) ?? (taken ? ['CHANGED', 'label_taken'] : null) ?? this.#above(me, was) ?? (was?.blocked ? ['CHANGED', 'blocked'] : !owner && was && this.#lastOwner([was.id]) ? ['CHANGED', 'last_owner'] : null);
  }
  #owners(): string[] { return this.#all().filter((e) => e.kind === 'person' && live(e) && listOf(e.roles).includes(this.roles.owner)).map((e) => e.id); }
  #lastOwner(ids: readonly string[]): boolean { const owners = this.#owners(); return owners.length > 0 && owners.every((id) => ids.includes(id)); }

  #put(me: Acting, to: Target, was: Entry | null, { label, roles, ends = null }: Given, act = was ? 'change' : 'give'): Shown {
    const next = [...new Set(roles)].sort(), had = was ? listOf(was.roles) : [], kind = was?.kind ?? ('domain' in to ? 'domain' : 'person');
    // A right was taken away, or had ended: the sessions from before are over. A right that is added waits for nobody.
    const less = had.some((r) => !next.includes(r)) || (had.length > 0 && !live(was));
    const entry: Entry = { id: was?.id ?? crypto.randomUUID(), kind, label: label.trim(), roles: JSON.stringify(next), counter: (was?.counter ?? 0) + (less ? 1 : 0), ends, blocked: 0, ours: kind === 'domain' || next.some((r) => this.roles.is('ours', r)) ? 1 : 0 };
    this.ctx.storage.transactionSync(() => this.#save(me, act, entry, 'entry' in to ? [] : 'person' in to ? to.person : to.domain));
    return shown(entry);
  }

  #end(company: string, actor: Actor, id: string, act: 'take' | 'sign_out'): true | Refusal {
    const me = this.bindTo(company) ?? this.#acting(actor); if (isRefusal(me)) return me;
    const was = this.#entry(id);
    if (!was || (was.ours && !me.ours)) return refuse('NOT_FOUND');
    const wrong: Wrong = this.#above(me, was) ?? (act === 'take' && this.#lastOwner([id]) ? ['CHANGED', 'last_owner'] : null);
    if (wrong) return this.#no(me, was, wrong, []);
    if (act === 'take' && !was.blocked && was.roles === '[]') return true; // taken already: the second click changes nothing
    this.ctx.storage.transactionSync(() => this.#save(me, act === 'take' && was.blocked ? 'unblock' : act, { ...was, counter: was.counter + 1, ...(act === 'take' ? { roles: '[]', ends: null, blocked: 0 } : {}) }, []));
    return true;
  }

  #tie(prints: readonly string[], entry: string): void {
    if (!prints.every((print) => PRINT.test(print))) throw new RangeError('an entry is found by a print, and an address is no print');
    for (const print of prints) this.ctx.storage.sql.exec('INSERT OR IGNORE INTO prints (print, entry) VALUES (?, ?)', print, entry);
  }
  /** The entry, its prints and its line, in the caller's one write. Nothing is ever erased here. */
  #save(me: Acting, act: string, e: Entry, prints: readonly string[]): void {
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO entries (id, kind, label, roles, counter, ends, blocked, ours) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', e.id, e.kind, e.label, e.roles, e.counter, e.ends, e.blocked, e.ours);
    this.#tie(prints, e.id);
    this.#line(me, e, act, e.roles);
  }
  #line(me: Acting, entry: Entry | null, act: string, roles: string): void {
    this.ctx.storage.sql.exec('INSERT INTO access_lines (at, by, ours, behalf, entry, label, act, roles) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', Date.now(), me.by, me.ours ? 1 : 0, me.behalf, entry?.id ?? '', entry?.label ?? '', act, roles);
  }
  /** Refuses, and leaves one line an hour for the same person, entry and reason. */
  #no(me: Acting, was: Entry | null, [word, why]: readonly [Word, string], roles: readonly string[]): Refusal {
    const act = `refused_${why}`, known = JSON.stringify(roles.filter((r) => this.roles.names.includes(r)));
    if (!this.ctx.storage.sql.exec('SELECT 1 FROM access_lines WHERE by = ? AND entry = ? AND act = ? AND at > ? LIMIT 1', me.by, was?.id ?? '', act, Date.now() - HOUR).toArray().length) this.#line(me, was, act, known);
    return refuse(word, why);
  }
}

/** A label is written by a person and kept in clear, so it never holds an address. */
const wrongLabel = (label: string): Wrong => (!label.trim() || label.length > 80 || label.includes('@') ? ['BAD_REQUEST', 'label'] : null);
