// follows: owner, queue
// The invitations to a room, the private rooms where this member has a place, and the lines that a session opened in a room or in a conference.
import { isRefusal, Refused, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { CONFERENCE, conferenceAt, roomAt } from '../ask';
import type { Part } from '../inside';
import { PersonMail } from '../mail/person';
import type { Num, PersonRef } from '../shapes/base';
import type { Invitation } from '../shapes/chat';
import { KEPT, PATIENCE } from './rule';
import { invitationLetter } from './words';

const TABLES: Step = {
  name: 'chat',
  sql: `CREATE TABLE invitations (id TEXT PRIMARY KEY, room TEXT NOT NULL, name TEXT NOT NULL, by TEXT NOT NULL, by_name TEXT NOT NULL, at INTEGER NOT NULL,
      state TEXT NOT NULL, letter INTEGER) WITHOUT ROWID;
    CREATE INDEX invitations_at ON invitations (at);
    CREATE TABLE chats (room TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE talks (room TEXT NOT NULL, session TEXT NOT NULL, PRIMARY KEY (room, session)) WITHOUT ROWID`,
};
interface Row extends Record<string, SqlStorageValue> { id: string; room: string; name: string; by: string; by_name: string; at: number; state: 'open' | 'yes' | 'no'; letter: number | null }
const shown = ({ id, room, name, by, by_name, at }: Row): Invitation => ({ id, room, name, from: { id: by, name: by_name }, at });
const DROP = 500;

export abstract class PersonChat extends PersonMail {
  static override readonly STEPS: readonly Step[] = [...PersonMail.STEPS, TABLES];

  protected override jobs(): Readonly<Record<string, Job>> { return { ...super.jobs(), invitations: { seconds: 20, run: () => this.#letters() } }; }
  protected override owes(): Readonly<Record<string, Handler>> {
    return {
      ...super.owes(),
      'chat:join': async ({ target }) => { await this.#joined(target); },
      // The target is « r-1234 » or « c-1234 » for every session, or « r-1234/print » for one.
      'chat:close': async ({ target }) => {
        const [place = '', session = null] = target.split('/');
        this.#heard(CONFERENCE.test(place) ? await conferenceAt(this.env, place).close(place, this.num, session) : await roomAt(this.env, place).close(place, this.num, session));
      },
    };
  }
  /** « Not found » is an answer: the room is over. Anything else is tried again. */
  #heard(answer: true | Refusal): boolean {
    if (isRefusal(answer) && answer.refused !== 'NOT_FOUND') throw new Refused(answer.refused, answer.why);
    return answer === true;
  }

  // ── What a door asks before it writes in a room ──

  /** Whether this session may still speak here. Asked just before a room is written, and once more when a line is open: a suspension can come between the gate and the room. */
  speaks(num: Num, session: string): true | Refusal {
    return this.bindTo(num) ?? (!this.sessions.read(session) ? refuse('SIGN_IN') : this.facts?.standing === 'member' ? true : refuse('CLOSED'));
  }
  /** The same, before this member writes in a room. The room is written here first. */
  talks(num: Num, room: string, session: string): true | Refusal {
    const no = this.speaks(num, session); if (isRefusal(no)) return no;
    this.write(() => this.trace('room', room));
    return true;
  }
  /** This member goes in a room with a line that lives as long as this session. `unseen`: they do not show when they are online. */
  enters(num: Num, room: string, session: string): { readonly unseen: boolean } | Refusal {
    const no = this.speaks(num, session); if (isRefusal(no)) return no;
    this.write(() => { this.trace('room', room); this.#listens(room, session); });
    return { unseen: !this.settings.online };
  }
  /** This session opened a line of a conference, and the line ends with it, as those of the rooms do. Written once for each session, however often the page comes back. */
  listens(num: Num, conference: string, session: string): true | Refusal {
    const no = this.speaks(num, session); if (isRefusal(no)) return no;
    const [had] = this.sql.exec('SELECT 1 FROM talks WHERE room = ? AND session = ?', conference, session).toArray();
    if (!had) this.write(() => this.#listens(conference, session));
    return true;
  }
  #listens(place: string, session: string): void {
    this.sql.exec('DELETE FROM talks WHERE session NOT IN (SELECT id FROM sessions)');
    this.sql.exec('INSERT OR IGNORE INTO talks (room, session) VALUES (?, ?)', place, session);
  }
  /** This member has a place in a private room, because they make it. */
  makes(num: Num, room: string, hidden: boolean): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    this.write(() => { this.trace('room', room); if (hidden) this.#place(room); });
    return true;
  }
  #place(room: string): void { this.sql.exec('INSERT OR IGNORE INTO chats (room, at) VALUES (?, ?)', room, Date.now()); }
  /** The private rooms where this member has a place, the newest first. */
  chats(num: Num): readonly string[] | Refusal {
    return this.bindTo(num) ?? this.sql.exec<{ room: string }>('SELECT room FROM chats ORDER BY at DESC, room LIMIT 200').toArray().map(({ room }) => room);
  }
  /** They gave their place back, or the room is over. */
  quits(num: Num, room: string): true | Refusal { return this.bindTo(num) ?? (this.write(() => this.sql.exec('DELETE FROM chats WHERE room = ?', room)), true); }

  /**
   * Whether this member can be invited: they are available for chat, and they show when they are online. Everybody can read both on their profile.
   * Somebody they blocked hears the same answer as anybody else. The room is written here first, because it will hold this member's number.
   */
  invitable(num: Num, from: Num, room: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (this.facts?.standing !== 'member') return refuse('NOT_FOUND');
    const profile = this.profile(num, from); if (isRefusal(profile)) return profile;
    if (!profile.chat || profile.online === null) return refuse('CHANGED', 'closed');
    this.write(() => this.trace('room', room));
    return true;
  }

  // ── Invitations ──

  /** Somebody invites this member. The one who invites hears the same answer when this member blocked them. */
  asked(num: Num, invitation: Invitation): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const { id, room, name, from, at } = invitation, now = Date.now();
    if (!from.id || this.blocks(from.id) || this.#one(id)) return true;
    const [waits] = this.sql.exec<{ id: string }>("SELECT id FROM invitations WHERE room = ? AND by = ? AND state = 'open'", room, from.id);
    if (!waits) {
      // Nobody is looking: the MailBox has it at once. A page that shows it and gets no answer has two minutes.
      const letter = this.ctx.getWebSockets().length ? now + PATIENCE : now;
      this.wakeFor('invitations', letter);
      this.write(() => {
        this.trace('room', room);
        this.trace('person', from.id!);
        this.sql.exec("INSERT INTO invitations (id, room, name, by, by_name, at, state, letter) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)", id, room, name, from.id, from.name, at, letter);
      });
    }
    this.says({ say: 'invited', id: waits?.id ?? id });
    return true;
  }
  #one(id: string): Row | undefined { return this.sql.exec<Row>('SELECT * FROM invitations WHERE id = ?', id).toArray()[0]; }
  /** Those that wait for an answer, the newest first. */
  invitations(num: Num): readonly Invitation[] | Refusal {
    return this.bindTo(num) ?? this.sql.exec<Row>("SELECT * FROM invitations WHERE state = 'open' AND at > ? ORDER BY at DESC, id LIMIT 200", Date.now() - KEPT).toArray().map(shown);
  }
  /** Yes gives the room, or null when it is over. No is written here, and the room hears nothing. The same answer twice changes nothing. */
  async answer(num: Num, id: string, yes: boolean): Promise<{ room: string | null } | Refusal> {
    const no = this.bindTo(num); if (no) return no;
    const row = this.#one(id), state = yes ? 'yes' : 'no'; if (!row) return refuse('NOT_FOUND');
    if (row.state !== 'open' && row.state !== state) return refuse('CHANGED', 'changed');
    if (row.state === 'open') {
      this.write(() => {
        this.sql.exec('UPDATE invitations SET state = ?, letter = NULL WHERE id = ?', state, id);
        if (yes) { this.#place(row.room); this.owe('chat:join', row.room, id); }
      });
      this.says({ say: 'invited', id });
    }
    return { room: yes && await this.#joined(row.room) ? row.room : null };
  }
  async #joined(room: string): Promise<boolean> {
    const there = this.#heard(await roomAt(this.env, room).join(room, this.ref));
    // A page that read its list before the room had heard the yes took the row out. It comes back here.
    this.write(() => { if (there) this.#place(room); else this.sql.exec('DELETE FROM chats WHERE room = ?', room); });
    return there;
  }
  /** What this member answered, for the letter that carries the invitation. */
  protected override answerTo(of: { readonly kind: 'date' | 'room'; readonly id: string }): 'yes' | 'no' | 'maybe' | null {
    if (of.kind !== 'room') return super.answerTo(of);
    const state = this.#one(of.id)?.state;
    return state === 'yes' || state === 'no' ? state : null;
  }
  /** Lays the letters that are due, and forgets the invitations of more than 30 days. */
  #letters(): number | null {
    const now = Date.now();
    for (const row of this.sql.exec<Row>("SELECT * FROM invitations WHERE letter <= ? AND state = 'open' LIMIT 100", now).toArray()) {
      const { subject, body } = invitationLetter(this.facts?.lang ?? 'en', { room: row.name, days: KEPT / 86_400_000 });
      const laid = this.receive(this.num, {
        id: `invited-${row.id}`, from: { id: row.by, name: row.by_name },
        to: [{ kind: 'person', id: this.num, name: this.ref.name }], cc: [], subject, body, files: [], parent: null, priority: 'normal', at: row.at,
        invitation: { kind: 'room', id: row.id },
      });
      if (isRefusal(laid)) throw new Refused(laid.refused, laid.why);
      this.write(() => this.sql.exec('UPDATE invitations SET letter = NULL WHERE id = ?', row.id));
    }
    this.write(() => this.sql.exec('DELETE FROM invitations WHERE at <= ?', now - KEPT));
    const { due, end } = this.sql.exec<{ due: number | null; end: number | null }>('SELECT MIN(letter) AS due, MIN(at) AS end FROM invitations').one();
    return end === null ? null : Math.max(now + 1000, Math.min(due ?? Infinity, end + KEPT));
  }

  // ── What ends ──

  /** A session ended, or all of them. The rooms and the conferences close its lines: a device that is signed out hears nothing more. */
  protected override ended(session: string | null): void {
    super.ended(session);
    const ending = this.sql.exec<{ room: string }>('DELETE FROM talks WHERE ? IS NULL OR session = ? RETURNING room', session, session).toArray();
    for (const room of new Set(ending.map((one) => one.room))) this.owe('chat:close', session === null ? room : `${room}/${session}`, '');
  }
  /** The conferences that have not closed the lines of this member yet. The end of an account visits them, because what is owed stops with it. */
  protected closing(): readonly string[] {
    return this.sql.exec<{ target: string }>("SELECT target FROM owed WHERE kind = 'chat:close'").toArray().map(({ target }) => target.split('/', 1)[0]!).filter((place) => CONFERENCE.test(place));
  }
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    return { ...super.parts(), invitations: (next) => {
      const rows = this.sql.exec<Row>('SELECT * FROM invitations WHERE id > ? ORDER BY id LIMIT 500', next ?? '').toArray();
      return Promise.resolve({ rows: rows.map((row) => ({ kind: 'invitation', value: shown(row) })), files: [], next: rows.length === 500 ? rows.at(-1)!.id : null });
    } };
  }
  protected override drops(who: Num): { gone: number; more: boolean } {
    const below = super.drops(who), mine = this.sql.exec('DELETE FROM invitations WHERE id IN (SELECT id FROM invitations WHERE by = ? LIMIT ?) RETURNING 1', who, DROP).toArray().length;
    return { gone: below.gone + mine, more: below.more || mine === DROP };
  }
}
