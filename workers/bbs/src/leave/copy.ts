// follows: queue, need, record
// The copy of an account: one ZIP, written a piece at a time by a job of the member's object, kept seven days. A stop loses the piece in hand and nothing else.
import { failed, log } from '#hub-core/log';
import { emptyFolder } from '#hub-core/object/erase';
import type { Step } from '#hub-core/steps';
import { allShut, isShut } from '../files/shut';
import type { Part, Stored } from '../inside';
import type { At } from '../shapes/base';
import type { Export } from '../shapes/leave';
import { bottom, closes, opens, rowHtml, rowJson, top, type Linked, type Reader } from './html';
import { crcOf, endOf, headOf, headSize, joined, pathFor, type Entry } from './zip';

/** `copy_files`: each file once, in the order of the ZIP. `copy_pieces`: what the download joins, in the order of `spot`. */
export const COPY: Step = {
  name: 'account-copy',
  sql: `CREATE TABLE copy_files (n INTEGER PRIMARY KEY, id TEXT NOT NULL, key TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      type TEXT NOT NULL, print TEXT NOT NULL, size INTEGER NOT NULL, crc INTEGER, gone INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE copy_pieces (spot INTEGER PRIMARY KEY, key TEXT NOT NULL, size INTEGER NOT NULL)`,
};
const HOUR = 3_600_000, DAY = 24 * HOUR, KEPT = 7 * DAY, AGAIN = HOUR / 6, SLICE = 20_000, TEXT = 1_000_000, BYTES = 8 * 1024 * 1024, LIST = 1000;
/** Where each part of the ZIP begins, so that a head can be written after what follows it. */
const SPOT = { html: 1_000_000_000, json: 2_000_000_000, files: 3_000_000_000, end: 9_000_000_000 } as const;
const PATH = { html: 'index.html', json: 'data.json' } as const;

interface Sheet { readonly size: number; readonly crc: number; readonly pieces: number }
/**
 * `next` is where the part in hand goes on, then the number of the last file. `opened`: its title is written. `any`: it has a row for a program. `some`: it has one for a person.
 * `moved`: its last step forward. `again`: when it is made again, because somebody whom it names has left. `ends`: the end of the copy that this one takes the place of.
 * A copy that an older release began has none of the three.
 */
interface State {
  readonly id: string; readonly state: 'making' | 'ready' | 'failed'; readonly at: At; readonly until: At | null; readonly size: number | null; readonly told: boolean;
  readonly step: 'clean' | 'rows' | 'files' | 'tail' | 'end'; readonly parts: readonly string[]; readonly part: number; readonly next: string | null;
  readonly opened: boolean; readonly any: boolean; readonly some: boolean; readonly html: Sheet; readonly json: Sheet;
  readonly moved?: At; readonly again?: At | null; readonly ends?: At;
}
interface FileRow extends Record<string, SqlStorageValue> { n: number; id: string; key: string; name: string; type: string; print: string; size: number; crc: number | null; gone: number }
export interface Pieces { readonly size: number; readonly at: At; readonly pieces: readonly { readonly key: string; readonly size: number }[] }

/** What the member's object gives to this work. */
export interface Host {
  readonly storage: DurableObjectStorage; readonly files: R2Bucket; readonly board: string;
  /** `exports/<member>/` */
  readonly folder: string;
  parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>>;
  reader(): Reader;
  write<T>(work: () => T): T;
  wake(): void;
  /** The account is ending: nothing more is written. */
  leaving(): boolean;
  /** The open pages hear that the state changed. */
  changed(): void;
  letter(until: At, id: string): Promise<'sent' | 'later'>;
}
/** Another copy was asked for, or the account is ending. */
class Stopped extends Error {}
const EMPTY: Sheet = { size: 0, crc: 0, pieces: 0 };
/** AccountCopy saves its place between steps so a later job can resume the ZIP without starting the export over. */
export class AccountCopy {
  readonly #host: Host;
  constructor(host: Host) { this.#host = host; }

  get #state(): State | null { return this.#host.storage.kv.get<State>('copy') ?? null; }
  /** A request to rebuild the copy can arrive while this step waits. Preserve the latest `again` value only if it belongs to the same export. */
  #save(state: State): State {
    const was = this.#state, next = { ...state, moved: Date.now(), again: was?.id === state.id ? was.again ?? null : null };
    this.#host.storage.kv.put('copy', next);
    return next;
  }

  view(): Export {
    const s = this.#state, none = { state: 'none', at: null, size: null, until: null, path: null } as const;
    if (!s || (s.until !== null && s.until <= Date.now())) return none;
    return { state: s.state, at: s.at, size: s.size, until: s.state === 'ready' ? s.until : null, path: s.state === 'ready' ? `/files/export/${s.id}` : null };
  }
  /** Asks for a copy. Twice in a short time is one copy. */
  start(): Export {
    const s = this.#state, now = Date.now();
    if (s?.state === 'making' || (s?.state === 'ready' && now - s.at < AGAIN)) return this.view();
    this.#begin({ told: false });
    return this.view();
  }
  #begin(from: Pick<State, 'told' | 'ends'>): void {
    this.#host.write(() => {
      this.#host.wake();
      this.#save({ id: crypto.randomUUID(), state: 'making', at: Date.now(), until: null, size: null, step: 'clean', parts: Object.keys(this.#host.parts()), part: 0,
        next: null, opened: false, any: false, some: false, html: EMPTY, json: EMPTY, ...from });
    });
    this.#host.changed();
  }
  /** Somebody whom this copy may name has left. It is made again in an hour, once for everybody who leaves until then, and it keeps its last day. The caller's change holds this one. */
  again(): void {
    const s = this.#state;
    if (!s || s.again || s.state === 'failed' || s.step === 'clean') return;
    this.#host.storage.kv.put('copy', { ...s, again: Date.now() + HOUR } satisfies State);
    this.#host.wake();
  }
  /** What a download joins, while the copy is kept. A copy that holds a file which was sealed since then ends, and the member asks for another one. */
  async pieces(id: string): Promise<Pieces | null> {
    const shut = await allShut(this.#host.files), s = this.#state;
    if (s?.state !== 'ready' || s.id !== id || s.until! <= Date.now()) return null;
    if (shut.size && this.#holds(shut)) {
      this.#host.write(() => this.drop());
      this.#host.changed();
      return null;
    }
    return { size: s.size!, at: s.at, pieces: this.#host.storage.sql.exec<{ key: string; size: number }>('SELECT key, size FROM copy_pieces ORDER BY spot').toArray() };
  }
  #holds(shut: ReadonlySet<string>): boolean {
    for (const { print } of this.#host.storage.sql.exec<{ print: string }>('SELECT print FROM copy_files WHERE gone = 0')) if (shut.has(print)) return true;
    return false;
  }
  /** Words or a file were sealed for the law. A ready copy ends, and one in the making begins again without them. The caller's change holds this one. */
  sealed(): void {
    const s = this.#state;
    if (s?.state === 'ready') this.drop();
    else if (s?.state === 'making') return this.#begin({ told: s.told, ...(s.ends !== undefined && { ends: s.ends }) });
    else return;
    this.#host.changed();
  }
  /** After an older state of this object came back: its pieces may be gone, so the copy ends. */
  drop(): void {
    const s = this.#state;
    if (!s) return;
    this.#save({ ...s, state: 'failed', until: Date.now() });
    this.#host.wake();
  }

  async run(signal: AbortSignal): Promise<number | null> {
    const s = this.#state;
    if (!s) return null;
    if (s.state !== 'making') return this.#kept(s, signal);
    try { return await this.#make(s, signal); } catch (e) {
      if (e instanceof Stopped) return this.#state ? Date.now() : null;
      // A large account takes hours. The hour is counted from the last step forward.
      if (Date.now() - (this.#state?.moved ?? s.at) < HOUR) throw e;
      failed('JOB_FAILED', e, { job: 'account-copy', kind: s.step });
      if (this.#state?.id === s.id) { this.#host.write(() => this.#save({ ...this.#state!, state: 'failed', until: Date.now() + DAY })); this.#host.changed(); }
      return Date.now();
    }
  }
  /** The letter, a second making when somebody has left, then the end of the seven days. */
  async #kept(s: State, signal: AbortSignal): Promise<number | null> {
    if (s.until! <= Date.now()) { await this.#empty(s, signal); this.#host.write(() => this.#forget()); this.#host.changed(); return null; }
    if (s.state === 'failed') { await this.#empty(s, signal); this.#host.write(() => this.#clear()); return s.until; }
    if (s.again && s.again <= Date.now()) { this.#begin({ told: s.told, ends: s.until! }); return Date.now(); }
    const next = Math.min(s.until!, s.again ?? s.until!);
    if (s.told) return next;
    const how = await this.#host.letter(s.until!, s.id);
    this.#mine(s, signal);
    if (how === 'later') return Math.min(next, Date.now() + AGAIN);
    this.#host.write(() => this.#save({ ...this.#state!, told: true }));
    return Math.min(s.until!, this.#state!.again ?? s.until!);
  }
  #forget(): void { this.#host.storage.kv.delete('copy'); this.#clear(); }
  #clear(): void {
    for (const table of ['copy_files', 'copy_pieces']) this.#host.storage.sql.exec(`DELETE FROM ${table}`);
  }
  async #empty(s: State, signal: AbortSignal): Promise<void> { while ((await emptyFolder(this.#host.files, this.#host.folder)).more) this.#mine(s, signal); this.#mine(s, signal); }
  /** Asked after each wait. */
  #mine(s: State, signal: AbortSignal): void { signal.throwIfAborted(); if (this.#host.leaving() || this.#state?.id !== s.id) throw new Stopped(); }

  async #make(from: State, signal: AbortSignal): Promise<number | null> {
    const late = Date.now() + SLICE;
    for (let s = from; ;) {
      if (s.step === 'clean') {
        await this.#empty(s, signal);
        const was = s;
        s = this.#host.write(() => { this.#clear(); return this.#save({ ...was, step: 'rows' }); });
      } else if (s.step === 'rows') s = await this.#rows(s, signal, late);
      else if (s.step === 'files') s = await this.#files(s, signal);
      else if (s.step === 'tail') s = await this.#tail(s, signal);
      else { await this.#end(s, signal); return Date.now(); }
      if (Date.now() > late) return Date.now();
    }
  }

  async #put(s: State, spot: number, bytes: Uint8Array, signal: AbortSignal): Promise<() => void> {
    const key = `${this.#host.folder}${s.id}/${spot}`;
    await this.#host.files.put(key, bytes);
    this.#mine(s, signal);
    return () => { this.#host.storage.sql.exec('INSERT OR REPLACE INTO copy_pieces (spot, key, size) VALUES (?, ?, ?)', spot, key, bytes.length); };
  }
  /** Writes what was gathered for the page and for the program. The pieces count once the state is kept: a stop before it writes the same ones again. */
  async #pieces(s: State, html: string, json: string, notes: (() => void)[], signal: AbortSignal): Promise<State> {
    const text = new TextEncoder(), next = { html: s.html, json: s.json };
    for (const [kind, words] of [['html', html], ['json', json]] as const) {
      if (!words) continue;
      const bytes = text.encode(words), sheet = next[kind];
      notes.push(await this.#put(s, SPOT[kind] + 1 + sheet.pieces, bytes, signal));
      next[kind] = { size: sheet.size + bytes.length, crc: crcOf(bytes, sheet.crc), pieces: sheet.pieces + 1 };
    }
    return { ...s, ...next };
  }
  async #flush(s: State, html: string, json: string, signal: AbortSignal, notes: (() => void)[] = []): Promise<State> {
    const next = await this.#pieces(s, html, json, notes, signal);
    return this.#host.write(() => { for (const note of notes) note(); return this.#save(next); });
  }

  /** Each file has its number, so its place in the ZIP, before its bytes are read. */
  #linked(files: readonly Stored[]): Linked[] {
    const { sql } = this.#host.storage;
    return files.map(({ id, key, name, type, print, size }) => {
      sql.exec('INSERT OR IGNORE INTO copy_files (id, key, name, type, print, size) VALUES (?, ?, ?, ?, ?, ?)', id, key, name, type, print, size);
      const { n, name: kept } = sql.exec<{ n: number; name: string }>('SELECT n, name FROM copy_files WHERE key = ?', key).one();
      return { id, name, path: pathFor(n, kept) };
    });
  }
  async #rows(from: State, signal: AbortSignal, late: number): Promise<State> {
    const give = this.#host.parts(), reader = this.#host.reader();
    let s = from, html = '', json = '';
    if (!s.html.pieces) { html = top(s.parts, this.#host.board, s.at, reader); json = `{"format":1,"made":${JSON.stringify(new Date(s.at).toISOString())}`; }
    while (s.part < s.parts.length) {
      const name = s.parts[s.part]!, page = Object.hasOwn(give, name) ? await give[name]!(s.next) : { rows: [], files: [], next: null }, notes: (() => void)[] = [];
      this.#mine(s, signal);
      if (page.next !== null && page.next === s.next) throw new Error(`« ${name} » gives the same page again`);
      if (!s.opened) { html += opens(name, reader); json += `,\n${JSON.stringify(name)}:[`; }
      s = { ...s, opened: true, next: page.next };
      for (const row of page.rows) {
        const files = this.#linked(row.files ?? []), shown = rowHtml(row, files, reader);
        html += shown;
        json += `${s.any ? ',\n' : ''}${rowJson(row, files)}`;
        s = { ...s, any: true, some: s.some || shown !== '' };
        // Long rows leave as they come. Two pages of the same text are never in memory whole.
        if (html.length + json.length >= TEXT) { s = await this.#pieces(s, html, json, notes, signal); html = json = ''; }
      }
      this.#linked(page.files);
      if (page.next === null) { html += closes(s.some, reader); json += ']'; s = { ...s, part: s.part + 1, opened: false, any: false, some: false }; }
      if (!notes.length && html.length + json.length < TEXT && Date.now() <= late) continue;
      s = await this.#flush(s, html, json, signal, notes);
      html = json = '';
      if (Date.now() > late) return s;
    }
    return this.#flush({ ...s, step: 'files' }, html, json, signal);
  }

  /** The next files, as many as one piece takes. The small ones travel together. */
  async #files(s: State, signal: AbortSignal): Promise<State> {
    const { sql } = this.#host.storage, rows = sql.exec<FileRow>('SELECT * FROM copy_files WHERE n > ? AND crc IS NULL AND gone = 0 ORDER BY n LIMIT 200', Number(s.next ?? 0)).toArray(),
      out: Uint8Array[] = [];
    if (!rows.length) return this.#host.write(() => this.#save({ ...s, step: 'tail', next: null }));
    const seen: { n: number; size: number; crc: number | null }[] = [];
    let size = 0;
    for (const { n, key, name, print, size: said } of rows) {
      if (size && size + said > BYTES) break;
      const file = await isShut(this.#host.files, print) ? null : await this.#host.files.get(key), bytes = file && new Uint8Array(await file.arrayBuffer());
      this.#mine(s, signal);
      if (!bytes) { seen.push({ n, size: 0, crc: null }); continue; }
      const crc = crcOf(bytes);
      out.push(headOf({ path: pathFor(n, name), size: bytes.length, crc }, s.at), bytes);
      size += bytes.length;
      seen.push({ n, size: bytes.length, crc });
    }
    const note = out.length ? await this.#put(s, SPOT.files + seen[0]!.n, joined(out), signal) : null;
    return this.#host.write(() => {
      note?.();
      for (const { n, size: real, crc } of seen) sql.exec('UPDATE copy_files SET crc = ?, size = ?, gone = ? WHERE n = ?', crc, real, crc === null ? 1 : 0, n);
      return this.#save({ ...s, next: String(seen.at(-1)!.n) });
    });
  }
  /** The files of the copy from this number on. */
  #from(n: number): FileRow[] { return this.#host.storage.sql.exec<FileRow>('SELECT * FROM copy_files WHERE n > ? ORDER BY n LIMIT ?', n, LIST).toArray(); }
  /** The list of the files, a page at a time, then the bottom of the page with the names of those that were gone. */
  async #tail(s: State, signal: AbortSignal): Promise<State> {
    const rows = this.#from(Number(s.next ?? 0)), there = rows.filter((r) => !r.gone), last = rows.at(-1);
    const list = there.map(({ n, name, type, size }) => JSON.stringify({ name, type, size, path: pathFor(n, name) })).join(',\n');
    const json = `${s.opened ? '' : ',\n"attached":['}${s.any && list ? ',\n' : ''}${list}`;
    if (last && rows.length === LIST) return this.#flush({ ...s, opened: true, any: s.any || list !== '', next: String(last.n) }, '', json, signal);
    const gone = this.#host.storage.sql.exec<{ name: string }>('SELECT name FROM copy_files WHERE gone = 1 ORDER BY n').toArray().map((r) => r.name);
    return this.#flush({ ...s, step: 'end', opened: false, any: false, next: null }, bottom(gone, this.#host.reader()), `${json}]}\n`, signal);
  }
  /** The two heads, whose sums are known now, and the list of the ZIP. */
  async #end(s: State, signal: AbortSignal): Promise<void> {
    const sheets = (['html', 'json'] as const).map((kind) => ({ kind, entry: { path: PATH[kind], size: s[kind].size, crc: s[kind].crc } })), notes: (() => void)[] = [];
    let count = 0, size = 0, pieces = 0;
    const seen = (one: Entry): Entry => { count++; size += headSize(one) + one.size; return one; }, page = (n: number): FileRow[] => this.#from(n);
    function* all(): Generator<Entry> {
      for (const { entry } of sheets) yield seen(entry);
      for (let rows = page(0); rows.length; rows = page(rows.at(-1)!.n)) for (const r of rows) if (!r.gone) yield seen({ path: pathFor(r.n, r.name), size: r.size, crc: r.crc! });
    }
    for (const { kind, entry } of sheets) notes.push(await this.#put(s, SPOT[kind], headOf(entry, s.at), signal));
    for (const piece of endOf(all(), s.at)) { size += piece.length; notes.push(await this.#put(s, SPOT.end + pieces++, piece, signal)); }
    this.#host.write(() => {
      for (const note of notes) note();
      const { sum } = this.#host.storage.sql.exec<{ sum: number }>('SELECT SUM(size) AS sum FROM copy_pieces').one();
      if (sum !== size) throw new Error(`the pieces have ${sum} bytes, and the list says ${size}`);
      this.#save({ ...s, state: 'ready', size, until: s.ends ?? Date.now() + KEPT });
    });
    this.#host.changed();
    log('job', { job: 'account-copy', count, size });
  }
}
