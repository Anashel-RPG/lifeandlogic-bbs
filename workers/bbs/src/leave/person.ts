// follows: owner, need, vault
import { Refused, refuse, unwrap, type Refusal } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import type { Opening } from '#hub-core/object/copy';
import { beginErase, emptyObject, erased, eraseJob, erasureOf, whileHere, type Erasing, type Place } from '#hub-core/object/erase';
import type { Step } from '#hub-core/steps';
import { BOARD, boardAt, conferenceAt, deskAt, directoryAt, from, roomAt } from '../ask';
import { AGENT_LEFT, PersonAgent } from '../agent/person';
import type { Part, Shut } from '../inside';
import { PERSON_LATER } from '../later';
import type { Roll } from '../people/directory';
import type { At, Num } from '../shapes/base';
import type { Export } from '../shapes/leave';
import type { Trace } from '../sign/person';
import { AccountCopy, COPY, type Pieces } from './copy';
import { dateOf, type Reader } from './html';
import { folderOf, placesOf, type Walk } from './places';
import { after, NEVER, newReceipt, receiptKey, viewOf, type Visited } from './receipt';

/** The end of this account, one entry of the object until the second visit is over. `letter`: the last one still has to leave. `ended`: when the first round was over. */
interface Leaving {
  readonly number: string; readonly asked: At; readonly letter: boolean; readonly ended: At | null; /** The reason of the operator who ended it. */ readonly why?: string;
  readonly stores: Readonly<Record<string, Visited>>; readonly walks: Readonly<Record<string, string>>;
  /** By place, those that did not answer yet. */
  readonly silent?: Readonly<Record<string, readonly string[]>>;
  /** After an older state came back: the kinds of places whose list is not whole yet. */
  readonly lost?: readonly Trace[];
  /** What the account was called, until the operator's desk has taken it out of its reasons. */
  readonly name?: string;
}
const DAY = 86_400_000, SOON = 600_000, NOTHING: Part = { rows: [], files: [], next: null };
/** What the second visit still needs. */
const FOR_THE_SECOND = ['Person.traces', 'Person.prints', 'Person.leaving', ...AGENT_LEFT];
/** What the last letter needs: the sealed address, the name and the language. It waits a day at most. */
const FOR_THE_LETTER = ['Person.ways', 'Person.facts'];
/** The object itself, among the stores of the receipt. */
const OWN = 'account';

/** The copy of the account, and its end. The whole member, once every layer is there. */
export class Person extends PersonAgent {
  static override readonly STEPS: readonly Step[] = [...PersonAgent.STEPS, COPY, ...PERSON_LATER];
  readonly #copy = new AccountCopy({
    storage: this.ctx.storage, files: this.env.FILES, board: this.env.BOARD, folder: folderOf(this.num),
    parts: () => this.parts(), reader: () => this.#reader, write: (work) => this.write(work), wake: () => this.wakeFor('account-copy'),
    leaving: () => erased(this.ctx.storage, this.num) !== undefined, changed: () => this.says({ say: 'export' }),
    letter: (until, id) => this.letter('copyReady', { name: this.facts?.name ?? '', until: dateOf(until, this.#reader) }, `copy:${id}`),
  });
  get #reader(): Reader { const { lang = 'en', zone = 'UTC' } = this.facts ?? {}; return { lang, zone }; }

  /** Another member left: their name goes out of what this one keeps, one page at a time. */
  forget(num: Num, who: Num): { gone: number; more: boolean } | Refusal {
    return this.bindTo(num) ?? this.write(() => {
      const page = this.drops(who);
      if (page.gone) this.#copy.again();
      return page;
    });
  }

  /** The number of somebody who left also goes out of the list of the places to visit, once nothing else of them is here. */
  protected override drops(who: Num): { gone: number; more: boolean } {
    const page = super.drops(who);
    if (page.more || who === this.num) return page;
    return { gone: page.gone + this.sql.exec("DELETE FROM traces WHERE place = 'person' AND id = ? RETURNING 1", who).toArray().length, more: false };
  }

  // ── The copy ──

  askCopy(num: Num): Export | Refusal { return this.bindTo(num) ?? this.#copy.start(); }
  copyView(num: Num): Export | Refusal { return this.bindTo(num) ?? this.#copy.view(); }
  /** Something that this member wrote was sealed for the law: its words leave the copy too, and the member asks for another one. */
  sealed(num: Num): true | Refusal { return this.bindTo(num) ?? this.write(() => { this.#copy.sealed(); return true as const; }); }
  /** The same for a private message, here and in the MailBox of everybody who received it. */
  override shutLetter(num: Num, letter: string, how: Shut, onward = true): true | Refusal {
    const done = super.shutLetter(num, letter, how, onward);
    return done === true && (how === 'seal' || how === 'hold') ? this.sealed(num) : done;
  }
  async copyPieces(num: Num, id: string): Promise<Pieces | Refusal> { return this.bindTo(num) ?? await this.#copy.pieces(id) ?? refuse('NOT_FOUND'); }
  /** What this member wrote in the conferences, the rooms and the reports is there, and each one gives it. */
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    const parts = super.parts();
    return {
      ...parts,
      // The row of a file is the file itself, and the picture belongs to the profile.
      files: async (next) => {
        const { rows, files, next: past } = await parts['files']!(next);
        return { rows: rows.map((row, i) => ({ ...row, files: files.slice(i, i + 1) })), files: files.slice(rows.length), next: past };
      },
      profile: async (next) => {
        const { rows, files, next: past } = await parts['profile']!(next);
        return { rows: rows.map((row) => ({ ...row, files })), files: rows.length ? [] : files, next: past };
      },
      posts: this.#outside('conference', (id, next) => from(() => conferenceAt(this.env, id).copyFor(id, this.num, next), 20)),
      talk: this.#outside('room', (id, next) => from(() => roomAt(this.env, id).copyFor(id, this.num, next), 20)),
      reports: (next) => from(() => deskAt(this.env).copyFor('desk', this.num, next), 20),
    };
  }
  /** One page of one place. `next` is the place, then where it goes on. */
  #outside(place: Trace, ask: (id: string, next: string | null) => Promise<Part>): (next: string | null) => Promise<Part> {
    return async (next) => {
      const cut = next?.indexOf(' ') ?? -1, before = cut < 0 ? next ?? '' : next!.slice(0, cut), inside = cut < 0 ? null : next!.slice(cut + 1);
      const id = inside === null ? this.#traces(place, before, 1)[0] : before;
      if (id === undefined) return NOTHING;
      let page = NOTHING;
      try { page = await ask(id, inside); } catch (e) { if (!(e instanceof Refused && e.word === 'NOT_FOUND')) throw e; }
      return { ...page, next: page.next !== null ? `${id} ${page.next}` : this.#traces(place, id, 1).length ? id : null };
    };
  }
  #traces(place: Trace, past: string, most: number): string[] {
    return this.sql.exec<{ id: string }>('SELECT id FROM traces WHERE place = ? AND id > ? ORDER BY id LIMIT ?', place, past, most).toArray().map((one) => one.id);
  }

  // ── The end ──

  /** The member typed the name of their account, at the door that asks for a sign-in of today. The number is the one of the receipt. */
  async leave(num: Num, sure: string): Promise<{ readonly number: string } | Refusal> {
    const no = this.bindTo(num); if (no) return no;
    const name = this.facts?.name ?? '';
    if (!name || sure.normalize('NFC').trim() !== name.normalize('NFC')) return refuse('BAD_REQUEST', 'sure');
    return this.#leaves();
  }
  /**
   * The operator ends the account of somebody who is suspended, such as a person under 16.
   * The operator's door has checked the right, the reason and the confirmation. No door of a member calls this.
   */
  async endSuspended(num: Num, why = ''): Promise<{ readonly number: string } | Refusal> {
    return this.bindTo(num) ?? (this.facts?.standing === 'suspended' ? this.#leaves(why) : refuse('CHANGED', 'standing'));
  }
  async #leaves(why = ''): Promise<{ readonly number: string }> {
    this.#begin(!!this.facts?.name, why);
    const { number } = this.#leaving!;
    // The page opens the receipt at once. When the bucket is silent, the job writes it.
    try { await this.#paper(); } catch (e) { failed('STORE_FAILED', e, { job: 'erase', kind: 'receipt' }); }
    return { number };
  }
  protected override finish(): void { this.#begin(!!this.facts?.name); }
  /** « Erased », the end of every session and each visit that is owed, in one write. */
  #begin(letter: boolean, why = ''): void {
    const { storage } = this.ctx, places = this.#places();
    if (erased(storage, this.num)) return;
    this.write(() => {
      this.says({ say: 'over', why: 'deleted' });
      this.wakeFor('erase');
      const stores = Object.fromEntries([...Object.keys(places), OWN].map((name) => [name, NEVER]));
      storage.kv.put('leaving', { number: newReceipt(), asked: Date.now(), letter, ended: null, ...(why && { why }), walks: {}, stores,
        lost: storage.kv.get('cameBack') ? ['conference', 'room', 'person'] : [], name: this.facts?.name ?? '' } satisfies Leaving);
      beginErase(storage, this.num, this.#erasing);
      this.sessions.endEvery(); // it closes their lines too
      this.ended(null);
      // A conference where this member only read is in no list of places. The visit closes the line that is still open there.
      for (const id of this.closing()) this.trace('conference', id);
    });
  }
  get #leaving(): Leaving | undefined { return this.ctx.storage.kv.get<Leaving>('leaving'); }
  #note(change: (was: Leaving) => Partial<Leaving>): void { const was = this.#leaving; if (was) this.ctx.storage.kv.put('leaving', { ...was, ...change(was) }); }

  /** Every place outside, by its name in stores.txt. What each one answers is written for the receipt. */
  #places(): Readonly<Record<string, Place>> {
    const walk: Walk = {
      read: (name) => ({ at: this.#leaving?.walks[name] ?? '', silent: this.#leaving?.silent?.[name] ?? [] }),
      write: (name, { at, silent }) => this.#note((was) => ({ walks: { ...was.walks, [name]: at }, silent: { ...was.silent, [name]: silent } })),
      next: (place, past, most) => this.#traces(place, past, most),
      again: (place, signal) => this.#nameAgain(place, signal),
    };
    const seen = (name: string, place: Place): Place => async (who, signal) => {
      const page = unwrap(await place(who, signal));
      signal.throwIfAborted();
      this.#saw(name, page.gone, page.more);
      if (name === 'desk' && !page.more) this.#note(() => ({ name: '' }));
      return page;
    };
    return Object.fromEntries(Object.entries({ ...this.visits(), ...placesOf(this.env, this.num, walk, () => this.#leaving?.name ?? '') }).map(([name, place]) => [name, seen(name, place)]));
  }
  /**
   * An object that came back from a copy has lost the names of the places where this member went after it. Every conference and room of the tree, and every member,
   * is asked then. A hidden conference and a private room are in no list, and `docs/operator.md` says so.
   */
  async #nameAgain(place: Trace, signal: AbortSignal): Promise<void> {
    if (!this.#leaving?.lost?.includes(place)) return;
    const note = (ids: readonly string[]): void => { signal.throwIfAborted(); this.write(() => { for (const id of ids) if (id !== this.num) this.trace(place, id); }); };
    if (place !== 'person') {
      const tree = await from(() => boardAt(this.env).tree(BOARD), 10);
      note((place === 'room' ? tree.rooms : tree.conferences).map((one) => one.id));
    } else for (let next: string | null = null, more = true; more;) {
      const page: Roll = await from(() => directoryAt(this.env).roll('directory', '', next, 500), 10);
      note(page.rows.map((one) => one.id));
      next = page.next; more = next !== null;
    }
    this.#note((was) => ({ lost: was.lost?.filter((one) => one !== place) ?? [] }));
  }
  #saw(name: string, gone: number, more: boolean, left?: number): void {
    this.#note(({ stores }) => ({ stores: { ...stores, [name]: after(stores[name] ?? NEVER, gone, more, Date.now(), left) } }));
  }
  get #erasing(): Erasing {
    return {
      places: this.#places(), stays: [],
      own: () => {
        const gone = emptyObject(this.ctx.storage, ['Person.leaving']);
        this.#saw(OWN, gone, false);
        return gone;
      },
      last: async () => { await this.#paper(true); this.ctx.storage.kv.delete('leaving'); },
    };
  }
  protected override jobs(): Readonly<Record<string, Job>> {
    const { storage } = this.ctx;
    return {
      ...whileHere(storage, this.num, { ...super.jobs(), 'account-copy': { seconds: 300, run: (signal) => this.#copy.run(signal) } }),
      erase: { seconds: 600, run: (signal) => this.#end(signal) },
    };
  }
  /** The last letter, the visits that are due, then this object itself. */
  async #end(signal: AbortSignal): Promise<number | null> {
    const later = await this.#goodbye(signal), next = await eraseJob(this.ctx.storage, () => this.#erasing).run(signal);
    signal.throwIfAborted();
    this.#emptyFirst();
    await this.#paper();
    return next === null ? later : Math.min(next, later ?? next);
  }
  /** The address is still here, sealed, and it leaves just after. When the mail service is silent, the letter waits a day and the address with it. */
  async #goodbye(signal: AbortSignal): Promise<number | null> {
    const it = this.#leaving;
    if (!it?.letter) return null;
    const receipt = `${new URL(this.env.PAGE).origin}/#open=receipt&number=${it.number}`;
    const how = await this.letter(it.why ? 'erased' : 'deleted', { number: it.number, receipt, ...(it.why && { reason: it.why }) }, `deleted:${it.number}`).catch(() => 'later' as const);
    signal.throwIfAborted();
    if (how === 'later' && Date.now() < it.asked + DAY) return Date.now() + SOON;
    this.#note(() => ({ letter: false }));
    return null;
  }
  /**
   * What this object keeps leaves as soon as the visits that read it are over, but for the list of the places and what a letter that waits needs.
   * A neighbour that is silent for days does not keep the MailBox of somebody who left. « Ended » waits for each place.
   */
  #emptyFirst(): void {
    const it = this.#leaving, first = (erasureOf(this.ctx.storage, this.num)?.waiting ?? []).filter((one) => one.visit < 2).map((one) => one.place);
    // The prints and the keys of the portal stay for the second visit, so theirs read nothing that leaves here.
    const { prints: _, agent: _agent, ...read } = this.visits();
    if (!it || first.some((place) => Object.hasOwn(read, place))) return;
    const full = it.stores[OWN]!.left !== 0, ends = it.ended === null && !first.length;
    if (full || ends) this.write(() => {
      if (full) this.#saw(OWN, emptyObject(this.ctx.storage, it.letter ? [...FOR_THE_SECOND, ...FOR_THE_LETTER] : FOR_THE_SECOND), false, it.letter ? 1 : 0);
      if (ends) this.#note(() => ({ ended: Date.now() }));
    });
  }
  async #paper(over = false): Promise<void> {
    const it = this.#leaving;
    if (it) await this.env.FILES.put(receiptKey(it.number), JSON.stringify(viewOf(it.number, it.asked, it.ended, it.stores, over)), { httpMetadata: { contentType: 'application/json' } });
  }

  /** A copy of this object came back. Whoever left since then leaves again, this member too, and no letter says it a second time. */
  protected override opening(after_: Opening): void {
    super.opening(after_);
    this.ctx.storage.kv.put('cameBack', Date.now());
    for (const who of after_.erased) if (who !== this.num) while (this.drops(who).more) { /* one page at a time */ }
    if (after_.erased.includes(this.num)) this.#begin(false); else this.#copy.drop();
  }
}
