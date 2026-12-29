// follows: vault, need, home
import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import { gate, type Callers } from '#hub-core/door/caller';
import { Fields } from '#hub-core/door/input';
import { ask, type Answer } from '#hub-core/door/private';
import { isRefusal, Refused, refuse, unwrap, type Refusal } from '#hub-core/door/refusal';
import { failed, number } from '#hub-core/log';
import { erased, type Emptied } from '#hub-core/object/erase';
import { nameOf } from '#hub-core/object/name';
import { addOwed } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { Closed, Unopened, type Ring } from '#hub-core/vault/ring';

// ── A number for each person ──

const CLIENT = /[\w-]{1,64}/, PERSON = /p_[0-9a-f]{32}/;
/** A person's number is random. It is made from nothing that the person is, so it leads nowhere once they are erased. */
export const newPerson = (): string => `p_${crypto.randomUUID().replaceAll('-', '')}`;
export const isPerson = (given: unknown): given is string => typeof given === 'string' && given.length === 34 && PERSON.test(given);

// ── From a print to a number ──

/** One object for each print. It keeps one number and no table, and it writes at a claim only. */
export class PrintIndex extends DurableObject {
  find(): string | null { return this.ctx.storage.kv.get<string>('person') ?? null; }
  /** The first claim wins, and every later one hears its answer. */
  claim(person: string): string {
    if (!isPerson(person)) throw new RangeError('a print leads to the number of a person');
    const first = this.find();
    if (!first) this.ctx.storage.kv.put('person', person);
    return first ?? person;
  }
  /** Leads nowhere from now on, if it led to this person. It bears being called again. */
  async leave(person: string): Promise<Emptied> {
    if (this.find() !== person) return { gone: 0, more: false };
    await this.ctx.storage.deleteAll();
    return { gone: 1, more: false };
  }
}
export type Index = (print: string) => DurableObjectStub<PrintIndex>;
/** The index of one client. The client is in the name of each object. */
export const indexOf = (prints: DurableObjectNamespace<PrintIndex> | undefined, client: string): Index => (print) => {
  if (!prints) throw new Closed('nobody keeps the prints here');
  return prints.getByName(nameOf(client, 'print', print.replace('.', '-')));
};

const each = (prints: readonly string[], index: Index): Promise<(string | null)[]> => Promise.all(prints.map((print) => ask(async () => index(print).find(), 5, 'prints')));
/** Whose prints these are, or null. It writes nothing, so an address that nobody claimed leaves no trace. */
export const findPerson = async (prints: readonly string[], index: Index): Promise<string | null> => (await each(prints, index)).find((one) => one !== null) ?? null;

/**
 * Whose prints these are, and a number for a new person. The prints that lead nowhere yet are claimed on the way. `person` is somebody already known: another answer means that somebody else has the address.
 * The prints come newest first. They are claimed oldest first, each with the answer of the one before: two releases that do not hold the same secrets then meet at one object.
 */
export async function claimPerson(prints: readonly string[], index: Index, person?: string): Promise<string> {
  if (!prints.length) throw new RangeError('no print, no person');
  const found = await each(prints, index);
  let who = found.find((one) => one !== null) ?? person ?? newPerson();
  // Nothing is claimed for somebody else here: their home would not know of it, and no erase would find it.
  if ((person && who !== person) || found.every((one) => one === who)) return who;
  for (const print of prints.toReversed()) who = await ask(async () => index(print).claim(who), 5, 'prints');
  return who;
}

// ── The addresses of one person, inside their home ──

/** `expected` is written before the claim, so an erase finds the print whatever stops in between. `former`: the person has another address of this kind, and the print is owed. */
export type Lead = 'here' | 'expected' | 'former';
export interface Way { readonly kind: string; readonly box: string; readonly prints: readonly string[] }
/** The step that a home adds to its own list, after OWED. */
export const WAYS: Step = { name: 'ways', sql: `CREATE TABLE ways (kind TEXT PRIMARY KEY, box TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE prints (print TEXT PRIMARY KEY, kind TEXT NOT NULL, state TEXT NOT NULL) WITHOUT ROWID` };

/** `wake` asks for the job of the outbox, whose handler « print » is `({ target }) => ways.leave([target])`. */
export class Ways {
  readonly #storage: DurableObjectStorage;
  readonly #of: { readonly client: string; readonly person: string; readonly index: Index; readonly wake: () => void };
  constructor(storage: DurableObjectStorage, of: { client: string; person: string; index: Index; wake: () => void }) { this.#storage = storage; this.#of = of; }

  box(kind: string): string | undefined { return this.#storage.sql.exec<{ box: string }>('SELECT box FROM ways WHERE kind = ?', kind).toArray()[0]?.box; }
  #lead(print: string): Lead | undefined { return this.#storage.sql.exec<{ state: Lead }>('SELECT state FROM prints WHERE print = ?', print).toArray()[0]?.state; }
  #live(print: string): boolean { return !erased(this.#storage, this.#of.person) && ['here', 'expected'].includes(this.#lead(print) ?? ''); }

  /** Comes before each claim. `known`: the person is signed in and gives this address. A visitor is told « former » when the person has another address in its place. */
  expects(kind: string, prints: readonly string[], known: boolean): Lead {
    if (prints.every((print) => this.#lead(print) === 'here')) return 'here';
    if (!known && !prints.some((print) => this.#live(print)) && this.box(kind)) return 'former';
    for (const print of prints) this.#storage.sql.exec("INSERT INTO prints (print, kind, state) VALUES (?, ?, 'expected') ON CONFLICT (print) DO UPDATE SET state = 'expected' WHERE state = 'former'", print, kind);
    return 'expected';
  }

  /** Takes the sealed box in place of the former one of its kind. Refused when another address was chosen since expects(). Every other print of this kind is owed: it stops leading here. */
  keep({ kind, box, prints }: Way): Refusal | null {
    if (!prints.some((print) => this.#live(print))) return refuse('CHANGED', 'former');
    const { sql } = this.#storage;
    this.#of.wake();
    this.#storage.transactionSync(() => {
      sql.exec('INSERT INTO ways (kind, box) VALUES (?, ?) ON CONFLICT (kind) DO UPDATE SET box = excluded.box', kind, box);
      sql.exec("UPDATE prints SET state = 'former' WHERE kind = ?", kind);
      for (const print of prints) sql.exec("INSERT INTO prints (print, kind, state) VALUES (?, ?, 'here') ON CONFLICT (print) DO UPDATE SET state = 'here'", print, kind);
      for (const { print } of sql.exec<{ print: string }>("SELECT print FROM prints WHERE state = 'former'").toArray()) addOwed(sql, 'print', print, print);
    });
    return null;
  }

  /** These prints stop leading here. When the person has taken the address back, before or during the wait, they lead here again. It bears being called again. */
  async leave(prints: readonly string[]): Promise<void> {
    const { index, person } = this.#of;
    for (const print of prints) {
      if (!this.#live(print)) {
        await ask(async () => index(print).leave(person), 5, 'prints');
        if (!this.#live(print)) { this.#storage.sql.exec("DELETE FROM prints WHERE print = ? AND state = 'former'", print); continue; }
      }
      await ask(async () => index(print).claim(person), 5, 'prints');
    }
  }

  /** The place « prints » of an erase. The rows stay until the object empties itself, so the second visit asks the same prints again. */
  async leaveAll(): Promise<Emptied> {
    const { index, person } = this.#of, all = this.#storage.sql.exec<{ print: string }>('SELECT print FROM prints').toArray();
    const gone = await Promise.all(all.map(({ print }) => ask(async () => index(print).leave(person), 5, 'prints')));
    return { gone: gone.reduce((sum, one) => sum + one.gone, 0), more: false };
  }

  /** Seals every address again with the newest secret and claims its newest print. `job-by-pages` asks each home, then the first secret can leave. */
  async sealAgain(seal: SealAsks): Promise<Refusal | null> {
    const { client, person, index } = this.#of, gone = (): Refusal | undefined => erased(this.#storage, person);
    for (const { kind, box } of this.#storage.sql.exec<{ kind: string; box: string }>('SELECT kind, box FROM ways').toArray()) {
      const next = await ask(async () => seal.again({ client, person, kind, box }, number()), 5, 'seal');
      // Read again after each wait: the person may have changed this address, or left.
      const same = (): boolean => !gone() && this.box(kind) === box;
      if (!same()) continue;
      this.expects(kind, next.prints, true);
      const who = await claimPerson(next.prints, index, person);
      if (!same()) { await this.leave(next.prints); continue; }
      if (who !== person) return refuse('CHANGED', 'taken');
      this.keep({ kind, ...next });
    }
    return gone() ?? null;
  }
}

/** What the class of the home answers. Each method begins with bindTo, and `leaves` answers for an erased person too. */
export interface HomeAsks {
  expects(client: string, kind: string, prints: readonly string[], known: boolean): Promise<Lead | Refusal>;
  keep(client: string, way: Way, name?: string): Promise<Refusal | null>;
  leaves(client: string, prints: readonly string[]): Promise<Refusal | null>;
}
export interface Places { readonly client: string; readonly seal: SealAsks; readonly index: Index; home(person: string): HomeAsks }

/**
 * An address that the person has proved, by a link or a code. It gives their number, the same at each visit. `known` is a signed-in person who adds or changes an address.
 * A stop anywhere is finished by the next visit: the number is found, and the home that lacks the address receives it.
 */
export async function visit({ client, seal, index, home }: Places, { kind, value, name }: { kind: string; value: string; name?: string }, known?: string): Promise<string> {
  const prints = await ask(async () => seal.prints({ client, kind, value }, number()), 5, 'seal');
  for (let tries = 0; tries < 3; tries++) {
    const person = known ?? await findPerson(prints, index) ?? await claimPerson(prints, index), mine = home(person), lead = await mine.expects(client, kind, prints, Boolean(known));
    if (known) unwrap(lead);
    if (isRefusal(lead) || lead === 'former') {
      // This home was erased, or its person gave this address up. The visitor is a new person.
      unwrap(await mine.leaves(client, prints));
      continue;
    }
    if (lead === 'here' && !known) return person;
    if (await claimPerson(prints, index, person) !== person) {
      if (known) throw new Refused('CHANGED', 'taken');
      continue;
    }
    const box = await ask(async () => seal.seal({ client, person, kind, value }, number()), 5, 'seal');
    if (!isRefusal(await mine.keep(client, { kind, box, prints }, name))) return person;
  }
  throw new Refused('TRY_AGAIN');
}

// ── The Worker that seals. It holds the keys and no list of people ──

/** One kind of thing by which a person is found or reached: an email, a phone, an outside account. Its name is part of the keys, so it never changes. */
export interface Kind { /** The one form of a value, or null when it is no such thing. */ normal(given: string): string | null; mask(value: string): string }
/** Writes and sends one letter. The caller names the letter and gives its fields. It never gives the text. */
export type Letter<Env> = (env: Env, to: string, fields: Readonly<Record<string, string>>) => Promise<string | null>;
/** `seals` and `names` are two secrets, each with its number and its spare: see own-secret. */
export interface Sealing<Env> {
  readonly seals: (env: Env) => Ring; readonly names: (env: Env) => Ring;
  readonly kinds: Readonly<Record<string, Kind>>; readonly letters: Readonly<Record<string, Letter<Env>>>;
}
export interface Boxed { readonly client: string; readonly person: string; readonly kind: string; readonly box: string }

/** What a product may ask. No answer holds an address. */
export interface SealAsks {
  prints(asked: { client: string; kind: string; value: string }, number?: string): Answer<string[]>;
  seal(asked: { client: string; person: string; kind: string; value: string }, number?: string): Answer<string>;
  same(asked: Boxed & { value: string }, number?: string): Answer<boolean>;
  mask(asked: Boxed, number?: string): Answer<string>;
  /** The same value under the newest secrets. This is how the first secret can leave without a visit of the person. */
  again(asked: Boxed, number?: string): Answer<{ box: string; prints: string[] }>;
  send(asked: Boxed & { letter: string; fields: Readonly<Record<string, string>> }, number?: string): Answer<string | null>;
}
/** What the staff console alone may ask. */
export interface SealStaffAsks { reveal(asked: Boxed, number?: string): Answer<string> }

function desk<Env>(how: Sealing<Env>, env: Env, asked: unknown) {
  const f = new Fields(asked), client = f.match('client', CLIENT), kind = f.oneOf('kind', Object.keys(how.kinds)), { normal, mask } = how.kinds[kind]!, seals = how.seals(env);
  const owner = (): string => `${client}/${f.match('person', PERSON)}`;
  const value = (): string => {
    const one = normal(f.match('value', /[^]{1,500}/));
    if (!one) throw new Refused('BAD_REQUEST', 'value');
    return one;
  };
  return {
    f, mask, value,
    /** Without the seal there is no print either: nobody receives a number that no box will follow. */
    async prints(one: string): Promise<string[]> {
      const [made] = await Promise.all([how.names(env).prints(`${kind}/${client}`, one), seals.sign('ready', 'yes')]);
      return made;
    },
    seal: (one: string): Promise<string> => seals.seal(kind, owner(), one),
    /** A box of another person, or one that was moved, is answered like one that does not exist. */
    async open(): Promise<string> {
      const whose = owner(), box = f.match('box', /[\w.-]{1,4000}/);
      try { return await seals.open(kind, whose, box); } catch (e) {
        if (!(e instanceof Unopened)) throw e;
        failed('STORE_FAILED', e, { kind });
        throw new Refused('NOT_FOUND');
      }
    },
  };
}

/** The class that products bind: `export class Seal extends sealDoor(HOW, CALLERS) {}`. */
export function sealDoor<Env>(how: Sealing<Env>, callers: Callers<SealAsks>) {
  const door = gate('Seal', callers);
  return class extends WorkerEntrypoint<Env> implements SealAsks {
    prints(asked: { client: string; kind: string; value: string }, number?: string) {
      return door(this.ctx.props, 'prints', number, () => { const d = desk(how, this.env, asked); return d.prints(d.value()); });
    }
    seal(asked: { client: string; person: string; kind: string; value: string }, number?: string) {
      return door(this.ctx.props, 'seal', number, () => { const d = desk(how, this.env, asked); return d.seal(d.value()); });
    }
    same(asked: Boxed & { value: string }, number?: string) {
      return door(this.ctx.props, 'same', number, async () => { const d = desk(how, this.env, asked); return d.value() === await d.open(); });
    }
    mask(asked: Boxed, number?: string) {
      return door(this.ctx.props, 'mask', number, async () => { const d = desk(how, this.env, asked); return d.mask(await d.open()); });
    }
    again(asked: Boxed, number?: string) {
      return door(this.ctx.props, 'again', number, async () => {
        const d = desk(how, this.env, asked), one = await d.open(), [box, prints] = await Promise.all([d.seal(one), d.prints(one)]);
        return { box, prints };
      });
    }
    send(asked: Boxed & { letter: string; fields: Readonly<Record<string, string>> }, number?: string) {
      return door(this.ctx.props, 'send', number, async () => {
        const d = desk(how, this.env, asked), letter = how.letters[d.f.oneOf('letter', Object.keys(how.letters))]!;
        return letter(this.env, await d.open(), asked.fields);
      });
    }
  };
}

/** The class that opens a box, in the same Worker. The staff console alone binds it, and it receives the box only once the line of the trail is written. */
export function sealStaffDoor<Env>(how: Sealing<Env>, callers: Callers<SealStaffAsks>) {
  const door = gate('SealStaff', callers);
  return class extends WorkerEntrypoint<Env> implements SealStaffAsks {
    reveal(asked: Boxed, number?: string) { return door(this.ctx.props, 'reveal', number, () => desk(how, this.env, asked).open()); }
  };
}

// ── The name on a screen ──

/** Answered by the Worker that holds the homes. A number that nobody has is in neither list, and neither is a home that is silent. */
export interface NamesAsks { names(asked: { client: string; people: readonly string[] }, number?: string): Answer<{ names: Record<string, string>; erased: string[] }> }
/** `page`: numbers in one question. A request crosses 32 Workers at most, so twenty pages is the end. */
export const NAMES = { page: 500, pages: 20 } as const;
const FRESH = 60_000, LAST = 600_000, REST = 10_000, SECONDS = 0.8, MOST = 20_000;

/** The names of people, in memory only. One for the whole Worker, outside the handler. A screen waits 0.8 second for them, and never fails for them. */
export class Names {
  readonly #kept = new Map<string, { name: string; at: number }>();
  readonly #words: { readonly nobody: string; readonly erased: string };
  #quietUntil = 0;
  constructor(words: { nobody: string; erased: string }) { this.#words = words; }

  /** Asks for the names that are missing or a minute old, many at once. After a silence the door is left alone for ten seconds. */
  async load(door: NamesAsks | undefined, client: string, people: Iterable<unknown>): Promise<void> {
    const now = Date.now(), most = NAMES.page * NAMES.pages;
    if (now < this.#quietUntil) return;
    const want = [...new Set(people)].filter(isPerson).filter((person) => now - (this.#kept.get(`${client}/${person}`)?.at ?? 0) >= FRESH);
    if (want.length > most) failed('COUNT_REACHED', null, { kind: 'names', count: want.length });
    const pages = Array.from({ length: Math.ceil(Math.min(want.length, most) / NAMES.page) }, (_, i) => want.slice(i * NAMES.page, (i + 1) * NAMES.page));
    await Promise.all(pages.map(async (page) => {
      try {
        const got = await ask(async () => { if (!door) throw new Closed('no door for the names'); return door.names({ client, people: page }, number()); }, SECONDS, 'names'), gone = new Set(got.erased);
        for (const person of page) this.#keep(`${client}/${person}`, { name: gone.has(person) ? this.#words.erased : got.names[person] ?? this.#kept.get(`${client}/${person}`)?.name ?? '', at: now });
      } catch { this.#quietUntil = Date.now() + REST; } // ask() has written the line
    }));
  }

  /** The name as it is known now. With a silent door, the last one serves for ten minutes, then the neutral word. */
  of(client: string, person: string): string {
    const had = this.#kept.get(`${client}/${person}`);
    return (had && Date.now() - had.at < LAST && had.name) || this.#words.nobody;
  }

  /** A JSON answer as it leaves: each number becomes a name, wherever it stands, so no number reaches a page. Two people can have one name: never use a number as a key there. */
  async fill(door: NamesAsks | undefined, client: string, answer: Response): Promise<Response> {
    if (!answer.body || !answer.headers.get('content-type')?.startsWith('application/json')) return answer;
    const text = await answer.text(), every = new RegExp(PERSON, 'g');
    await this.load(door, client, text.match(every) ?? []);
    const out = new Response(text.replace(every, (person) => JSON.stringify(this.of(client, person)).slice(1, -1)), answer);
    for (const name of ['content-length', 'etag']) out.headers.delete(name);
    return out;
  }

  #keep(key: string, kept: { name: string; at: number }): void {
    this.#kept.delete(key);
    this.#kept.set(key, kept);
    if (this.#kept.size > MOST) this.#kept.delete(this.#kept.keys().next().value!);
  }
}

// ── The marked visit, for a test only ──

/** A value in the forms that a store can hide it in: as it is, in an address, in hexadecimal, in base64 at each of its three places. */
function formsOf(mark: string): string[] {
  const bytes = new TextEncoder().encode(mark), hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const b64 = [0, 1, 2].map((before) => {
    const whole = btoa(String.fromCharCode(...new Uint8Array(before), ...bytes)).replace(/=+$/, '');
    return whole.slice([0, 2, 3][before], (before + bytes.length) % 3 ? -1 : undefined);
  });
  return [mark, encodeURIComponent(mark), hex, ...b64, ...b64.map((one) => one.replaceAll('+', '-').replaceAll('/', '_'))];
}

/**
 * An invented person whose every trait is a mark. Play one whole visit with it, `add` the link, the session and the key that the visit makes,
 * then give `leaks` everything that was kept, answered and logged, by place. It names each place that holds a mark, and never the mark.
 */
export function markedVisit() {
  const some = (): string => crypto.randomUUID().replaceAll('-', '').slice(0, 12), figures = String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(10, '0');
  const mailbox = `mark${some()}`, surname = `Mark${some()}`, marks: [what: string, forms: string[]][] = [['email', formsOf(mailbox)], ['name', formsOf(surname)], ['phone', formsOf(figures)]];
  return {
    email: `${mailbox}@marked.example`, name: `Zoé ${surname}`, phone: `+1${figures}`,
    add(what: string, value: string): void {
      if (value.length < 8) throw new RangeError('a mark this short is found everywhere');
      marks.push([what, formsOf(value)]);
    },
    leaks(places: Readonly<Record<string, string>>): string[] {
      return Object.entries(places).flatMap(([place, text]) => {
        const all = [text, text.toLowerCase(), text.replace(/(?<=\d)[\s().-]+(?=\d)/g, '')].join('\n');
        return marks.filter(([, forms]) => forms.some((form) => all.includes(form) || all.includes(form.toLowerCase()))).map(([what]) => `« ${place} » holds the ${what}`);
      });
    },
  };
}
