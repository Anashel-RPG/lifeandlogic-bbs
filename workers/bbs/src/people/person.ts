// follows: owner, queue
import { isRefusal, refuse, Refused, type Refusal } from '#hub-core/door/refusal';
import type { Opening } from '#hub-core/object/copy';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { conferenceAt, directoryAt, from } from '../ask';
import { PersonDesk } from '../desk/person';
import type { DirectoryLine, Item, Part, Place, Shut, Stored } from '../inside';
import type { FileRef, Num, Page } from '../shapes/base';
import type { Blocked, Profile, ProfileChange, Settings } from '../shapes/desk';
import type { Facts, Glance } from '../sign/person';
import { tidy } from './names';

/** `picture` is the number of one of the member's own uploads. */
interface About { readonly location: string; readonly about: string; readonly picture: string | null }
const NOTHING: About = { location: '', about: '', picture: null };
const BLOCKS: Step = { name: 'blocks', sql: 'CREATE TABLE blocks (who TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID; CREATE INDEX blocks_at ON blocks (at, who)' };
interface BlockRow extends Record<string, SqlStorageValue> { who: string; name: string; at: number }
const blockedOf = ({ who, name, at }: BlockRow): Blocked => ({ id: who, name, at });
const PICTURES: readonly string[] = ['png', 'jpeg', 'gif', 'webp'], ALL = 'directory', LIST = 'people:list', ONLINE = 'people:online', AROUND = 'people:around', PAGE = 50;
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The profile, the choice to be listed and seen, and the people that this member blocked. */
export abstract class PersonPeople extends PersonDesk {
  static override readonly STEPS: readonly Step[] = [...PersonDesk.STEPS, BLOCKS];
  protected override owes(): Readonly<Record<string, Handler>> {
    return { ...super.owes(), [LIST]: () => this.#tellLine(), [ONLINE]: () => this.#tellOnline(), [AROUND]: ({ target }) => this.#around(target) };
  }
  /** After a copy came back nobody is here yet, and the Directory hears the line again. */
  protected override opening(after: Opening): void {
    super.opening(after);
    this.ctx.storage.kv.delete('here');
    if (this.facts) this.owe(LIST, this.num, 'line');
  }

  // ── What the Directory knows ──
  protected override get facts(): Facts | null { return super.facts; }
  /** A name that was just chosen, a new one, a suspension and its end all change the line in the Directory. It is owed in the same change. */
  protected override set facts(now: Facts) {
    const was = super.facts;
    super.facts = now;
    if (now.standing !== 'new' && (was?.name !== now.name || was.standing !== now.standing)) this.owe(LIST, this.num, 'line');
  }
  protected override settled(was: Settings, now: Settings): void {
    super.settled(was, now);
    if (was.listed !== now.listed || was.online !== now.online || was.chat !== now.chat) this.owe(LIST, this.num, 'line');
  }
  /** At each visit the whole line is compared again, so that a Directory that came back from an older copy repairs itself. */
  protected override present(yes: boolean): void {
    super.present(yes);
    this.write(() => {
      if (yes) this.ctx.storage.kv.put('here', true); else this.ctx.storage.kv.delete('here');
      if (yes || this.#online !== null) this.owe(yes ? LIST : ONLINE, this.num, 'here');
    });
  }
  /** Null: this member does not show it. */
  get #online(): boolean | null { return this.facts?.standing === 'member' && this.settings.online ? this.ctx.storage.kv.get('here') === true : null; }
  get #line(): DirectoryLine | null {
    const { listed, chat } = this.settings;
    return this.facts?.standing === 'member' && listed ? { name: this.facts.name, location: this.#about.location, chat, online: this.#online } : null;
  }
  /** The line as it is now, then the name, which the Directory already holds but for the day after a copy came back. */
  async #tellLine(): Promise<void | 'refused'> {
    const { facts } = this; if (!facts || facts.standing === 'new' || facts.standing === 'leaving') return;
    await from(() => directoryAt(this.env).list(ALL, this.num, this.#line));
    const claimed: true | Refusal = await directoryAt(this.env).claim(ALL, this.num, facts.name, true);
    if (isRefusal(claimed) && claimed.refused === 'CHANGED') return 'refused';
  }
  async #tellOnline(): Promise<void> {
    const online = this.#online;
    if (online !== null) await from(() => directoryAt(this.env).online(ALL, this.num, online));
  }

  // ── The profile ──
  get #about(): About { return this.ctx.storage.kv.get<About>('profile') ?? NOTHING; }
  /** The files of these numbers. The layer of the files answers. */
  protected stored(_ids: readonly string[]): { readonly files: readonly Stored[]; readonly waiting: readonly string[] } { return { files: [], waiting: [] }; }
  /** Whether the profile shows this upload. Each layer that keeps files adds its own over `super.usesFile(file)`. */
  protected usesFile(file: string): boolean { return this.#about.picture === file || this.ctx.storage.kv.get<About>('profile-held')?.picture === file; }
  get #picture(): Stored | null { const { picture } = this.#about; return (picture !== null && this.stored([picture]).files[0]) || null; }

  /** What another member may see of this one. Somebody without a name, somebody who left and nobody are one answer. `blocked` is the word of the one who asks, and their own object knows it. */
  profile(num: Num, _asks: Num): Profile | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const { facts } = this, picture = this.#picture; if (!facts || facts.standing === 'new' || facts.standing === 'leaving') return refuse('NOT_FOUND');
    const { location, about } = this.#about;
    let shown: FileRef | null = null;
    if (picture) { const { id, name, size, type, print } = picture; shown = { id, name, size, type, print, path: `/files/people/${num}/${id}` }; }
    return { id: num, name: facts.name, location, about, picture: shown, since: facts.joined, online: this.#online, chat: facts.standing === 'member' && this.settings.chat, blocked: false };
  }
  /** The profile that somebody reports, for the operator's desk. */
  profileFor(num: Num): Item | Refusal {
    const seen = this.profile(num, num); if (isRefusal(seen)) return seen;
    const picture = this.#picture;
    return { about: { id: num, name: seen.name }, at: seen.since, title: seen.name, text: [seen.location, seen.about].filter(Boolean).join('\n\n'), around: [], files: picture ? [picture] : [] };
  }
  /** The operator took the profile away: its words and its picture leave, and only the case at the desk still has them. The name stays, and nothing brings the rest back.
   * One that is held for the law waits here, where nobody reads it, and it comes back when the report was a mistake. What its member wrote meanwhile stays. */
  shutProfile(num: Num, how: Shut): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const { kv } = this.ctx.storage, held = kv.get<About>('profile-held'), empty = same(this.#about, NOTHING), back = how === 'free' && empty ? held : undefined;
    const now = back ?? (how === 'remove' || ((how === 'seal' || how === 'hold') && !held) ? NOTHING : this.#about);
    this.write(() => {
      if (how === 'hold' && !empty && !held) kv.put('profile-held', this.#about);
      if (held && (how === 'seal' || how === 'free')) kv.delete('profile-held');
      if (same(this.#about, now)) return;
      kv.put('profile', now);
      this.owe(LIST, num, 'line');
      this.says({ say: 'desk' });
    });
    return true;
  }

  /**
   * A new name is claimed first. The Directory is owed the line before the claim too: when the rest fails, it goes back to the name that this member still has.
   * `operator`: the door has just asked.
   */
  async change(num: Num, { name: given, location, about, picture }: ProfileChange, operator = false): Promise<Profile | Refusal> {
    const no = this.#closed(num); if (no) return no;
    if (picture && !PICTURES.includes(this.stored([picture]).files[0]?.type ?? '')) return refuse('BAD_REQUEST', 'type');
    const name = tidy(given);
    if (name !== this.facts!.name) {
      this.write(() => { this.owe(LIST, num, 'line'); });
      const claimed: true | Refusal = await directoryAt(this.env).claim(ALL, num, name, operator); if (isRefusal(claimed)) return claimed;
      const late = this.#closed(num); if (late) return late;
    }
    const was = this.#about, now: About = { location, about, picture: picture === undefined ? was.picture : picture }, facts = this.facts!;
    if (name !== facts.name || !same(was, now)) this.write(() => {
      this.ctx.storage.kv.put('profile', now);
      if (name !== facts.name) this.facts = { ...facts, name };
      if (location !== was.location) this.owe(LIST, num, 'line');
      this.says({ say: 'desk' });
    });
    return this.profile(num, num);
  }
  #closed(num: Num): Refusal | undefined { return this.bindTo(num) ?? (this.facts?.standing === 'member' ? undefined : refuse('CLOSED')); }

  // ── The people blocked ──
  /** Whether this member blocked that one. Never told to the other side. */
  protected blocks(who: Num | null): boolean { return who !== null && this.sql.exec('SELECT 1 FROM blocks WHERE who = ?', who).toArray().length > 0; }
  /** The numbers that this member blocked, for the lists that a door filters: posts, talk. */
  blocked(num: Num): readonly Num[] | Refusal { return this.bindTo(num) ?? this.#blocked(); }
  #blocked(): Num[] { return this.sql.exec<{ who: string }>('SELECT who FROM blocks ORDER BY at, who').toArray().map(({ who }) => who); }
  /** The same for the window, the newest first. */
  blockedPage(num: Num, next: string | null): Page<Blocked> | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const [at = '', who = ''] = (next ?? '').split('.'), from = /^\d{1,15}$/.test(at) ? Number(at) : Number.MAX_SAFE_INTEGER;
    const rows = this.sql.exec<BlockRow>('SELECT * FROM blocks WHERE (at, who) < (?, ?) ORDER BY at DESC, who DESC LIMIT ?', from, who, PAGE + 1).toArray(), last = rows[PAGE - 1];
    return { rows: rows.slice(0, PAGE).map(blockedOf), next: rows.length > PAGE && last ? `${last.at}.${last.who}` : null };
  }
  /**
   * A place in a private conference that somebody I blocked gives, or that they control alone, is dropped here. The conference hears « true » like any other time, so nobody is told.
   * A place that I already have in a private conference stays when a blocked controller changes my role there. The one that they gave me while it was open goes when it becomes private.
   */
  override seat(num: Num, place: Place): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (!place.hidden || !(this.blocks(place.alone ?? null) || this.blocks(place.by ?? null))) return super.seat(num, place);
    const has = this.places(num); if (isRefusal(has)) return has;
    const mine = has.some((one) => one.conference === place.conference && one.hidden);
    return mine && !this.blocks(place.alone ?? null) ? super.seat(num, place) : this.unseat(num, place.conference);
  }
  /** After a block: the private conferences that this person controls alone leave my Desktop. Each conference is asked now, because who controls it can change. */
  async #around(who: Num): Promise<void> {
    const has = this.places(this.num); if (isRefusal(has)) return;
    for (const { conference, hidden } of has) {
      if (!hidden) continue;
      const alone = await conferenceAt(this.env, conference).alone(conference, this.num);
      if (isRefusal(alone)) { if (alone.refused === 'NOT_FOUND') continue; throw new Refused(alone.refused); }
      // Unblocked while it was asked: the places stay.
      if (alone === who && this.blocks(who)) this.unseat(this.num, conference);
    }
  }
  /** The door has seen that this person exists, and left a trace with them, so that the end of their account finds this row. */
  block(num: Num, who: Num, name: string): true | Refusal {
    const no = this.#closed(num); if (no) return no;
    if (who === num) return refuse('BAD_REQUEST', 'who');
    if (!this.blocks(who)) this.write(() => {
      this.sql.exec('INSERT INTO blocks (who, name, at) VALUES (?, ?, ?)', who, name, Date.now());
      // The end of this account follows it to the other side, which keeps a trace of this one.
      this.trace('person', who);
      this.owe(AROUND, who, '');
      this.says({ say: 'desk' });
    });
    return true;
  }
  unblock(num: Num, who: Num): true | Refusal {
    const no = this.#closed(num); if (no) return no;
    if (this.blocks(who)) this.write(() => { this.#unblock(who); this.says({ say: 'desk' }); });
    return true;
  }
  #unblock(who: Num): number { return this.sql.exec('DELETE FROM blocks WHERE who = ? RETURNING 1', who).toArray().length; }
  protected override glance(): Glance { return { ...super.glance(), blocked: this.#blocked() }; }

  // ── The copy of the account, and the people who left ──
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    return { ...super.parts(), profile: () => Promise.resolve(this.#mine()), blocked: (next) => Promise.resolve(this.#block(next)) };
  }
  #mine(): Part {
    const { location, about } = this.#about, { listed, online, chat } = this.settings, picture = this.#picture, { name = '', joined: since } = this.facts ?? {};
    return { rows: [{ kind: 'profile', value: { name, location, about, listed, online, chat, since } }], files: picture ? [picture] : [], next: null };
  }
  #block(next: string | null): Part {
    const page = this.blockedPage(this.num, next); if (isRefusal(page)) return { rows: [], files: [], next: null };
    return { rows: page.rows.map((value) => ({ kind: 'blocked', value })), files: [], next: page.next };
  }
  protected override drops(who: Num): { gone: number; more: boolean } {
    const above = super.drops(who), gone = this.#unblock(who);
    if (gone) this.says({ say: 'desk' });
    return { gone: above.gone + gone, more: above.more };
  }
}
