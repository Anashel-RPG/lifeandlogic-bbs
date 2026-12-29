// follows: owner, home, ceiling
import { isRefusal, Refused, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { from, personAt } from '../ask';
import { leaveLobby } from '../board/lobby';
import type { Part, Place } from '../inside';
import { say } from '../say';
import type { Num, Role } from '../shapes/base';
import type { DeskView, IconLayout, Layout, Mark, MarkChange, Settings, Shortcut } from '../shapes/desk';
import { PersonBase } from '../sign/person';
import { numbersIn } from './layout';
import { applied, NOTHING } from './marks';
import { settingsOf, type Change } from './settings';

/** The Desktop as the member's object knows it. The door adds the newest numbers of the closed conferences, which only those conferences know. */
export interface Desktop { readonly view: Omit<DeskView, 'seats'>; readonly places: readonly Place[] }

const DESK: Step = {
  name: 'desk', sql: `
  CREATE TABLE layouts (key TEXT PRIMARY KEY, layout TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE shortcuts (id TEXT PRIMARY KEY, kind TEXT NOT NULL, target TEXT NOT NULL, name TEXT NOT NULL, icon TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (kind, target)) WITHOUT ROWID;
  CREATE TABLE seats (conference TEXT PRIMARY KEY, name TEXT NOT NULL, parent TEXT, last INTEGER NOT NULL, hidden INTEGER NOT NULL, role TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE marks (id INTEGER PRIMARY KEY, conference TEXT NOT NULL UNIQUE, upto INTEGER NOT NULL, ahead TEXT NOT NULL, back TEXT NOT NULL);
  CREATE TABLE first_reads (mark INTEGER NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (mark, n)) WITHOUT ROWID`,
};
/** What a Desktop shows before it is a list. */
const SHORTCUTS = 200, PAGE = 500, SIZES = 12, NOTICED = 40;
type Row = Record<string, SqlStorageValue>;
interface MarkRow extends Row { id: number; conference: string; upto: number; ahead: string; back: string }
interface SeatRow extends Row { conference: string; name: string; parent: string | null; last: number; hidden: number; role: string }
const markOf = ({ conference, upto, ahead, back }: MarkRow): Mark => ({ conference, upto, read: JSON.parse(ahead) as number[], unread: JSON.parse(back) as number[] });
const placeOf = ({ conference, name, parent, last, hidden, role }: SeatRow): Place => ({ conference, name, parent, last, hidden: hidden === 1, role: role as Role });
/** A hidden conference that this member finds. The board's lobby reads these when a line opens. */
const isSecret = (place: Place | undefined): boolean => Boolean(place?.hidden && place.role !== 'none');
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The Desktop, the settings, the places in closed conferences, and what is read. */
export abstract class PersonDesk extends PersonBase {
  static override readonly STEPS: readonly Step[] = [...PersonBase.STEPS, DESK];

  protected override owes(): Readonly<Record<string, Handler>> {
    // The lobby read the hidden conferences when the line opened. The line closes, and the page comes back with the list of now.
    return { ...super.owes(), 'desk:lobby': async () => { await leaveLobby(this.env, this.num); }, 'desk:named': ({ target }) => this.#tell(target) };
  }

  // ── The settings ──
  /** What the member chose, laid over what everybody starts with. */
  protected get settings(): Settings { return settingsOf(this.ctx.storage.kv.get<Change>('settings'), this.facts); }
  /** The settings changed. A layer that shows some of them outside owes that work here: same change, no wait inside. */
  protected settled(_was: Settings, _now: Settings): void { /* nothing outside at this layer */ }

  /** A member who is suspended or gone writes nothing, even when the door let them in a moment before. */
  #closed(num: Num): Refusal | undefined { return this.bindTo(num) ?? (this.facts?.standing === 'member' ? undefined : refuse('CLOSED')); }

  desk(num: Num): Desktop | Refusal {
    const no = this.#closed(num); if (no) return no;
    const { unread, today, blocked } = this.glance();
    const home = this.ctx.storage.kv.get<string>('home') ?? null, kept = { settings: this.settings, layouts: this.#layouts(), icons: this.#icons(), shortcuts: this.#shortcuts() };
    return { view: { ...kept, mail: { unread }, dates: { today }, marks: this.#marks(), home, blocked }, places: this.#places() };
  }

  settle(num: Num, change: Change): Settings | Refusal {
    const no = this.#closed(num); if (no) return no;
    const was = this.settings, { lang = was.lang, zone = was.zone, ...rest } = change;
    if (same({ ...was, ...change }, was)) return was;
    return this.write(() => {
      this.ctx.storage.kv.put('settings', { ...this.ctx.storage.kv.get<Change>('settings'), ...rest });
      if (lang !== was.lang || zone !== was.zone) this.facts = { ...this.facts!, lang, zone };
      this.settled(was, this.settings);
      this.says({ say: 'desk' });
      return this.settings;
    });
  }

  // ── The windows ──
  #layouts(): Record<string, Layout> {
    const all = this.sql.exec<{ key: string; layout: string }>('SELECT key, layout FROM layouts').toArray();
    return Object.fromEntries(all.map(({ key, layout }) => [key, JSON.parse(layout) as Layout]));
  }
  /** The members who left, or who never were, as far as this object heard since it woke. Their window is not kept again, and nobody is asked again. */
  readonly #nobody = new Set<Num>();
  /** Takes out of a layout the windows that name one of these. A number is never a part of another word. */
  #without(layout: Layout, gone: Iterable<Num>): Layout {
    const all = [...gone];
    return all.length ? Object.fromEntries(Object.entries(layout).filter((one) => { const text = JSON.stringify(one); return !all.some((who) => text.includes(who)); })) : layout;
  }
  /** Inside a change. Gives how many windows closed. */
  #shut(who: Num): number {
    let gone = 0;
    if (this.#nobody.size >= 1000) this.#nobody.clear();
    this.#nobody.add(who);
    for (const [key, windows] of Object.entries(this.#layouts())) {
      const left = this.#without(windows, [who]), less = Object.keys(windows).length - Object.keys(left).length;
      if (less) this.sql.exec('UPDATE layouts SET layout = ? WHERE key = ?', JSON.stringify(left), key);
      gone += less;
    }
    return gone;
  }
  /** A window names them: their object learns who keeps their number, then this one learns that it did. Somebody who left meanwhile, or nobody, loses the window. */
  async #tell(who: Num): Promise<void> {
    try {
      await from(() => personAt(this.env, who).profile(who, this.num));
      await from(() => personAt(this.env, who).went(who, 'person', this.num));
    } catch (e) {
      if (!(e instanceof Refused && e.word === 'NOT_FOUND')) throw e;
      this.write(() => { if (this.#shut(who)) this.says({ say: 'desk' }); });
      return;
    }
    this.write(() => this.trace('person', who));
  }
  #told(who: Num): boolean { return this.sql.exec("SELECT 1 FROM traces WHERE place = 'person' AND id = ?", who).toArray().length > 0; }
  /** `session` wrote it, and its page knows it already: the other sessions hear that it changed. */
  arrange(num: Num, key: string, layout: Layout, session: string): true | Refusal {
    const no = this.#closed(num); if (no) return no;
    const text = JSON.stringify(this.#without(layout, this.#nobody)), was = this.sql.exec<{ layout: string }>('SELECT layout FROM layouts WHERE key = ?', key).toArray()[0];
    if (was?.layout === text) return true;
    // A trace alone may come from a letter, and a window alone from before this rule. With both, their object was told.
    const named = new Set(numbersIn(JSON.stringify(this.#layouts()))), fresh = numbersIn(text).filter((who) => who !== num && !(named.has(who) && this.#told(who)));
    this.write(() => {
      this.sql.exec('INSERT INTO layouts (key, layout) VALUES (?, ?) ON CONFLICT DO UPDATE SET layout = excluded.layout', key, text);
      for (const who of fresh) this.owe('desk:named', who, '');
    });
    say(this.ctx, this.lines, { say: 'desk' }, { who: (seat) => seat.person !== session });
    return true;
  }

  // ── The icons ──
  #icons(): IconLayout[] {
    const rows = this.sql.exec<{ size: string; places: string }>('SELECT size, places FROM desk_icons ORDER BY at DESC, size').toArray();
    return rows.map(({ size, places }) => ({ size, places: JSON.parse(places) as IconLayout['places'] }));
  }
  /** The places on one size of grid. No place at all: that size is forgotten. The size arranged the longest ago leaves when there is one too many. */
  put(num: Num, { size, places }: IconLayout): true | Refusal {
    const no = this.#closed(num); if (no) return no;
    const text = JSON.stringify(places), was = this.sql.exec<{ places: string }>('SELECT places FROM desk_icons WHERE size = ?', size).toArray()[0];
    if ((was?.places ?? '{}') === text) return true;
    this.write(() => {
      if (text === '{}') this.sql.exec('DELETE FROM desk_icons WHERE size = ?', size);
      else {
        const { at } = this.sql.exec<{ at: number }>('SELECT max(?, coalesce(max(at), 0) + 1) AS at FROM desk_icons', Date.now()).one();
        this.sql.exec('INSERT INTO desk_icons (size, places, at) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET places = excluded.places, at = excluded.at', size, text, at);
        this.sql.exec('DELETE FROM desk_icons WHERE size NOT IN (SELECT size FROM desk_icons ORDER BY at DESC LIMIT ?)', SIZES);
      }
      this.says({ say: 'desk' });
    });
    return true;
  }

  // ── The shortcuts ──
  #shortcuts(): Shortcut[] { return this.sql.exec<Row>('SELECT id, kind, target, name, icon FROM shortcuts ORDER BY at, id').toArray() as unknown as Shortcut[]; }
  /** One for each thing. The same one again takes the new name and the new drawing, and stays where it is. */
  pin(num: Num, { kind, target, name, icon }: Omit<Shortcut, 'id'>): Shortcut | Refusal {
    const no = this.#closed(num); if (no) return no;
    const all = this.#shortcuts(), had = all.find((s) => s.kind === kind && s.target === target), now: Shortcut = { id: had?.id ?? crypto.randomUUID(), kind, target, name, icon };
    if (had && had.name === name && had.icon === icon) return had;
    if (!had && all.length >= SHORTCUTS) return refuse('BAD_REQUEST', 'full');
    return this.write(() => {
      const at = Math.max(Date.now(), this.sql.exec<{ at: number }>('SELECT coalesce(max(at), 0) + 1 AS at FROM shortcuts').one().at);
      if (kind !== 'folder' && kind !== 'thing') this.trace(kind, target);
      this.sql.exec(`INSERT INTO shortcuts (id, kind, target, name, icon, at) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (kind, target) DO UPDATE SET name = excluded.name, icon = excluded.icon`, now.id, kind, target, name, icon, at);
      this.says({ say: 'desk' });
      return now;
    });
  }
  /** Removed already, or never there: the same answer, and the thing itself is never touched. */
  unpin(num: Num, id: string): true | Refusal {
    const no = this.#closed(num); if (no) return no;
    const had = this.#shortcuts().find((s) => s.id === id);
    if (had) this.write(() => { this.unpinned(had.kind, had.target); this.says({ say: 'desk' }); });
    return true;
  }
  /** The thing is gone, such as a folder or a person: its shortcut leaves with the drawing chosen for it. Inside a change. Gives how many left. */
  protected unpinned(kind: Shortcut['kind'], target: string): number {
    const gone = this.sql.exec<{ id: string }>('DELETE FROM shortcuts WHERE kind = ? AND target = ? RETURNING id', kind, target).toArray(), kept = this.ctx.storage.kv.get<Change>('settings');
    const names = new Set(gone.flatMap(({ id }) => [id, `shortcut:${id}`])), icons = Object.entries(kept?.deskIcons ?? {}), left = icons.filter(([object]) => !names.has(object));
    if (left.length < icons.length) this.ctx.storage.kv.put('settings', { ...kept, deskIcons: Object.fromEntries(left) });
    return gone.length;
  }

  // ── The BBS of this member ──
  /** The number of the one that this member has. With none, `fresh` is theirs from now on: the same act twice, or two at once, make one. */
  homeFor(num: Num, fresh: string): string | Refusal {
    const no = this.#closed(num); if (no) return no;
    const had = this.ctx.storage.kv.get<string>('home');
    if (!had) this.write(() => { this.ctx.storage.kv.put('home', fresh); this.trace('conference', fresh); this.says({ say: 'desk' }); });
    return had ?? fresh;
  }
  /** It ended, or somebody else runs it now. */
  homeless(num: Num, id: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (this.ctx.storage.kv.get<string>('home') === id) this.write(() => { this.ctx.storage.kv.delete('home'); this.says({ say: 'desk' }); });
    return true;
  }

  // ── The places ──
  /** A right changed in a conference: the place is written, and every open page hears it. */
  seat(num: Num, { conference, name, parent, last, hidden, role }: Place): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (!this.facts) return refuse('NOT_FOUND');
    const now: Place = { conference, name, parent, last, hidden, role }, was = this.#places().find((p) => p.conference === conference);
    if (same(was, now)) return true;
    this.write(() => {
      this.trace('conference', conference);
      this.sql.exec('INSERT OR REPLACE INTO seats (conference, name, parent, last, hidden, role) VALUES (?, ?, ?, ?, ?, ?)', conference, name, parent, last, hidden ? 1 : 0, role);
      if (isSecret(was) !== isSecret(now)) this.owe('desk:lobby', 'lobby', '');
      if (role === 'none') this.unpinned('conference', conference);
      if (was?.role !== role) this.says({ say: 'rights', conference });
      this.says({ say: 'desk' });
    });
    return true;
  }
  /** The marks stay: when the place comes back, what was read is still read. The shortcut to a hidden conference leaves, because it would open nothing. */
  unseat(num: Num, conference: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const was = this.#places().find((p) => p.conference === conference);
    if (was) this.write(() => {
      this.sql.exec('DELETE FROM seats WHERE conference = ?', conference);
      if (isSecret(was)) this.owe('desk:lobby', 'lobby', '');
      if (was.hidden) this.unpinned('conference', conference);
      this.says({ say: 'rights', conference });
      this.says({ say: 'desk' });
    });
    return true;
  }
  #places(): Place[] { return this.sql.exec<SeatRow>('SELECT * FROM seats ORDER BY name, conference').toArray().map(placeOf); }
  /** The conferences where this member has a place of their own. `none` is one too: this member finds nothing there, whatever the others may do. */
  places(num: Num): readonly Place[] | Refusal { return this.bindTo(num) ?? this.#places(); }

  // ── What is read ──
  #marks(): Mark[] { return this.sql.exec<MarkRow>('SELECT * FROM marks ORDER BY id').toArray().map(markOf); }
  /** The right to see the conference was asked by the door. The first reading of each post is written once and never changes.
   *  A member's `own` post counts as read, and its History has no reading until they open it. */
  mark(num: Num, { conference, ...change }: MarkChange, own = false): true | Refusal {
    const no = this.#closed(num); if (no) return no;
    const row = this.sql.exec<MarkRow>('SELECT * FROM marks WHERE conference = ?', conference).toArray()[0], was = row ? markOf(row) : NOTHING(conference), now = applied(was, change);
    const moved = !same(was, now), read = own ? [] : change.read ?? [];
    if (!moved && !read.length) return true;
    this.write(() => {
      const { id } = this.sql.exec<{ id: number }>(
        `INSERT INTO marks (conference, upto, ahead, back) VALUES (?, ?, ?, ?)
        ON CONFLICT (conference) DO UPDATE SET upto = excluded.upto, ahead = excluded.ahead, back = excluded.back RETURNING id`,
        conference, now.upto, JSON.stringify(now.read), JSON.stringify(now.unread)).one();
      if (read.length) this.sql.exec('INSERT OR IGNORE INTO first_reads (mark, n, at) SELECT ?, value, ? FROM json_each(?)', id, Date.now(), JSON.stringify(read));
      if (moved) this.says({ say: 'desk' });
    });
    return true;
  }
  /** The announcements of one conference that this member read. Suspended or not, they are theirs. */
  noticesRead(num: Num, conference: string): readonly number[] | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const [row] = this.sql.exec<{ seen: string }>('SELECT seen FROM notices_read WHERE conference = ?', conference).toArray();
    return row ? JSON.parse(row.seen) as number[] : [];
  }
  /** `n`: announcements that are there now, as the door found them. A conference holds twenty, so forty numbers are more than enough to keep. */
  noticed(num: Num, conference: string, n: readonly number[]): true | Refusal {
    const no = this.#closed(num) ?? this.noticesRead(num, conference); if (isRefusal(no)) return no;
    const seen = [...new Set([...n, ...no])].sort((a, b) => b - a).slice(0, NOTICED);
    if (seen.length !== no.length || seen.some((one, i) => one !== no[i])) {
      this.write(() => { this.sql.exec('INSERT OR REPLACE INTO notices_read (conference, seen) VALUES (?, ?)', conference, JSON.stringify(seen)); });
    }
    return true;
  }
  /** When this member read a post for the first time, for its History. Null: not yet. */
  firstRead(num: Num, conference: string, n: number): number | null | Refusal {
    const no = this.bindTo(num); if (no) return no;
    return this.sql.exec<{ at: number }>('SELECT f.at FROM marks m JOIN first_reads f ON f.mark = m.id WHERE m.conference = ? AND f.n = ?', conference, n).toArray()[0]?.at ?? null;
  }

  // ── The copy of the account, and the people who left ──
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    return { ...super.parts(), desk: (next) => Promise.resolve(this.#part(next)) };
  }
  /** Everything but the readings on the first page, then the readings by pages. */
  #part(next: string | null): Part {
    const [mark = 0, n = 0] = (next ?? '').split('.').map(Number), rows: { kind: string; value: unknown }[] = [];
    if (next === null) {
      rows.push({ kind: 'settings', value: this.settings });
      for (const [key, windows] of Object.entries(this.#layouts())) rows.push({ kind: 'layout', value: { key, windows } });
      for (const value of this.#icons()) rows.push({ kind: 'icons', value });
      for (const value of this.#shortcuts()) rows.push({ kind: 'shortcut', value });
      for (const { conference, name, role } of this.#places()) rows.push({ kind: 'place', value: { conference, name, role } });
      for (const value of this.#marks()) rows.push({ kind: 'mark', value });
      for (const { conference, seen } of this.sql.exec<{ conference: string; seen: string }>('SELECT * FROM notices_read ORDER BY conference')) {
        rows.push({ kind: 'announcements read', value: { conference, n: JSON.parse(seen) as number[] } });
      }
    }
    const reads = this.sql.exec<{ mark: number; n: number; at: number; conference: string }>(
      'SELECT f.mark, f.n, f.at, m.conference FROM first_reads f JOIN marks m ON m.id = f.mark WHERE (f.mark, f.n) > (?, ?) ORDER BY f.mark, f.n LIMIT ?', mark, n, PAGE).toArray();
    for (const { conference, n: post, at } of reads) rows.push({ kind: 'reading', value: { conference, n: post, at } });
    const last = reads.at(-1);
    return { rows, files: [], next: last && reads.length === PAGE ? `${last.mark}.${last.n}` : null };
  }
  protected override drops(who: Num): { gone: number; more: boolean } {
    const above = super.drops(who);
    const gone = this.unpinned('person', who) + this.#shut(who);
    if (gone) this.says({ say: 'desk' });
    return { gone: above.gone + gone, more: above.more };
  }
}
