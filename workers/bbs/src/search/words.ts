// follows: owner, view, ceiling
// The words of the posts, and where they are. Not the text: a result is read again in its conference, which checks the right.
import { isRefusal, type Refusal } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import { Gauge, nightAfter } from '#hub-core/object/ceiling';
import type { Opening } from '#hub-core/object/copy';
import { eraseHere, erased } from '#hub-core/object/erase';
import { waitAfter } from '#hub-core/object/wait';
import type { Step } from '#hub-core/steps';
import { conferenceAt } from '../ask';
import type { Words } from '../inside';
import { Kept } from '../kept';
import type { Num } from '../shapes/base';
import { unaddressed } from '../veil';
import { indexed, matchOf, wordsOf } from './fold';
import { limitTo } from './reach';

/**
 * `places`: one row for each post that can be found. `id` is its time in thousandths of a millisecond, so the newest first is the order of the table itself.
 * `words`: its words under the same number. Nothing gives the text back from there. `place` holds the conference as one word, so a search opens only the conferences it names.
 * `sources`: one row for each conference. `after` is the last number brought in while its posts are asked again, and null when they are all here. `sweep` is 1 when what is here must leave.
 */
const MINE: Step = {
  name: 'post-words',
  sql: `CREATE TABLE places (id INTEGER PRIMARY KEY, conference TEXT NOT NULL, n INTEGER NOT NULL, who TEXT);
    CREATE UNIQUE INDEX places_post ON places (conference, n);
    CREATE INDEX places_who ON places (who) WHERE who IS NOT NULL;
    CREATE VIRTUAL TABLE words USING fts5(place, subject, body, files, content='', contentless_delete=1, tokenize='unicode61', prefix='2 3');
    CREATE TABLE sources (conference TEXT PRIMARY KEY, after INTEGER, sweep INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, next INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID`,
};
/** The first release kept the words of an email address. Every post is asked again once, and its words are written without them. */
const AGAIN: Step = { name: 'post-words again', sql: 'UPDATE sources SET after = 0, tries = 0, next = 0 WHERE sweep = 0' };
/** What a conference gives when it is asked again: its live posts after a number, one page. */
interface Page { readonly rows: readonly Words[]; readonly more: boolean }
interface Teller { wordsFor(id: string, after: number): Promise<Page | Refusal> }
type Source = { conference: string; after: number | null; sweep: number; tries: number; next: number };
export interface Spot { readonly id: number; readonly conference: string; readonly n: number }
/** What is looked at: a visitor never looks in the files, and « Files » looks nowhere else. */
export type Look = 'posts' | 'files' | 'both';
const COLUMNS: Readonly<Record<Look, string>> = { posts: '{subject body}', files: '{files}', both: '{subject body files}' };
/** Above this many conferences, the words are asked alone: naming each conference would cost more than reading what is found. That reading stops after `READ` posts. */
const MANY = 100, READ = 1000;
const SWEPT = 1000, FORGOTTEN = 500, TICKS = 1000, SIX_DAYS = 6 * 86_400_000, MERGED = 500, MERGING_MS = 5_000;
const wordOf = (conference: string): string => conference.replace(/[^a-z0-9]/g, '');
/** The index links each full-text match to a conference and post number through the same row ID in both tables. */
export class Index extends Kept {
  static override readonly STEPS: readonly Step[] = [...Kept.STEPS, MINE, AGAIN];
  /** A copy holds the list of the conferences, and the words are asked again from them. */
  static override readonly LEFT_OUT: readonly string[] = ['words', 'places'];
  readonly #gauge = new Gauge(this.ctx, 'Index', this.env.CEILINGS);
  /** Counts what was taken away while a page of posts is on its way: that page may hold a post that has just left. */
  #taken = 0;

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.wakeFor('ceiling', nightAfter());
    if (this.sql.exec('SELECT 1 FROM sources WHERE sweep = 1 OR after IS NOT NULL LIMIT 1').toArray().length) this.wakeFor('build');
  }
  protected override jobs(): Readonly<Record<string, Job>> { return { ...super.jobs(), ceiling: this.#gauge.job, build: { seconds: 60, run: () => this.#build() },
    clean: { seconds: 60, run: () => this.#clean() } }; }
  protected override opening(after: Opening): void {
    super.opening(after);
    for (const who of after.erased) eraseHere(this.ctx.storage, who, () => 0);
    this.sql.exec('UPDATE sources SET after = 0, sweep = 1, tries = 0, next = 0');
    this.wakeFor('build');
  }

  /** One post that everybody who reads there may open. The same one again takes the place of the first. */
  learn(all: string, words: Words): true | Refusal {
    const no = this.bindTo(all); if (no) return no;
    this.#gauge.call();
    this.write(() => {
      const { conference, n } = words, source = this.#source(conference);
      // A conference that nobody knows here and that has older posts, or one that had ended: all its posts are asked again.
      if (!source) this.sql.exec('INSERT INTO sources (conference, after) VALUES (?, ?)', conference, n > 1 ? 0 : null);
      else if (source.sweep && source.after === null) this.sql.exec('UPDATE sources SET after = 0 WHERE conference = ?', conference);
      if (source ? source.sweep : n > 1) this.wakeFor('build');
      this.#put(words);
    });
    return true;
  }
  /** One post, or a whole conference when `n` is null. */
  unlearn(all: string, conference: string, n: number | null): true | Refusal {
    const no = this.bindTo(all); if (no) return no;
    this.#gauge.call();
    this.#taken++;
    this.write(() => {
      if (n !== null) return this.#take(this.sql.exec<{ id: number }>('SELECT id FROM places WHERE conference = ? AND n = ?', conference, n).toArray());
      this.sql.exec('UPDATE sources SET after = NULL, sweep = 1, tries = 0, next = 0 WHERE conference = ?', conference);
      this.wakeFor('build');
    });
    return true;
  }
  /** Only in the conferences named, which the caller has just checked. The newest first, and after `before` when it is given. */
  find(all: string, q: string, conferences: readonly string[], most: number, look: Look = 'both', before: number | null = null): readonly Spot[] | Refusal {
    const no = this.bindTo(all); if (no) return no;
    this.#gauge.call();
    const words = wordsOf(q), named = new Set(conferences.filter(wordOf)), page = limitTo(most);
    if (!words.length || !named.size) return [];
    const asked = `${COLUMNS[look]} : (${matchOf(words)})`, spots = (match: string, limit: number) => this.sql.exec<{ id: number; conference: string; n: number }>(
      `SELECT p.id, p.conference, p.n FROM words CROSS JOIN places AS p ON p.id = words.rowid WHERE words MATCH ? AND words.rowid < ? ORDER BY words.rowid DESC LIMIT ?`,
      match, before ?? Number.MAX_SAFE_INTEGER, limit);
    if (named.size > MANY) {
      const found: Spot[] = []; let read = 0;
      for (const spot of spots(asked, READ)) {
        read++;
        if (named.has(spot.conference) && found.push(spot) === page) return found;
      }
      if (read < READ) return found;
    }
    return spots(`place : (${[...named].map((c) => `"${wordOf(c)}"`).join(' OR ')}) AND ${asked}`, page).toArray();
  }
  /** The account of this member ended. One page at a time, and a post of theirs that arrives later is not taken in. */
  forget(all: string, num: Num): { gone: number; more: boolean } | Refusal {
    const no = this.bindTo(all); if (no) return no;
    this.#taken++;
    this.wakeFor('clean', nightAfter());
    return this.write(() => {
      eraseHere(this.ctx.storage, num, () => 0);
      const rows = this.sql.exec<{ id: number }>('SELECT id FROM places WHERE who = ? LIMIT ?', num, FORGOTTEN + 1).toArray(), page = rows.slice(0, FORGOTTEN);
      this.#take(page);
      return { gone: page.length, more: rows.length > FORGOTTEN };
    });
  }

  #source(conference: string): Source | undefined { return this.sql.exec<Source>('SELECT * FROM sources WHERE conference = ?', conference).toArray()[0]; }
  /** An address that a visitor reads as « [email address] » is in no word here: the time of an answer would give it away, letter by letter. */
  #put({ conference, n, from, subject, body, files, at }: Words): void {
    if (from && erased(this.ctx.storage, from)) return;
    this.#take(this.sql.exec<{ id: number }>('SELECT id FROM places WHERE conference = ? AND n = ?', conference, n).toArray());
    const low = Math.trunc(at) * TICKS, id = (this.sql.exec<{ id: number | null }>('SELECT MAX(id) AS id FROM places WHERE id >= ? AND id < ?', low, low + TICKS).one().id ?? low - 1) + 1;
    this.sql.exec('INSERT INTO places (id, conference, n, who) VALUES (?, ?, ?, ?)', id, conference, n, from);
    this.sql.exec('INSERT INTO words (rowid, place, subject, body, files) VALUES (?, ?, ?, ?, ?)', id, wordOf(conference), ...[subject, body, files ?? ''].map((text) => indexed(unaddressed(text))));
  }
  #take(rows: readonly { readonly id: number }[]): void {
    if (rows.length) this.wakeFor('clean', nightAfter() + SIX_DAYS);
    for (const { id } of rows) { this.sql.exec('DELETE FROM words WHERE rowid = ?', id); this.sql.exec('DELETE FROM places WHERE id = ?', id); }
  }

  /** A word that was removed stays in the pages of the index until they are joined into new ones. Within a week, and in the coming night after an erase. */
  #clean(): number | null {
    const began = Date.now(), changes = (): number => this.sql.exec<{ n: number }>('SELECT total_changes() AS n').one().n;
    let pages = this.ctx.storage.kv.get('joining') ? MERGED : -MERGED;
    for (; Date.now() - began < MERGING_MS; pages = MERGED) {
      const before = changes();
      this.sql.exec(`INSERT INTO words (words, rank) VALUES ('merge', ?)`, pages);
      if (changes() - before < 2) { this.ctx.storage.kv.delete('joining'); return null; }
    }
    this.ctx.storage.kv.put('joining', true);
    return Date.now();
  }
  /** One page for each ring: what must leave first, then the posts that are asked again. A conference that is silent waits, and the others pass before it. */
  async #build(): Promise<number | null> {
    const [source] = this.sql.exec<Source>('SELECT * FROM sources WHERE (sweep = 1 OR after IS NOT NULL) AND next <= ? ORDER BY sweep DESC, next LIMIT 1', Date.now()).toArray();
    if (source?.sweep) this.write(() => this.#sweep(source));
    else if (source) await this.#pull(source);
    const { next } = this.sql.exec<{ next: number | null }>('SELECT MIN(next) AS next FROM sources WHERE sweep = 1 OR after IS NOT NULL').one();
    return next === null ? null : Math.max(next, Date.now());
  }
  #sweep({ conference, after }: Source): void {
    const rows = this.sql.exec<{ id: number }>('SELECT id FROM places WHERE conference = ? LIMIT ?', conference, SWEPT).toArray();
    this.#take(rows);
    if (rows.length === SWEPT) return;
    this.sql.exec(after === null ? 'DELETE FROM sources WHERE conference = ?' : 'UPDATE sources SET sweep = 0 WHERE conference = ?', conference);
  }
  async #pull({ conference, after, tries }: Source): Promise<void> {
    const taken = this.#taken, wait = (): void => { this.sql.exec('UPDATE sources SET tries = ?, next = ? WHERE conference = ?', tries + 1, Date.now() + waitAfter(tries + 1), conference); };
    let page: Page | Refusal;
    try { page = await (conferenceAt(this.env, conference) as unknown as Teller).wordsFor(conference, after ?? 0); } catch (e) { failed('NEIGHBOUR_SILENT', e, { kind: 'conference', tries });
      return wait(); }
    const now = this.#source(conference);
    // Something left during the question: the same page is asked again.
    if (!now || now.sweep || now.after !== after || taken !== this.#taken) return;
    if (isRefusal(page)) {
      if (page.refused === 'NOT_FOUND') this.write(() => { this.sql.exec('UPDATE sources SET after = NULL, sweep = 1, next = 0 WHERE conference = ?', conference); }); else wait();
      return;
    }
    const { rows, more } = page, last = rows.at(-1)?.n;
    this.write(() => {
      for (const words of rows) this.#put(words);
      this.sql.exec('UPDATE sources SET after = ?, tries = 0, next = 0 WHERE conference = ?', more && last !== undefined ? last : null, conference);
    });
  }
}
