// follows: owner, intake
import { isRefusal, refuse, Refused, type Refusal } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import type { Emptied, Place } from '#hub-core/object/erase';
import type { Step } from '#hub-core/steps';
import { CONFERENCE, conferenceAt, from, personAt } from '../ask';
import { PersonDates } from '../dates/person';
import type { Lent, Part, Stored } from '../inside';
import { FILE_TYPES, type FileType, type Num } from '../shapes/base';
import type { Space, StartFile, Upload } from '../shapes/files';
import type { Glance } from '../sign/person';
import { heldBy, hold, landed, late, letGo, newKey, nextLate } from './holds';
import { couldBe, PICTURES } from './kinds';
import { isGone, PART, type Going } from './parts';
import { refOf } from './serve';

const HOUR = 3_600_000, DAY = 24 * HOUR, WEEK = 7 * DAY, PAGE = 50;
/** An upload that hears nothing for so long gives its room to another file. One that never had a part ends after an hour. */
const IDLE = 600_000;
const MINE: Step[] = [{
  name: 'uploads',
  // `leaving`: nobody sees it any more, and its bytes are on their way out. `look`: when the clock asks whether somebody still uses it. `dropped`: the member took it away.
  sql: `CREATE TABLE uploads (id TEXT PRIMARY KEY, key TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, part INTEGER NOT NULL, state TEXT NOT NULL, upload TEXT, type TEXT, print TEXT,
      why TEXT, dropped INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, look INTEGER NOT NULL) WITHOUT ROWID;
    CREATE INDEX uploads_look ON uploads (look);
    CREATE TABLE upload_parts (id TEXT NOT NULL, n INTEGER NOT NULL, etag TEXT NOT NULL, PRIMARY KEY (id, n)) WITHOUT ROWID`,
}];
interface LentRow extends Record<string, SqlStorageValue> { holder: string; way: string; files: string; at: number }
interface Row extends Record<string, SqlStorageValue> {
  id: string; key: string; name: string; size: number; part: number; state: 'open' | 'ready' | 'refused' | 'leaving'; upload: string | null; type: FileType | null; print: string | null;
  why: 'type' | null; dropped: number; at: number; look: number; heard: number;
}
const storedOf = ({ id, key, name, size, type, print }: Row): Stored => ({ id, key, name, size, type: type!, print: print! });

/** The uploads, the space that is used, and the files that a letter, a draft or the profile shows. */
export abstract class PersonFiles extends PersonDates {
  static override readonly STEPS: readonly Step[] = [...PersonDates.STEPS, ...MINE];
  protected override jobs(): Readonly<Record<string, Job>> {
    return { ...super.jobs(), uploads: { seconds: 300, run: (signal) => this.#sweep(signal) }, lent: { seconds: 300, run: (signal) => this.#askAfter(signal) } };
  }
  protected override visits(): Readonly<Record<string, Place>> { return { ...super.visits(), files: (_who, signal) => this.#empty(signal) }; }
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> { return { ...super.parts(), files: (next) => Promise.resolve(this.#part(next)) }; }
  protected override glance(): Glance { return { ...super.glance(), used: this.#used(), most: this.env.LIMITS.space }; }

  /** The mark of this layer beside each file that this member sent. */
  get #holder(): string { return `${this.num}.uploads`; }
  #row(id: string): Row | null {
    const [row] = this.sql.exec<Row>('SELECT * FROM uploads WHERE id = ?', id).toArray();
    return row && row.state !== 'leaving' ? row : null;
  }
  #used(): number { return this.sql.exec<{ n: number }>("SELECT COALESCE(SUM(size), 0) AS n FROM uploads WHERE state IN ('open', 'ready')").one().n; }
  #partsOf(id: string): { partNumber: number; etag: string }[] {
    return this.sql.exec<{ partNumber: number; etag: string }>('SELECT n AS partNumber, etag FROM upload_parts WHERE id = ? ORDER BY n', id).toArray();
  }
  #view(row: Row): Upload {
    const { id, name, size, part, state, why } = row;
    return {
      id, name, size, part, have: state === 'open' ? this.#partsOf(id).map((p) => p.partNumber) : [], state: state as Upload['state'],
      ...(state === 'ready' && { file: refOf(storedOf(row), `/files/drafts/mine/${id}`) }), ...(why && { why }),
    };
  }

  space(num: Num): Space | Refusal { return this.bindTo(num) ?? { used: this.#used(), most: this.env.LIMITS.space, each: this.env.LIMITS.file, types: FILE_TYPES }; }

  /** Opens an upload, or goes on with it. The same id, twice or after a cut, is one upload. */
  async start(num: Num, { id, name, size }: StartFile): Promise<Upload | Refusal> {
    const no = this.bindTo(num); if (no) return no;
    if (!this.#row(id)) {
      const { file, space } = this.env.LIMITS, not = (why: 'size' | 'room'): Upload => ({ id, name, size, part: PART, have: [], state: 'refused', why });
      if (size > file) return not('size');
      if (this.#used() + size > space) await this.#makeRoom(size);
      const late = this.bindTo(num); if (late) return late;
      if (this.sql.exec("SELECT 1 FROM uploads WHERE id = ? AND state = 'leaving'", id).toArray().length) return refuse('TRY_AGAIN');
      // Read and written in one stretch: two uploads that start together cannot both take the last place.
      if (!this.#row(id)) {
        if (this.#used() + size > space) return not('room');
        const at = Date.now(), good = couldBe(name);
        this.write(() => {
          this.wakeFor('uploads', at + HOUR);
          this.sql.exec('INSERT INTO uploads (id, key, name, size, part, state, why, at, look) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            id, newKey(), name, size, PART, good ? 'open' : 'refused', good ? null : 'type', at, at + (good ? HOUR : WEEK));
        });
      }
    }
    const row = this.#row(id)!;
    if (row.size !== size) return refuse('CHANGED', 'changed'); // one number is one file
    if (row.state !== 'open' || row.upload) return this.#view(row);
    const made = await this.env.FILES.createMultipartUpload(row.key, { httpMetadata: { contentType: 'application/octet-stream' } });
    const gone = this.bindTo(num), now = this.#row(id);
    if (!gone && now?.state === 'open' && !now.upload) this.write(() => this.sql.exec('UPDATE uploads SET upload = ? WHERE id = ?', made.uploadId, id));
    else await made.abort().catch(() => { /* the bucket forgets it by itself after 7 days */ });
    const after = this.#row(id);
    return gone ?? (after ? this.#view(after) : refuse('NOT_FOUND'));
  }

  upload(num: Num, id: string): Upload | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.#row(id);
    return row ? this.#view(row) : refuse('NOT_FOUND');
  }
  /** The same, with what the Worker needs to move the bytes. */
  going(num: Num, id: string): Going | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.#row(id);
    if (row) this.#hears(row);
    return row ? { view: this.#view(row), key: row.key, upload: row.upload, parts: this.#partsOf(id) } : refuse('NOT_FOUND');
  }
  /** Bytes of a part are coming, on a line that can be slow. */
  heard(num: Num, id: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.#row(id);
    if (row) this.#hears(row);
    return true;
  }
  #hears({ id, state }: Row): void {
    const now = Date.now(), until = now + (this.#partsOf(id).length ? WEEK : HOUR);
    if (state === 'open') this.write(() => this.sql.exec('UPDATE uploads SET heard = ?, look = ? WHERE id = ?', now, until, id));
  }
  /** The bucket has this part. */
  came(num: Num, id: string, upload: string, n: number, etag: string): Upload | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.#row(id);
    if (!row) return refuse('NOT_FOUND');
    if (row.state !== 'open') return this.#view(row);
    if (row.upload !== upload) return refuse('CHANGED', 'changed');
    this.write(() => { this.sql.exec('INSERT OR REPLACE INTO upload_parts (id, n, etag) VALUES (?, ?, ?)', id, n, etag); this.#hears(row); });
    return this.#view(row);
  }
  /** The bucket forgot this upload: its parts are nowhere. The next `start` opens another one. */
  forgotten(num: Num, id: string, upload: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (this.#row(id)?.upload === upload) this.write(() => {
      this.sql.exec('DELETE FROM upload_parts WHERE id = ?', id);
      this.sql.exec('UPDATE uploads SET upload = NULL WHERE id = ?', id);
    });
    return true;
  }
  /** The file is whole and was read to its end. `good` is null when it is not one of the ten types, or not the one that its name says. */
  async judged(num: Num, id: string, key: string, good: { readonly type: FileType; readonly name: string; readonly print: string } | null): Promise<Upload | Refusal> {
    const open = (): Row | null => { const row = this.bindTo(num) ? null : this.#row(id); return row?.key === key ? row : null; };
    let row = open();
    if (!row) return refuse('NOT_FOUND');
    if (row.state !== 'open') return this.#view(row);
    if (good) {
      await hold(this.env.FILES, [row], this.#holder);
      row = open();
      if (!row) { await letGo(this.env.FILES, [{ id, key }], this.#holder); return refuse('NOT_FOUND'); }
      if (row.state !== 'open') return this.#view(row);
    }
    this.write(() => {
      this.sql.exec('DELETE FROM upload_parts WHERE id = ?', id);
      if (good) {
        this.sql.exec("UPDATE uploads SET state = 'ready', upload = NULL, type = ?, name = ?, print = ? WHERE id = ?", good.type, good.name, good.print, id);
      } else {
        this.wakeFor('uploads');
        this.sql.exec("UPDATE uploads SET state = 'refused', upload = NULL, why = 'type', look = ? WHERE id = ?", Date.now(), id);
      }
      this.fileReady(id); // a letter that waits hears a refusal too, and goes back to its writer
    });
    return this.#view(this.#row(id)!);
  }
  /** The member stops an upload, or takes a file away. What a draft or a letter still names stays until they let it go. */
  drop(num: Num, id: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.#row(id);
    if (!row) return refuse('NOT_FOUND');
    this.write(() => {
      this.wakeFor('uploads');
      this.sql.exec('UPDATE uploads SET state = ?, dropped = 1, look = ? WHERE id = ?', row.state === 'ready' ? 'ready' : 'leaving', Date.now(), id);
      if (row.state === 'open') this.fileReady(id);
    });
    return true;
  }

  protected override stored(ids: readonly string[]): { readonly files: readonly Stored[]; readonly waiting: readonly string[] } {
    const rows = ids.flatMap((id) => this.#row(id) ?? []);
    return { files: rows.filter((r) => r.state === 'ready').map(storedOf), waiting: rows.filter((r) => r.state === 'open').map((r) => r.id) };
  }

  /** The file of a letter of this member, or of a draft. `download` writes it in the history, once, for the sender too: the layer of the mail does it. */
  fileOf(num: Num, of: { readonly letter: string } | { readonly draft: string }, file: string, download: boolean): Stored | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const held = this.filesOf(of), found = held?.files.find((f) => f.id === file) ?? ('draft' in of ? this.stored([file]).files[0] : undefined);
    if (!found) return refuse('NOT_FOUND');
    if (download && 'letter' in of) this.write(() => this.downloaded(of.letter, file));
    return found;
  }
  /** The picture of the profile, for any member. */
  picture(num: Num, file: string): Stored | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const shown = this.profile(num, num), id = isRefusal(shown) ? null : shown.picture?.id;
    return (id === file && this.stored([file]).files[0]) || refuse('NOT_FOUND');
  }

  // ── What leaves ──

  /** A letter of this member, or a post in a conference, has it. What somebody else kept of it is not counted here. */
  #heldElsewhere(key: string): Promise<boolean> {
    const mine = `${this.num}.`;
    return heldBy(this.env.FILES, key, (holder) => holder !== this.#holder && (holder.startsWith(mine) || CONFERENCE.test(holder.split('.')[0]!)));
  }
  /** Read again: the rows of a page wait for each other, and one can have changed. */
  async #look(id: string): Promise<void> {
    const [row] = this.sql.exec<Row>('SELECT * FROM uploads WHERE id = ?', id).toArray();
    if (!row || (row.state === 'open' && row.look > Date.now())) return; // something of it arrived meanwhile
    if (row.state === 'refused') {
      await this.env.FILES.delete(row.key);
      // Its line says why for a week, to the page that asks again.
      const until = row.at + WEEK;
      return void this.write(() => (until <= Date.now() ? this.sql.exec('DELETE FROM uploads WHERE id = ?', row.id) : this.sql.exec('UPDATE uploads SET look = ? WHERE id = ?', until, row.id)));
    }
    if (row.state === 'ready') {
      const kept = await this.#heldElsewhere(row.key), now = this.#row(row.id);
      if (now?.state !== 'ready') return;
      // Asked after the wait: a draft can have taken it meanwhile.
      const used = this.usesFile(row.id);
      if (used || kept) return void this.write(() => this.sql.exec('UPDATE uploads SET look = ? WHERE id = ?', Date.now() + (used && now.dropped ? HOUR : WEEK), row.id));
    }
    await this.#goes(row);
  }
  /** Its room is free at once. Its bytes follow. */
  async #goes(row: Row): Promise<void> {
    this.write(() => {
      this.wakeFor('uploads');
      this.sql.exec("UPDATE uploads SET state = 'leaving', look = ? WHERE id = ?", Date.now(), row.id);
      if (row.state === 'open') this.fileReady(row.id);
    });
    await this.#remove(row);
  }
  async #remove({ id, key, upload }: Row): Promise<void> {
    // The last call of this upload can still be on its way to the bucket. Its place is written first, and looked at again a day later.
    if (upload) { await late(this.env.FILES, this.num, key); this.wakeFor('uploads', Date.now() + DAY); }
    if (upload) await this.env.FILES.resumeMultipartUpload(key, upload).abort().catch((e: unknown) => { if (!isGone(e)) throw e; });
    await letGo(this.env.FILES, [{ id, key }], this.#holder);
    this.write(() => { for (const table of ['upload_parts', 'uploads']) this.sql.exec(`DELETE FROM ${table} WHERE id = ?`, id); });
  }
  async #sweep(signal: AbortSignal): Promise<number | null> {
    for (const row of this.sql.exec<Row>('SELECT * FROM uploads WHERE look <= ? ORDER BY look LIMIT ?', Date.now(), PAGE).toArray()) {
      signal.throwIfAborted();
      await this.#look(row.id);
    }
    await landed(this.env.FILES, this.num, this.#holder, signal);
    const { next } = this.sql.exec<{ next: number | null }>('SELECT MIN(look) AS next FROM uploads').one(), again = await nextLate(this.env.FILES, this.num);
    return next === null ? again : Math.min(next, again ?? next);
  }
  /** No room is left. The uploads that went silent leave first, the oldest first, then what nobody uses. A file of today can wait for its draft to be saved, so it stays. */
  async #makeRoom(size: number): Promise<void> {
    const full = (): boolean => this.#used() + size > this.env.LIMITS.space;
    for (const { id } of this.sql.exec<Row>("SELECT * FROM uploads WHERE state = 'open' AND MAX(at, heard) <= ? ORDER BY MAX(at, heard) LIMIT ?", Date.now() - IDLE, PAGE).toArray()) {
      if (!full()) return;
      const row = this.#row(id);
      if (row?.state === 'open' && Math.max(row.at, row.heard) <= Date.now() - IDLE) await this.#goes(row);
    }
    const rows = this.sql.exec<Row>("SELECT * FROM uploads WHERE state = 'ready' AND (dropped = 1 OR at < ?) ORDER BY dropped DESC, at LIMIT ?", Date.now() - DAY, PAGE).toArray();
    for (const row of rows) { if (!full()) return; await this.#look(row.id); }
  }

  // ── The marks that this member put in the name of somebody else ──

  /** One thing at a time for each holder: a mark is never put while the same one is being taken away. */
  readonly #busy = new Map<string, Promise<unknown>>();
  async #alone<T>(holder: string, work: () => Promise<T>): Promise<T> {
    const mine = (this.#busy.get(holder) ?? Promise.resolve()).then(work, work);
    this.#busy.set(holder, mine);
    try { return await mine; } finally { if (this.#busy.get(holder) === mine) this.#busy.delete(holder); }
  }
  /** Written first, then put: whatever stops in the middle, the mark is known here. Another try for the same letter is the same line. */
  protected override async lend(files: readonly Stored[], holder: string, way: string): Promise<void> {
    if (files.length) await this.#alone(holder, async () => {
      if (this.bindTo(this.num)) throw new Error('nothing leaves from an account that ended');
      this.write(() => {
        this.wakeFor('lent', Date.now() + DAY);
        this.sql.exec('INSERT OR REPLACE INTO lent (holder, way, files, at) VALUES (?, ?, ?, ?)', holder, way, JSON.stringify(files.map(({ id, key }) => ({ id, key }))), Date.now());
      });
      await hold(this.env.FILES, files, holder);
    });
  }
  /** A picture of mine for the welcome of a BBS. Its mark is there before the BBS hears of it, and it leaves by itself a day later when that BBS did not take it. */
  async lendPicture(num: Num, id: string, conference: string): Promise<Lent | Refusal> {
    const no = this.bindTo(num); if (no) return no;
    const [file] = this.stored([id]).files, place = `welcome-${crypto.randomUUID()}`;
    if (!file || !PICTURES.includes(file.type)) return refuse('BAD_REQUEST', 'type');
    await this.lend([file], `${conference}.${place}`, '');
    return { place, file };
  }
  /**
   * Whether I have this letter: the marks in my name are then mine to take away, and nobody else does it.
   * `never`: the sender will not try again. When the letter is not here, it never will be, even if it is on its way at this moment.
   */
  hasLetter(num: Num, letter: string, never: boolean): boolean | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (this.row(letter)) return true;
    if (never) this.write(() => this.remembers(letter, Date.now()));
    return false;
  }
  /** Asks the holder. Yes: the marks are theirs. No, or nobody has this number any more: they leave. A holder who is silent is asked again, and keeps them meanwhile. */
  #settle(holder: string, never: boolean): Promise<number> {
    return this.#alone(holder, async () => {
      const [lent] = this.sql.exec<LentRow>('SELECT * FROM lent WHERE holder = ?', holder).toArray(), dot = holder.indexOf('.'), who = holder.slice(0, dot), letter = holder.slice(dot + 1);
      if (!lent) return 0;
      // The copy can still leave, or is coming back. It is looked at again the next day.
      if (!never && this.sql.exec("SELECT 1 FROM owed WHERE kind IN ('mail:send', 'mail:recall') AND target = ?", lent.way).toArray().length) {
        this.#later(holder);
        return 0;
      }
      const has = await from<Promise<boolean | Refusal>>(async () => (CONFERENCE.test(who) ? conferenceAt(this.env, who).hasPost(who, letter)
        : who === this.num ? this.row(letter) !== null : personAt(this.env, who).hasLetter(who, letter, never)), 10)
        .catch((e: unknown) => { if (e instanceof Refused && e.word === 'NOT_FOUND') return false; throw e; });
      if (!has) await letGo(this.env.FILES, JSON.parse(lent.files) as Pick<Stored, 'id' | 'key'>[], holder);
      this.write(() => this.sql.exec('DELETE FROM lent WHERE holder = ?', holder));
      return has ? 0 : 1;
    });
  }
  #later(holder: string): void { this.write(() => this.sql.exec('UPDATE lent SET at = ? WHERE holder = ?', Date.now(), holder)); }
  /** Each one alone, a few at once: one that is silent stops no other. The first failure is given back. */
  async #settleAll(holders: string[], never: boolean, signal: AbortSignal): Promise<{ readonly gone: number; readonly silent: unknown }> {
    let gone = 0, silent: unknown;
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let one = holders.shift(); one !== undefined && !signal.aborted; one = holders.shift()) {
        try { gone += await this.#settle(one, never); } catch (e) { silent ??= e; this.#later(one); }
      }
    }));
    signal.throwIfAborted();
    return { gone, silent };
  }
  #lentTo(before: number): string[] { return this.sql.exec<{ holder: string }>('SELECT holder FROM lent WHERE at <= ? ORDER BY at LIMIT ?', before, PAGE).toArray().map((r) => r.holder); }
  /** A day after a letter left with its files, whoever should have it is asked once. */
  async #askAfter(signal: AbortSignal): Promise<number | null> {
    const { silent } = await this.#settleAll(this.#lentTo(Date.now() - DAY), false, signal);
    if (silent) failed('JOB_FAILED', silent, { job: 'lent' });
    const { next } = this.sql.exec<{ next: number | null }>('SELECT MIN(at) AS next FROM lent').one();
    return next === null ? null : next + DAY;
  }
  /** The end of the account. Nothing more leaves from here, so every holder is asked now, whatever was still on its way. */
  async #endLent(signal: AbortSignal): Promise<number> {
    for (let gone = 0; ;) {
      const holders = this.#lentTo(Date.now());
      if (!holders.length) return gone;
      const said = await this.#settleAll(holders, true, signal);
      if (said.silent) throw said.silent;
      gone += said.gone;
    }
  }

  /** The end of the account: every upload is stopped or let go, one page at a time. The second visit, a day later, takes what landed since the first. */
  async #empty(signal: AbortSignal): Promise<Emptied> {
    const rows = this.sql.exec<Row>('SELECT * FROM uploads ORDER BY id LIMIT ?', PAGE + 1).toArray();
    for (const row of rows.slice(0, PAGE)) { signal.throwIfAborted(); await this.#remove(row); }
    if (rows.length > PAGE) return { gone: PAGE, more: true };
    return { gone: rows.length + await landed(this.env.FILES, this.num, this.#holder, signal) + await this.#endLent(signal), more: false };
  }
  #part(next: string | null): Part {
    const rows = this.sql.exec<Row>("SELECT * FROM uploads WHERE state = 'ready' AND id > ? ORDER BY id LIMIT ?", next ?? '', PAGE).toArray(), files = rows.map(storedOf);
    return { rows: files.map(({ id, name, size, type }) => ({ kind: 'file', value: { id, name, size, type } })), files, next: rows.length === PAGE ? rows.at(-1)!.id : null };
  }
}
