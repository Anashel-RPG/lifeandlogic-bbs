// follows: owner, view, ceiling
import { refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { Gauge, nightAfter } from '#hub-core/object/ceiling';
import type { Opening } from '#hub-core/object/copy';
import { erased, eraseHere } from '#hub-core/object/erase';
import type { Step } from '#hub-core/steps';
import type { DirectoryLine } from '../inside';
import { Kept } from '../kept';
import type { Num, Page } from '../shapes/base';
import type { Listed } from '../shapes/desk';
import { claimOf, folded, isGreek, partsOf, plainOf, tidy, wordsOf, wrongWith } from './names';

const DAY = 86_400_000;
/** How long a name that somebody left stays theirs, and how many of them. */
const RESERVED = 30 * DAY, OLDER = 10;
const LISTS: Step = {
  name: 'directory', sql: `
  CREATE TABLE names (key TEXT PRIMARY KEY, num TEXT NOT NULL, name TEXT NOT NULL, until INTEGER) WITHOUT ROWID;
  CREATE INDEX names_num ON names (num);
  CREATE INDEX names_until ON names (until) WHERE until IS NOT NULL;
  CREATE TABLE people (num TEXT PRIMARY KEY, sort TEXT NOT NULL, name TEXT NOT NULL, location TEXT NOT NULL, chat INTEGER NOT NULL, online INTEGER) WITHOUT ROWID;
  CREATE INDEX people_sort ON people (sort, num);
  CREATE INDEX people_online ON people (sort, num) WHERE online = 1;
  CREATE TABLE words (word TEXT NOT NULL, sort TEXT NOT NULL, num TEXT NOT NULL, PRIMARY KEY (word, sort, num)) WITHOUT ROWID;
  CREATE INDEX words_num ON words (num, word)`,
};
/** The key says who has a name and reads l as i. The list of the operators has its own order, by the letters as they are. */
const ORDER: Step = {
  name: 'directory-order', sql: `
  ALTER TABLE names ADD COLUMN sort TEXT NOT NULL DEFAULT '';
  UPDATE names SET sort = lower(replace(replace(name, ' ', ''), '-', ''));
  CREATE INDEX names_sort ON names (sort, key) WHERE until IS NULL`,
};
type Row = Record<string, SqlStorageValue>;
interface NameRow extends Row { key: string; num: string; name: string; until: number | null; sort: string }
interface PersonRow extends Row { num: string; sort: string; name: string; location: string; chat: number; online: number | null }
const listed = ({ num, name, location, chat, online }: PersonRow): Listed => ({ id: num, name, location, chat: chat === 1, online: online === null ? null : online === 1 });
/** What the operators read. Nothing of the profile is in it. */
export interface Roll { readonly rows: readonly { readonly id: Num; readonly name: string }[]; readonly next: string | null; readonly members: number; readonly online: number }
type Range = readonly [string, string];
/** Every word that starts with this part stands between the two. */
const range = (part: string): Range => [part, `${part}\u{10ffff}`];
/** Where the next page starts: the order of the last line, then its number. */
const after = (next: string | null): Range => { const cut = next?.lastIndexOf('|') ?? -1; return next && cut >= 0 ? [next.slice(0, cut), next.slice(cut + 1)] : ['', '']; };

/** `rows` has one line more than the page when another page follows. */
const page = (rows: readonly PersonRow[], most: number): Page<Listed> => {
  const last = rows[most - 1];
  return { rows: rows.slice(0, most).map(listed), next: rows.length > most && last ? `${last.sort}|${last.num}` : null };
};

/** Every name is claimed here, so that two people never have the same one. The lines that others can find are those of the people who said yes. */
export class Directory extends Kept {
  static override readonly STEPS: readonly Step[] = [...Kept.STEPS, LISTS, ORDER];
  readonly #gauge = new Gauge(this.ctx, 'Directory', this.env.CEILINGS);

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.wakeFor('ceiling', nightAfter());
  }
  protected override jobs(): Readonly<Record<string, Job>> {
    return { ...super.jobs(), ceiling: { seconds: 30, run: (signal) => this.#gauge.job.run(signal) }, names: { seconds: 30, run: () => this.#free() } };
  }
  /** The people erased since the copy leave again. Nobody is shown online before their own object says it. */
  protected override opening(after: Opening): void {
    super.opening(after);
    for (const num of after.erased) eraseHere(this.ctx.storage, num, () => this.#remove(num));
    this.sql.exec('UPDATE people SET online = 0 WHERE online = 1');
  }
  /** `all` is the name of this object. A member whose account ended hears « not found », so that nothing late writes them again. */
  #asked(all: string, num?: Num): Refusal | undefined {
    const no = this.bindTo(all); if (no) return no;
    this.#gauge.call();
    return num === undefined ? undefined : erased(this.ctx.storage, num);
  }

  // ── The names ──
  /**
   * Takes a name for this member and frees the one before. `CHANGED` with `taken` when somebody has it. The same call twice changes nothing.
   * `operator`: the caller has just checked that this member is an operator, or that the name is theirs already.
   */
  claim(all: string, num: Num, given: string, operator = false): true | Refusal {
    const no = this.#asked(all, num); if (no) return no;
    const name = tidy(given), { key, greek } = claimOf(name), wrong = wrongWith(name, this.env.BOARD, operator), now = Date.now(); if (wrong) return wrong;
    const holder = (one: string): NameRow | undefined => this.sql.exec<NameRow>('SELECT * FROM names WHERE key = ?', one).toArray()[0], has = holder(key);
    const theirs = (row: NameRow | undefined): boolean => row !== undefined && row.num !== num && (row.until === null || row.until > now);
    if (theirs(has) || greek.some((one) => { const row = holder(one); return theirs(row) && isGreek(row!.name); })) return refuse('CHANGED', 'taken');
    if (has?.num === num && has.until === null && has.name === name) return true;
    this.wakeFor('names', now + RESERVED);
    this.write(() => {
      this.sql.exec('UPDATE names SET until = ? WHERE num = ? AND until IS NULL', now + RESERVED, num);
      this.sql.exec('INSERT OR REPLACE INTO names (key, num, name, until, sort) VALUES (?, ?, ?, NULL, ?)', key, num, name, plainOf(name));
      this.sql.exec('DELETE FROM names WHERE key IN (SELECT key FROM names WHERE num = ? AND until IS NOT NULL ORDER BY until DESC, key LIMIT -1 OFFSET ?)', num, OLDER);
    });
    return true;
  }
  /** A name that its member left thirty days ago is free again. */
  #free(): number | null {
    const now = Date.now();
    if (this.sql.exec('SELECT 1 FROM names WHERE until <= ? LIMIT 1', now).toArray().length) this.write(() => { this.sql.exec('DELETE FROM names WHERE until <= ?', now); });
    return this.sql.exec<{ next: number | null }>('SELECT min(until) AS next FROM names WHERE until IS NOT NULL').one().next;
  }

  // ── The lines ──
  /** Writes the line of a member who said yes, or takes it away. The words are written again only when the name changed. */
  list(all: string, num: Num, line: DirectoryLine | null): true | Refusal {
    const no = this.#asked(all, num); if (no) return no;
    const was = this.sql.exec<PersonRow>('SELECT * FROM people WHERE num = ?', num).toArray()[0];
    if (!line) { if (was) this.write(() => { this.#unlist(num); }); return true; }
    const { name, location } = line, sort = folded(name), chat = line.chat ? 1 : 0, online = line.online === null ? null : line.online ? 1 : 0;
    if (was && was.name === name && was.location === location && was.chat === chat && was.online === online) return true;
    this.write(() => {
      this.sql.exec('INSERT OR REPLACE INTO people (num, sort, name, location, chat, online) VALUES (?, ?, ?, ?, ?, ?)', num, sort, name, location, chat, online);
      if (was?.name === name) return;
      this.sql.exec('DELETE FROM words WHERE num = ?', num);
      for (const word of wordsOf(name)) this.sql.exec('INSERT INTO words (word, sort, num) VALUES (?, ?, ?)', word, sort, num);
    });
    return true;
  }
  /** Says it only for a member who has a line and who chose to show it. */
  online(all: string, num: Num, yes: boolean): true | Refusal {
    const no = this.#asked(all, num); if (no) return no;
    const now = yes ? 1 : 0;
    if (this.sql.exec('SELECT 1 FROM people WHERE num = ? AND online = ?', num, 1 - now).toArray().length) this.write(() => { this.sql.exec('UPDATE people SET online = ? WHERE num = ?', now, num); });
    return true;
  }

  // ── Finding ──
  /**
   * Each part starts a word of the name, in any order. With one part, the names that begin with it come first. With several, the search begins with the part
   * that the fewest names have, and reads no other line. With none, it is the whole list by name. `among`: these numbers alone, such as the members of a BBS.
   */
  find(all: string, q: string, next: string | null, most = 50, among: readonly Num[] | null = null): Page<Listed> | Refusal {
    const no = this.#asked(all); if (no) return no;
    const parts = partsOf(q), from = after(next), list = among ? [JSON.stringify(among)] : [], only = among ? ' AND num IN (SELECT value FROM json_each(?))' : '';
    if (!parts.length) return q.trim() ? { rows: [], next: null } : page(this.#people(`(sort, num) > (?, ?)${only}`, [...from, ...list], most + 1), most);
    // One part alone is the first one, so there is nothing to count.
    const [first, ...others] = parts.length === 1 ? parts.map(range) : parts.map((part) => ({ part, many: this.#many(part) })).sort((a, b) => a.many - b.many).map(({ part }) => range(part));
    if (others.length) return page(this.#matches(first!, from, others, most + 1, list), most);
    const [least, end] = first!, begins = (sort: string): boolean => sort >= least && sort < end, late = next !== null && !begins(from[0]);
    // One lower bound alone: with two of them, SQLite reads again every line of the pages before.
    const rows = late ? [] : this.#people(`(sort, num) > (?, ?) AND sort < ?${only}`, [...(next === null ? [least, ''] : from), end, ...list], most + 1);
    if (rows.length <= most) rows.push(...this.#matches(first!, late ? from : ['', ''], [], most + 1 - rows.length, list, first!));
    return page(rows, most);
  }
  #people(where: string, given: readonly string[], most: number): PersonRow[] { return this.sql.exec<PersonRow>(`SELECT * FROM people WHERE ${where} ORDER BY sort, num LIMIT ?`, ...given,
    most).toArray(); }
  /** The names that have a word in the range `first` and one in each of the others. `but`: those that begin in this range were given already. */
  #matches(first: Range, from: Range, others: readonly Range[], most: number, list: readonly string[], but?: Range): PersonRow[] {
    const tests = others.map(() => ' AND EXISTS (SELECT 1 FROM words o WHERE o.num = w.num AND o.word >= ? AND o.word < ?)').join('') + (but ? ' AND NOT (w.sort >= ? AND w.sort < ?)' : '')
      + (list.length ? ' AND w.num IN (SELECT value FROM json_each(?))' : '');
    return this.sql.exec<PersonRow>(
      `SELECT p.* FROM (SELECT DISTINCT w.sort, w.num FROM words w WHERE w.word >= ? AND w.word < ? AND (w.sort, w.num) > (?, ?)${tests} ORDER BY w.sort, w.num LIMIT ?) f
       JOIN people p ON p.num = f.num ORDER BY f.sort, f.num`, ...first, ...from, ...others.flat(), ...(but ?? []), ...list, most).toArray();
  }
  /** How many words start with this part, counted to a thousand: past it, the parts are as common as each other. */
  #many(part: string): number { return this.sql.exec<{ n: number }>('SELECT count(*) AS n FROM (SELECT 1 FROM words WHERE word >= ? AND word < ? LIMIT 1000)', ...range(part)).one().n; }
  /** The members who are here now and chose to show it. */
  onlineNow(all: string, next: string | null): Page<Listed> | Refusal {
    return this.#asked(all) ?? page(this.#people('online = 1 AND (sort, num) > (?, ?)', after(next), 51), 50);
  }
  /** For the operators' door alone: every member by the beginning of a name, listed or not. `members` counts the names that are taken, and `online` those who show that they are here. */
  roll(all: string, q: string, next: string | null, most = 25): Roll | Refusal {
    const no = this.#asked(all); if (no) return no;
    const [least, end] = range(plainOf(q)), rows = this.sql.exec<NameRow>(
      'SELECT * FROM names WHERE (sort, key) > (?, ?) AND sort < ? AND until IS NULL ORDER BY sort, key LIMIT ?', ...(next === null ? [least, ''] : after(next)), end, most + 1).toArray(),
      last = rows[most - 1];
    return { rows: rows.slice(0, most).map(({ num, name }) => ({ id: num, name })), next: rows.length > most && last ? `${last.sort}|${last.key}` : null, ...this.#counts() };
  }
  /** Both figures read every name. One answer serves for a second for each thousand members, so a small board always counts. */
  #counted = { until: 0, members: 0, online: 0 };
  #counts(): { readonly members: number; readonly online: number } {
    if (Date.now() >= this.#counted.until) {
      const { members, online } = this.sql.exec<{ members: number; online: number }>(
        'SELECT (SELECT count(*) FROM names WHERE until IS NULL) AS members, (SELECT count(*) FROM people WHERE online = 1) AS online').one();
      this.#counted = { until: Date.now() + Math.floor(members / 1000) * 1000, members, online };
    }
    const { members, online } = this.#counted;
    return { members, online };
  }

  // ── The end of an account ──
  #unlist(num: Num): number { return this.sql.exec('DELETE FROM people WHERE num = ? RETURNING 1', num).toArray().length + this.sql.exec('DELETE FROM words WHERE num = ? RETURNING 1',
    num).toArray().length; }
  #remove(num: Num): number { return this.#unlist(num) + this.sql.exec('DELETE FROM names WHERE num = ? RETURNING 1', num).toArray().length; }
  /** The line, the words and every name of this member, in one write. The names are free at once, and nothing late brings them back. */
  forget(all: string, num: Num): { gone: number; more: boolean } | Refusal {
    const no = this.#asked(all); if (no) return no;
    this.changed();
    return eraseHere(this.ctx.storage, num, () => this.#remove(num));
  }
}
