// follows: owner, edge, door
// One room of talk: its lines in order, who is there, and who may enter. A private room is found by those who were invited and said yes, and by nobody else.
import { exit, isRefusal, Refused, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { Gauge, nightAfter } from '#hub-core/object/ceiling';
import type { Opening } from '#hub-core/object/copy';
import { erased, eraseHere } from '#hub-core/object/erase';
import { Lines, type Seat } from '#hub-core/object/lines';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { BOARD, boardAt, deskAt, from, personAt } from '../ask';
import type { Level } from '../bucket';
import type { Item, Part, Shut } from '../inside';
import { Kept } from '../kept';
import { say } from '../say';
import type { At, Num, PersonRef } from '../shapes/base';
import type { Line, NewRoom, RoomView, Said, Say } from '../shapes/chat';
import type { RoomRow } from '../shapes/conf';
import type { RoomSays } from '../shapes/lines';
import { CLOSED, FELL, KEPT, lineOf, MOST, OPENING, pace, SIGNED, SILENT, standOf, STEP, TALK, waitOf, without, type About, type Kept as Row } from './rule';

/** Who opens a line. The door writes it once the gate has said who calls: `person` is the member's number, and `session` the one that ends with it. */
export interface Place extends Seat { readonly name: string; readonly session: string; /** They do not show when they are online. */ readonly unseen?: boolean }
/** What a line keeps while the room sleeps. */
interface Held extends Place { readonly since: At }

const TABLES: Step = {
  name: 'talk',
  sql: `CREATE TABLE lines (n INTEGER PRIMARY KEY, id TEXT NOT NULL, who TEXT, name TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, shut TEXT);
    CREATE UNIQUE INDEX lines_once ON lines (who, id); CREATE INDEX lines_at ON lines (at);
    CREATE TABLE members (who TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE asks (by TEXT NOT NULL, who TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (by, who)) WITHOUT ROWID;
    CREATE INDEX asks_who ON asks (who); CREATE UNIQUE INDEX asks_id ON asks (id);
    CREATE TABLE here (who TEXT PRIMARY KEY, name TEXT NOT NULL, since INTEGER NOT NULL, leaves INTEGER) WITHOUT ROWID`,
};
/**
 * `unseen`: this person does not show when they are online, so their coming and their going are said and not kept.
 * `waits`: they fell silent and are out of the list. A line that they open puts them back only once their page gives a sign.
 */
const SHOWS: Step = {
  name: 'who shows',
  sql: 'ALTER TABLE here ADD COLUMN unseen INTEGER NOT NULL DEFAULT 0; ALTER TABLE here ADD COLUMN waits INTEGER NOT NULL DEFAULT 0',
};
const COLUMNS = 'n, id, who, name, text, at, kind, shut', PAGE = 500, HOUR = 3_600_000, DAY = 24 * HOUR;
/** Up to this many people, everybody hears at once who is there. In a bigger crowd, the list leaves every two seconds at most. */
const CROWD = 50, CROWD_WAIT = 2000;
/** The board hears the number of people of its list every three seconds at most. */
const LIST_WAIT = 3000;

export class Room extends Kept {
  static override readonly STEPS: readonly Step[] = [...Kept.STEPS, TABLES, SHOWS];
  /** Who was there when the copy was made is not there when it comes back. */
  static override readonly LEFT_OUT: readonly string[] = ['here'];
  readonly #lines = new Lines(this.ctx, (at) => this.wakeFor('lines', at));
  readonly #gauge = new Gauge(this.ctx, 'Room', this.env.CEILINGS);
  /** How fast each one talks. A room that slept is quiet for longer than a bucket takes to fill, so nothing of it is kept. */
  readonly #pace = new Map<Num, Level>();

  protected override jobs(): Readonly<Record<string, Job>> {
    return {
      ...super.jobs(), lines: this.#lines.job, ceiling: this.#gauge.job,
      here: { seconds: 10, run: () => this.#look() },
      crowd: { seconds: 5, run: () => { this.#tell({ say: 'here', here: this.#here() }); return null; } },
      old: { seconds: 30, run: () => this.#old() },
      board: { seconds: 10, run: async () => { await from(() => boardAt(this.env).room(BOARD, this.#id, this.#row())); return null; } },
    };
  }
  protected override owes(): Readonly<Record<string, Handler>> {
    return { ...super.owes(), 'chat:ask': async ({ target }) => {
      const about = this.#about, [ask] = this.sql.exec<{ who: string; by: string; name: string; at: number }>('SELECT who, by, name, at FROM asks WHERE id = ?', target);
      if (!ask || !about) return;
      const told = await personAt(this.env, ask.who).asked(ask.who, { id: target, room: this.#id, name: about.name, from: { id: ask.by, name: ask.name }, at: ask.at });
      // « Not found »: this person left the board meanwhile, and their own object is visited by nobody any more.
      if (isRefusal(told) && told.refused !== 'NOT_FOUND') throw new Refused(told.refused, told.why);
      // The account that invites ended while this was on its way: the visit has perhaps passed there already, so the invitation leaves again now.
      if (erased(this.ctx.storage, ask.by)) await personAt(this.env, ask.who).forget(ask.who, ask.by);
    } };
  }

  get #id(): string { return this.ctx.id.name ?? ''; }
  get #about(): About | null { return this.ctx.storage.kv.get<About>('about') ?? null; }
  /** The number of the last line. It never goes back, even when every line has left. */
  get #last(): number { return this.ctx.storage.kv.get<number>('last') ?? 0; }

  /** The first line of each method. The same « not found » for a room that never was, a room that is over, a private room, and a member who left the board. */
  #enter(id: string, who: Num): About | Refusal {
    this.#gauge.call();
    const no = this.bindTo(id) ?? erased(this.ctx.storage, who || 'nobody'), about = no ? null : this.#about;
    if (no) return no.refused === 'NOT_FOUND' ? refuse('NOT_FOUND') : no;
    return about && (!about.hidden || this.#holds(who)) ? about : refuse('NOT_FOUND');
  }
  #holds(who: Num): boolean { return this.#some('SELECT 1 FROM members WHERE who = ?', who); }
  #some(sql: string, ...with_: SqlStorageValue[]): boolean { return this.sql.exec(sql, ...with_).toArray().length > 0; }
  #count(): number { return this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM here WHERE waits = 0').one().n; }
  /** Every seat is taken, and this person has none. */
  #full(who: Num): boolean {
    return !this.#some('SELECT 1 FROM here WHERE who = ? AND waits = 0', who) && this.#count() >= (this.env.CEILINGS.Room?.lines ?? 0);
  }

  /** Made once. The same call twice changes nothing. A room of the board itself has no number in `by`. */
  open(id: string, by: PersonRef, what: NewRoom): RoomView | Refusal {
    const no = this.bindTo(id) ?? erased(this.ctx.storage, by.id ?? 'nobody'); if (no) return no;
    const was = this.#about, { kv } = this.ctx.storage, made = Date.now();
    if (kv.get('ended') || (was && was.by.id !== by.id)) return refuse('NOT_FOUND');
    if (!was) this.write(() => {
      this.wakeFor('ceiling', nightAfter());
      this.wakeFor('old', made + KEPT);
      if (!what.hidden) this.wakeFor('board');
      kv.put('about', { name: what.name, about: what.about ?? '', hidden: what.hidden, by, ours: by.id === null, made } satisfies About);
      if (what.hidden && by.id) this.sql.exec('INSERT INTO members (who, at) VALUES (?, ?)', by.id, made);
    });
    return this.view(id, by.id ?? '', {});
  }

  /** The newest lines, those just under `before`, or those just above `after`. Always in order. */
  view(id: string, who: Num, ask: { after?: number; before?: number }): RoomView | Refusal {
    const about = this.#enter(id, who); if (isRefusal(about)) return about;
    if (this.#full(who)) return refuse('WAIT', 'full');
    const up = ask.after !== undefined, most = up ? TALK.next : TALK.view;
    const start = ask.after ?? ask.before ?? this.#last + 1, part = up ? '> ? ORDER BY n ASC' : '< ? ORDER BY n DESC';
    const rows = this.sql.exec<Row>(`SELECT ${COLUMNS} FROM lines WHERE n ${part} LIMIT ?`, start, most + 1).toArray();
    const lines = rows.slice(0, most).map(lineOf);
    const { name, hidden, by } = about, mine = by.id !== null && by.id === who;
    return { id, name, about: about.about, hidden, here: this.#here(), lines: up ? lines : lines.reverse(), last: this.#last, more: rows.length > most, mine };
  }
  /** Whether this member may read the room now. */
  may(id: string, who: Num): true | Refusal { const about = this.#enter(id, who); return isRefusal(about) ? about : true; }
  /** A private room, as one line of the list of a member who has a place in it. The board lists the others. */
  row(id: string, who: Num): RoomRow | Refusal { const about = this.#enter(id, who); return isRefusal(about) ? about : about.hidden ? this.#rowOf(about) : refuse('NOT_FOUND'); }
  #rowOf({ name, about }: About): RoomRow { return { id: this.#id, name, about, here: this.#count() }; }
  /** For the board's list. Null once the room is over. */
  #row(): RoomRow | null { const about = this.#about; return about && !about.hidden ? this.#rowOf(about) : null; }

  /** One line of talk. The same id from the same person gives the same number, however often it comes. */
  say(id: string, who: PersonRef, line: Say): Said | Refusal {
    const num = who.id ?? '', about = this.#enter(id, num), now = Date.now(), bucket = this.env.LIMITS.talk; if (isRefusal(about)) return about;
    const [was] = this.sql.exec<{ n: number }>('SELECT n FROM lines WHERE who = ? AND id = ?', num, line.id), level = this.#pace.get(num) ?? null;
    if (was) return { n: was.n, wait: level ? waitOf({ left: Math.min(bucket.burst, level.left + (now - level.at) / (bucket.seconds * 1000)), at: now }, bucket) : 0 };
    if (this.#full(num)) return refuse('WAIT', 'full');
    const turn = pace(level, bucket, now); if (!turn) return refuse('WAIT', 'slow');
    if (this.#pace.size >= 1000) this.#pace.clear();
    this.#pace.set(num, turn.level);
    const said = this.write(() => this.#add('said', who, line.text, line.id));
    this.#tell({ say: 'lines', lines: [said] });
    return { n: said.n, wait: turn.wait };
  }
  /** Inside a write. The number and the line are kept together. */
  #add(kind: 'said' | 'came' | 'left', { id: who, name }: PersonRef, text = '', id?: string): Line {
    const n = this.#last + 1, at = Date.now(), row: Row = { n, id: id ?? `${kind}:${n}`, who, name, text, at, kind, shut: null };
    this.wakeFor('old', n % STEP ? at + KEPT : at);
    this.ctx.storage.kv.put('last', n);
    this.sql.exec(`INSERT INTO lines (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`, n, row.id, who, name, text, at, kind);
    return lineOf(row);
  }
  /** Inside a write. Somebody came or left. Of a person who does not show when they are online, those who are here hear it, and only its number is kept: no other line takes it. */
  #move(kind: 'came' | 'left', who: PersonRef, unseen: boolean): Line {
    if (!unseen) return this.#add(kind, who);
    const n = this.#last + 1;
    this.ctx.storage.kv.put('last', n);
    return { n, id: `${kind}:${n}`, who, text: '', at: Date.now(), kind };
  }
  #tell(words: RoomSays, who?: (seat: Seat) => boolean): void { say(this.ctx, this.#lines, words, who ? { who } : {}); }

  // ── Who may enter ──

  /** Somebody of this room asks another member to come. The one who asks learns nothing of the answer. */
  invite(id: string, by: PersonRef, who: Num): true | Refusal {
    const about = this.#enter(id, by.id ?? ''); if (isRefusal(about)) return about;
    if (erased(this.ctx.storage, who)) return refuse('NOT_FOUND');
    this.write(() => {
      const ask = crypto.randomUUID();
      this.wakeFor('old', Date.now() + KEPT);
      this.sql.exec('INSERT OR REPLACE INTO asks (by, who, id, name, at) VALUES (?, ?, ?, ?, ?)', by.id, who, ask, by.name, Date.now());
      this.owe('chat:ask', ask, '');
    });
    return true;
  }
  /** The person said yes. Nobody enters a private room who was not asked, whatever their own object says. */
  join(id: string, { id: who }: PersonRef): true | Refusal {
    const no = this.bindTo(id) ?? erased(this.ctx.storage, who ?? 'nobody'), about = this.#about; if (no) return no;
    if (!about || !who || (about.hidden && !this.#holds(who) && !this.#some('SELECT 1 FROM asks WHERE who = ?', who))) return refuse('NOT_FOUND');
    this.write(() => {
      if (about.hidden) this.sql.exec('INSERT OR IGNORE INTO members (who, at) VALUES (?, ?)', who, Date.now());
      this.sql.exec('DELETE FROM asks WHERE who = ?', who);
    });
    return true;
  }
  /** Gives the place back. A private room that its last member leaves is over. */
  leave(id: string, who: Num): true | Refusal {
    const about = this.#enter(id, who); if (isRefusal(about)) return about;
    this.#out(who, 'ended');
    this.write(() => this.sql.exec('DELETE FROM members WHERE who = ?', who));
    this.#emptied(about);
    return true;
  }
  #emptied({ hidden }: About): void { if (hidden && !this.#some('SELECT 1 FROM members LIMIT 1')) this.#finish(); }
  /** The one who made it ends it, or the operator when everybody can see it. */
  end(id: string, who: Num, staff: boolean): true | Refusal {
    const about = this.#enter(id, who); if (isRefusal(about)) return about;
    if (about.ours) return refuse('CLOSED', 'kept');
    if (about.by.id !== who && !(staff && !about.hidden)) return refuse('CLOSED');
    this.#finish();
    return true;
  }
  /** The lines leave with the room. The board's list hears it from the job `board`. */
  #finish(): void {
    const shown = !this.#about?.hidden;
    this.write(() => {
      if (shown) this.wakeFor('board');
      this.ctx.storage.kv.put('ended', Date.now());
      this.ctx.storage.kv.delete('about');
      for (const table of ['lines', 'members', 'asks', 'here']) this.sql.exec(`DELETE FROM ${table}`);
    });
    this.#tell({ say: 'over' });
    this.#lines.end();
  }

  // ── Who is there ──

  /** A page opens its line. What it missed leaves first, then who is there, then what is said from now on. */
  override fetch(request: Request): Response {
    const seat = this.#lines.seatIn(request) as Place | null, about = this.#enter(seat?.account ?? '', seat?.person ?? ''), after = Number(new URL(request.url).searchParams.get('at') || this.#last);
    if (!seat || isRefusal(about)) return exit(isRefusal(about) && about.refused === 'TRY_AGAIN' ? new Refused('TRY_AGAIN') : new Refused('NOT_FOUND'));
    if (this.#full(seat.person)) return exit(new Refused('WAIT', 'full'), true);
    const mine = this.#screens(seat.person), one = `one:${crypto.randomUUID()}`;
    for (const { line } of mine.sort((a, b) => a.since - b.since).slice(0, Math.max(0, mine.length + 1 - TALK.screens))) line.close(4409, 'elsewhere');
    // Our lines carry their own words. Without a number, the library adds no « ask » of its own.
    const answer = this.#lines.take(new Request('https://object/line', { headers: request.headers }), [`session:${seat.session}`, one]), [line] = this.ctx.getWebSockets(one);
    if (!line) return answer;
    line.serializeAttachment({ ...(line.deserializeAttachment() as Place), since: Date.now() } satisfies Held);
    for (let page = this.#missed(Math.max(after, this.#last - TALK.missed)); page.length; page = this.#missed(page.at(-1)!.n)) {
      line.send(JSON.stringify({ say: 'lines', lines: page } satisfies RoomSays));
    }
    const came = this.#came({ id: seat.person, name: seat.name }, seat.unseen === true), here = this.#here();
    if (!came || here.length > CROWD) line.send(JSON.stringify({ say: 'here', here } satisfies RoomSays));
    return answer;
  }
  #missed(after: number): Line[] { return this.sql.exec<Row>(`SELECT ${COLUMNS} FROM lines WHERE n > ? ORDER BY n LIMIT ?`, after, TALK.message).toArray().map(lineOf); }
  /** The open lines of one person, each with the time it opened. */
  #screens(who: Num): { line: WebSocket; since: At }[] {
    return this.ctx.getWebSockets(`line:${who}`).filter((line) => line.readyState === WebSocket.OPEN).map((line) => ({ line, since: (line.deserializeAttachment() as Held | null)?.since ?? 0 }));
  }

  /** The last sign of life of a line, which the platform dates while the room sleeps. Null: its page gave none yet. */
  #sign(line: WebSocket): At | null { return this.ctx.getWebSocketAutoResponseTimestamp(line)?.getTime() ?? null; }

  /** True when the others were told. Somebody who comes back before their place ended never left, and nobody hears of it. */
  #came(who: PersonRef & { readonly id: Num }, unseen: boolean): boolean {
    const now = Date.now(), [was] = this.sql.exec<{ leaves: number | null; waits: number }>('SELECT leaves, waits FROM here WHERE who = ?', who.id);
    this.wakeFor('here', Date.now() + FELL);
    if (was) {
      this.sql.exec('UPDATE here SET unseen = ? WHERE who = ?', unseen ? 1 : 0, who.id);
      if (was.waits) this.wakeFor('here', now + SIGNED);
      else if (!this.#screens(who.id).some(({ line }) => now - (this.#sign(line) ?? 0) < SILENT)) {
        // The opening is no sign yet. Their place goes on for the time that a page takes to give one.
        const leaves = Math.max(was.leaves ?? 0, now + OPENING);
        this.wakeFor('here', leaves);
        this.sql.exec('UPDATE here SET leaves = ? WHERE who = ?', leaves, who.id);
      }
      return false;
    }
    const came = this.write(() => {
      this.sql.exec('INSERT INTO here (who, name, since, unseen) VALUES (?, ?, ?, ?)', who.id, who.name, now, unseen ? 1 : 0);
      return this.#move('came', who, unseen);
    });
    this.#moved([came]);
    return true;
  }
  /** These people had fallen silent, and their page gives a sign again. */
  #back(who: readonly Num[]): void {
    const back = 'UPDATE here SET waits = 0, leaves = NULL, since = ? WHERE who = ? RETURNING name, unseen';
    this.#moved(this.write(() => who.flatMap((id) => this.sql.exec<{ name: string; unseen: number }>(back, Date.now(), id).toArray()
      .map(({ name, unseen }) => this.#move('came', { id, name }, unseen === 1)))));
  }
  /** These people are no longer there. `silent`: their lines are open and say nothing, so the next line that they open has to give a sign first. */
  #went(who: readonly Num[], silent = false): void {
    const how = silent ? 'UPDATE here SET waits = 1, leaves = NULL, since = ?2 WHERE who = ?1 AND waits = 0 RETURNING name, unseen, 0 AS waits'
      : 'DELETE FROM here WHERE who = ?1 AND ?2 > 0 RETURNING name, unseen, waits';
    const left = this.write(() => who.flatMap((num) => {
      const [one] = this.sql.exec<{ name: string; unseen: number; waits: number }>(how, num, Date.now()).toArray();
      return one && !one.waits ? [this.#move('left', { id: num, name: one.name }, one.unseen === 1)] : [];
    }));
    if (left.length) this.#moved(left);
  }
  #moved(lines: readonly Line[]): void {
    if (!this.#about?.hidden) this.wakeFor('board', Date.now() + LIST_WAIT);
    this.#tell({ say: 'lines', lines });
    const here = this.#here();
    if (here.length <= CROWD) this.#tell({ say: 'here', here }); else this.wakeFor('crowd', Date.now() + CROWD_WAIT);
  }
  #here(): PersonRef[] { return this.sql.exec<{ who: string; name: string }>('SELECT who, name FROM here WHERE waits = 0 ORDER BY since, who').toArray().map(({ who, name }) => ({ id: who, name })); }

  /** Closes what somebody has open here, and their place with it. The others see them leave. */
  #out(who: Num, why: 'ended' | 'notAllowed'): void {
    if (why === 'ended') this.#tell({ say: 'over' }, (seat) => seat.person === who);
    this.#lines.closeOf(who, why);
    this.#went([who]);
  }
  /** A session ended, or all of them: null. Its lines close here too. */
  close(id: string, who: Num, session: string | null): true | Refusal {
    const no = this.bindTo(id); if (no) return no;
    if (!this.#about) return true;
    if (session !== null) for (const line of this.ctx.getWebSockets(`session:${session}`)) if ((line.deserializeAttachment() as Held | null)?.person === who) line.close(4401, 'notAllowed');
    if (session === null || !this.#screens(who).length) this.#out(who, 'notAllowed');
    return true;
  }

  /** The platform answers the sign of life while the room sleeps, and everything that writes goes by a door. Nothing is read here. */
  override webSocketMessage(line: WebSocket): void { this.#lines.of(line); }
  override webSocketClose(line: WebSocket, code: number): void {
    this.#lines.closed(line, code);
    this.#fell(line, code === 1006 ? FELL : CLOSED);
  }
  override webSocketError(line: WebSocket): void { this.#fell(line, FELL); }
  #fell(line: WebSocket, wait: number): void {
    const who = (line.deserializeAttachment() as Held | null)?.person, leaves = Date.now() + wait;
    if (!who || this.#screens(who).some((one) => one.line !== line)) return;
    // A line that never gave a sign gives no more time to a place that is already ending.
    const ends = this.#some('UPDATE here SET leaves = ? WHERE who = ? AND waits = 0 AND (leaves IS NULL OR ?) RETURNING 1', leaves, who, this.#sign(line) === null ? 0 : 1);
    if (ends) this.wakeFor('here', leaves);
  }
  /**
   * Looks at the last sign of life of each line, which the platform kept while the room slept. It rings again when the oldest one could be too old:
   * once in 25 seconds at most for a room full of living pages, however many they are, and never for an empty one.
   */
  #look(): number | null {
    const now = Date.now(), signs = new Map<Num, { beats: number[]; opened: number[] }>(), gone: Num[] = [], silent: Num[] = [], back: Num[] = [], looks: number[] = [];
    for (const line of this.ctx.getWebSockets('line')) {
      const held = line.deserializeAttachment() as Held | null; if (!held || line.readyState !== WebSocket.OPEN) continue;
      const beat = this.#sign(line), one = signs.get(held.person) ?? { beats: [], opened: [] }; signs.set(held.person, one);
      if (beat === null) one.opened.push(held.since ?? 0); else one.beats.push(beat);
      // A page that still lives hears that its line fell, and opens another one.
      if (now - (beat ?? held.since ?? 0) >= SILENT) line.close(4408, 'silent');
    }
    for (const { who, leaves, waits, since } of this.sql.exec<{ who: string; leaves: number | null; waits: number; since: number }>('SELECT who, leaves, waits, since FROM here').toArray()) {
      const { beats, opened } = signs.get(who) ?? { beats: [], opened: [] }, shut = () => { for (const { line } of this.#screens(who)) line.close(4408, 'silent'); };
      if (waits) {
        const until = opened.length ? Math.max(...opened) + OPENING : 0;
        if (beats.some((beat) => now - beat < SILENT)) back.push(who);
        else if (until > now) looks.push(until);
        else if (beats.length || opened.length) shut();
        else if (since < now - HOUR) this.sql.exec('DELETE FROM here WHERE who = ?', who);
        continue;
      }
      const stand = standOf({ beats, opened, leaves }, now);
      if (!stand.gone) {
        looks.push(stand.look);
        if (stand.leaves !== leaves) this.sql.exec('UPDATE here SET leaves = ? WHERE who = ?', stand.leaves, who);
      } else if (beats.length || opened.length) { silent.push(who); shut(); } else gone.push(who);
    }
    if (gone.length) this.#went(gone);
    if (silent.length) this.#went(silent, true);
    if (back.length) { this.#back(back); looks.push(now + SILENT); }
    return looks.length ? Math.max(now + 1000, looks.reduce((a, b) => Math.min(a, b))) : null;
  }

  // ── The operator ──

  /** One reported line. `who` is the person who reports it: they must be able to read the room. What surrounds it shows in a room that everybody can read, never in a private one. */
  lineFor(id: string, n: number, who?: Num): Item | Refusal {
    const no = this.bindTo(id) ?? (who === undefined ? undefined : this.may(id, who)), about = this.#about; if (isRefusal(no)) return no;
    const [row] = this.sql.exec<Row>(`SELECT ${COLUMNS} FROM lines WHERE n = ? AND kind = 'said'`, n);
    if (!row || !about || row.shut === 'seal' || row.shut === 'hold') return refuse('NOT_FOUND');
    // Each side is read from the line outwards, and it stops at five. Sorted by distance, it would read every line of the room.
    const near = (sql: string) => this.sql.exec<Row>(`SELECT ${COLUMNS} FROM lines WHERE kind = 'said' AND shut IS NULL AND ${sql} LIMIT 5`, n).toArray();
    const around = about.hidden ? [] : [...near('n < ? ORDER BY n DESC').reverse(), ...near('n > ? ORDER BY n')]
      .map(({ n: at, name, text }) => ({ who: name, text, ...(at > n && { after: true as const }) }));
    return { about: { id: row.who, name: row.name }, at: row.at, title: about.name, text: row.text, around, files: [] };
  }
  /** What the operator decided. A sealed line never opens again. */
  shut(id: string, n: number, how: Shut): true | Refusal {
    const no = this.bindTo(id); if (no) return no;
    const [row] = this.sql.exec<Row>(`SELECT ${COLUMNS} FROM lines WHERE n = ? AND kind = 'said'`, n);
    if (!row) return refuse('NOT_FOUND');
    if (row.shut === 'seal') return how === 'seal' ? true : refuse('CHANGED', 'kept');
    if (row.shut === 'hold' && how !== 'seal' && how !== 'free') return how === 'hold' ? true : refuse('CHANGED', 'kept');
    if (how === 'free' && row.shut !== 'hold') return true;
    const shut = how === 'open' || how === 'free' ? null : how;
    this.write(() => this.sql.exec('UPDATE lines SET shut = ? WHERE n = ?', shut, n));
    this.#tell(shut ? { say: 'gone', n } : { say: 'lines', lines: [lineOf({ ...row, shut })] });
    return true;
  }

  // ── What leaves ──

  /** The account of this member ended. Their lines keep their number and nothing else, and what they send after this hears « not found ». */
  forget(id: string, who: Num): { gone: number; more: boolean } | Refusal {
    return this.bindTo(id) ?? this.#erase(who);
  }
  #erase(who: Num): { gone: number; more: boolean } {
    const about = this.#about, count = (sql: string, ...with_: string[]): number => this.sql.exec(`${sql} RETURNING 1`, ...with_).toArray().length;
    this.#lines.closeOf(who, 'notAllowed');
    const page = this.sql.exec<{ n: number }>('SELECT n FROM lines WHERE who = ? LIMIT ?', who, PAGE).toArray();
    this.changed();
    const { gone } = eraseHere(this.ctx.storage, who, () => {
      for (const { n } of page) this.sql.exec("UPDATE lines SET id = '', who = NULL, name = '', text = '', kind = 'gone', shut = NULL WHERE n = ?", n);
      const rows = count('DELETE FROM here WHERE who = ?', who) + count('DELETE FROM members WHERE who = ?', who) + count('DELETE FROM asks WHERE who = ? OR by = ?', who, who);
      const left = about && without(about, who), made = left !== about;
      if (made) this.ctx.storage.kv.put('about', left);
      return page.length + rows + (made ? 1 : 0);
    });
    this.#pace.delete(who);
    for (const { n } of page) this.#tell({ say: 'gone', n });
    if (gone && about) { this.#tell({ say: 'here', here: this.#here() }); if (!about.hidden) this.wakeFor('board', Date.now() + LIST_WAIT); }
    const more = page.length === PAGE;
    if (about && !more) this.#emptied(about);
    return { gone, more };
  }
  /** The lines that this member said here, for the copy of their account. */
  copyFor(id: string, who: Num, next: string | null): Part | Refusal {
    const no = this.bindTo(id), about = this.#about; if (no) return no;
    if (!about) return { rows: [], files: [], next: null };
    const rows = this.sql.exec<Row>(
      `SELECT ${COLUMNS} FROM lines WHERE who = ? AND n > ? AND kind = 'said' AND COALESCE(shut, '') NOT IN ('seal', 'hold') ORDER BY n LIMIT ?`, who, Number(next ?? 0), PAGE,
    ).toArray();
    return { rows: rows.map(({ n, text, at }) => ({ kind: 'line', value: { room: id, name: about.name, n, text, at } })), files: [], next: rows.length === PAGE ? String(rows.at(-1)!.n) : null };
  }
  /** The lines of more than 30 days, those that a very busy room has no place for, and the invitations that nobody answered. A room that a member made ends when nothing is left in it. */
  #old(): number | null {
    const about = this.#about, now = Date.now(), before = now - KEPT, over = this.#last - MOST; if (!about) return null;
    this.write(() => {
      const left = without(about, '');
      if (left !== about) { this.ctx.storage.kv.put('about', left); if (!about.hidden) this.wakeFor('board', now + LIST_WAIT); }
      this.sql.exec('DELETE FROM lines WHERE n IN (SELECT n FROM lines WHERE at <= ? ORDER BY at LIMIT ?)', before, PAGE);
      this.sql.exec('DELETE FROM lines WHERE n IN (SELECT n FROM lines WHERE n <= ? ORDER BY n LIMIT ?)', over, PAGE);
      this.sql.exec('DELETE FROM asks WHERE at <= ?', before);
    });
    if (this.#some('SELECT 1 FROM lines WHERE n <= ? LIMIT 1', over)) return now + 1000;
    const { first } = this.sql.exec<{ first: number | null }>('SELECT MIN(at) AS first FROM (SELECT MIN(at) AS at FROM lines UNION ALL SELECT MIN(at) FROM asks)').one();
    if (first !== null) return Math.max(first + KEPT, now + 1000);
    if (about.ours) return null; // the next line asks again
    if (this.#some('SELECT 1 FROM here WHERE waits = 0 LIMIT 1') || about.made > before) return Math.max(about.made + KEPT, now + DAY);
    this.#finish();
    return null;
  }
  /** What the operator closed or opened here, as the desk has it now. An older copy knows nothing of it. When the desk is silent this throws, and the room stays closed. */
  #closedSince: readonly { readonly n: number; readonly how: Shut }[] = [];
  protected override async bringBack(): Promise<readonly string[]> {
    this.#closedSince = await from(() => deskAt(this.env).closedIn('desk', this.#id));
    return super.bringBack();
  }
  /** A copy came back: what was closed or opened since is so again, the people who left since then leave again, and no number is given twice. */
  protected override opening({ erased: gone, highest }: Opening): void {
    for (const { n, how } of this.#closedSince) this.sql.exec('UPDATE lines SET shut = ? WHERE n = ?', how === 'open' ? null : how, n);
    for (const who of gone) while (this.#erase(who).more) { /* one page at a time */ }
    this.ctx.storage.kv.put('last', Math.max(this.#last, highest ?? 0));
    this.sql.exec('DELETE FROM here');
  }
}
