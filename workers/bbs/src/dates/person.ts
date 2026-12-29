// follows: owner, queue, need
// The calendar of a member: the dates that they made, with the guests, and those where they are invited. A date is kept whole on each side, and the author's object tells the others.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { personAt } from '../ask';
import { take, type Level } from '../bucket';
import { PersonChat } from '../chat/person';
import type { Part } from '../inside';
import type { Num, PersonRef } from '../shapes/base';
import type { Answer, DateRow } from '../shapes/dates';
import type { Glance } from '../sign/person';
import { DAY, todayIn } from './clock';
import { boundsOf, COLUMNS, differs, FIELDS_SQL, inPeriod, MOST, placeOf, valuesOf, whatOf, type Period, type What, type WhatRow } from './rows';
import { letterOf, type News } from './words';

/** `home` is the number of the author, my own for a date that I made. `leaves`: when the guest will hear of it. Null: nothing waits. `told`: they heard of it once. */
const MINE: Step[] = [
  { name: 'dates', sql: `CREATE TABLE dates (id TEXT PRIMARY KEY, home TEXT NOT NULL, name TEXT NOT NULL, answer TEXT NOT NULL, ${FIELDS_SQL}) WITHOUT ROWID;
    CREATE INDEX dates_starts ON dates (starts, id) WHERE answer = 'yes'; CREATE INDEX dates_home ON dates (home)` },
  { name: 'guests', sql: `CREATE TABLE guests (date TEXT NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL, answer TEXT NOT NULL, told INTEGER NOT NULL, leaves INTEGER,
      PRIMARY KEY (date, who)) WITHOUT ROWID;
    CREATE INDEX guests_who ON guests (who); CREATE INDEX guests_leaves ON guests (leaves) WHERE leaves IS NOT NULL` },
];
type Kept = WhatRow & { id: string; home: string; name: string; answer: Answer };
type Guest = { date: string; who: string; name: string; answer: Answer; told: number; leaves: number | null };
const PACE = 'dates-pace', NEVER = { starts: -8e15, id: '' };

export abstract class PersonDates extends PersonChat {
  static override readonly STEPS: readonly Step[] = [...PersonChat.STEPS, ...MINE];

  #date(id: string): Kept | undefined { return this.sql.exec<Kept>('SELECT * FROM dates WHERE id = ?', id).toArray()[0]; }
  #guests(id: string): Guest[] { return this.sql.exec<Guest>('SELECT * FROM guests WHERE date = ? ORDER BY name, who', id).toArray(); }
  #lay(id: string, home: Num, name: string, answer: Answer, what: What): void {
    this.sql.exec(`INSERT OR REPLACE INTO dates (id, home, name, answer, ${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, home, name, answer, ...valuesOf(what));
  }
  #view(d: Kept): DateRow {
    const mine = d.home === this.num, guests = mine ? this.#guests(d.id).map((g) => ({ who: { id: g.who, name: g.name }, answer: g.answer })) : [{ who: this.ref, answer: d.answer }];
    return { ...whatOf(d), id: d.id, by: mine ? this.ref : { id: d.home, name: d.name }, mine, answer: d.answer, guests, conference: null };
  }

  /** The dates that I made and those I said yes to, in their order. One more than a page, so that the door knows whether something is left. */
  dates(num: Num, period: Period): readonly DateRow[] | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const [least, most] = boundsOf(period), { starts, id } = period.after ?? NEVER, found: DateRow[] = [];
    for (const d of this.sql.exec<Kept>("SELECT * FROM dates WHERE answer = 'yes' AND starts >= ? AND starts < ? AND (starts, id) > (?, ?) ORDER BY starts, id", least, most, starts, id)) {
      if (inPeriod(d, period)) found.push(this.#view(d));
      if (found.length > MOST.page) break;
    }
    return found;
  }
  dateOf(num: Num, id: string): DateRow | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const d = this.#date(id);
    return d ? this.#view(d) : refuse('NOT_FOUND');
  }
  /** The guests of a date of mine, so that a door asks the names of the new ones only. */
  guestsOf(num: Num, id: string): readonly PersonRef[] | Refusal { return this.bindTo(num) ?? this.#guests(id).map(({ who, name }) => ({ id: who, name })); }

  /** Asked by a door before it writes a date of mine in a shared calendar: the trace is there first, and it gives my name of today. */
  goesTo(num: Num, conference: string): PersonRef | Refusal { return this.bindTo(num) ?? this.write(() => { this.trace('conference', conference); return this.ref; }); }

  /** Made or changed. The same one twice changes nothing and tells nobody. `guests` is the whole list. */
  setDate(num: Num, id: string, what: What, guests: readonly PersonRef[]): DateRow | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const was = this.#date(id), { home } = placeOf(id);
    if (was && was.home !== num) return refuse('CLOSED', 'who');
    if (!was && home) return refuse('NOT_FOUND');
    if (!was && this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM dates WHERE home = ?', num).one().n >= MOST.mine) return refuse('CLOSED', 'full');
    return this.write(() => {
      const before = this.#guests(id), asked = new Map(guests.flatMap((g) => (g.id && g.id !== num ? [[g.id, g.name] as const] : []))), changed = was !== undefined && differs(was, what);
      this.#lay(id, num, '', 'yes', what);
      for (const g of before) if (!asked.has(g.who)) this.#without(g);
      for (const g of before) if (changed && asked.has(g.who)) this.#later(id, g.who, g.leaves);
      for (const [who, name] of asked) if (!before.some((g) => g.who === who)) {
        this.trace('person', who);
        this.sql.exec("INSERT INTO guests (date, who, name, answer, told, leaves) VALUES (?, ?, ?, 'waiting', 0, NULL)", id, who, name);
        this.#later(id, who, null, true);
      }
      this.says({ say: 'dates' });
      return this.#view(this.#date(id)!);
    });
  }
  /** The author cancels. The guests who had heard of it are told. */
  dropDate(num: Num, id: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const d = this.#date(id);
    if (!d) return refuse('NOT_FOUND');
    if (d.home !== num) return refuse('CLOSED', 'who');
    return this.write(() => {
      for (const g of this.#guests(id)) this.#without(g);
      this.sql.exec('DELETE FROM dates WHERE id = ?', id);
      this.says({ say: 'dates' });
      return true;
    });
  }
  /** I answer an invitation, and I may change my mind. */
  answerDate(num: Num, id: string, answer: Exclude<Answer, 'waiting'>): DateRow | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const d = this.#date(id);
    if (!d) return refuse('NOT_FOUND');
    if (d.home === num) return refuse('CLOSED', 'who');
    if (d.answer !== answer) this.write(() => {
      this.sql.exec('UPDATE dates SET answer = ? WHERE id = ?', answer, id);
      this.owe('dates:answer', id, '');
      this.says({ say: 'dates' });
    });
    return this.#view(this.#date(id)!);
  }

  /** An invitation, or a change of a date where this member is invited. Null: the date is cancelled. The same news twice is one letter. */
  invited(num: Num, id: string, date: DateRow | null): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const { home } = placeOf(id), was = this.#date(id);
    if (!home || home === num || (date ? was !== undefined && !differs(was, date) : !was)) return true;
    try { return this.#hear(id, home, was, date); } catch (e) { failed('JOB_FAILED', e, { owner: num, kind: 'dates' }); return refuse('TRY_AGAIN'); }
  }
  /** The date and its letter are kept together, or neither is. */
  #hear(id: string, home: Num, was: Kept | undefined, date: DateRow | null): true {
    return this.write(() => {
      this.trace('person', home); // the author has my number, whether I hear of the date or not
      const closed = this.blocks(home);
      // From somebody blocked, the end of a date that I had is all that is written.
      if (closed && (!was || date)) return true;
      if (!date) this.sql.exec('DELETE FROM dates WHERE id = ?', id);
      else this.#lay(id, home, date.by.name, was?.answer ?? 'waiting', date);
      const about = date ?? { ...this.#view(was!), id };
      if (!closed && about.ends + DAY > Date.now() && (date || was!.answer !== 'no')) this.#write(date ? (was ? 'changed' : 'invited') : 'cancelled', id, about, was?.answer ?? 'waiting');
      this.says({ say: 'dates' });
      return true;
    });
  }
  #write(news: News, id: string, date: DateRow, answer: Answer): void {
    const facts = this.facts, { subject, body } = letterOf(news, date, answer, { lang: facts?.lang ?? 'en', zone: facts?.zone || 'UTC' });
    const kept = this.receive(this.num, {
      id: crypto.randomUUID(), from: date.by, to: [{ kind: 'person', id: this.num, name: this.ref.name }], cc: [], subject, body, files: [], parent: null, priority: 'normal', at: Date.now(),
      ...(news === 'cancelled' ? {} : { invitation: { kind: 'date' as const, id } }),
    });
    if (isRefusal(kept)) throw new Error('the letter of a date was not kept'); // the whole change is undone, and the author's object tries again
  }
  /** What a guest answered to a date of this member. A guest who is no longer invited is not heard. */
  answered(num: Num, id: string, who: PersonRef, answer: Answer): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    return this.write(() => {
      if (this.sql.exec('UPDATE guests SET answer = ?, name = ? WHERE date = ? AND who = ?', answer, who.name, id, who.id).rowsWritten) this.says({ say: 'dates' });
      return true;
    });
  }

  /** The guest hears now, or when the pace allows it. What waited already keeps its turn. */
  #later(date: string, who: string, waits: number | null, stranger = false): void {
    if (waits !== null) return;
    const wait = this.#wait(stranger);
    if (wait) this.wakeFor('dates', Date.now() + wait);
    else this.#tell(date, who);
    this.sql.exec('UPDATE guests SET leaves = ?, told = MAX(told, ?) WHERE date = ? AND who = ?', wait ? Date.now() + wait : null, wait ? 0 : 1, date, who);
  }
  #tell(date: string, who: string): void { this.owe('dates:tell', `${date}/${who}`, ''); }
  #without({ date, who, told }: Guest): void {
    this.sql.exec('DELETE FROM guests WHERE date = ? AND who = ?', date, who);
    if (told) this.#tell(date, who);
  }
  /** The pace of the messages holds for invitations too. In their first week, a member invites as many new people in a day as they may write to. */
  #wait(stranger: boolean): number {
    const { posts, correspondents } = this.env.LIMITS, now = Date.now(), age = now - (this.facts?.joined ?? now), young = stranger && age < 7 * DAY;
    const limit = young ? { burst: correspondents, seconds: 86_400 / correspondents } : age < DAY ? posts.first : posts.after;
    const levels = this.ctx.storage.kv.get<Record<string, Level>>(PACE) ?? {}, name = young ? 'new' : 'all', { level, wait } = take(levels[name] ?? null, limit, now);
    this.ctx.storage.kv.put(PACE, { ...levels, [name]: level });
    return wait;
  }

  protected override jobs(): Readonly<Record<string, Job>> {
    return { ...super.jobs(), dates: { seconds: 20, run: () => this.write(() => {
      for (const g of this.sql.exec<Guest>('SELECT * FROM guests WHERE leaves <= ? ORDER BY leaves LIMIT 200', Date.now()).toArray()) {
        this.#tell(g.date, g.who);
        this.sql.exec('UPDATE guests SET leaves = NULL, told = 1 WHERE date = ? AND who = ?', g.date, g.who);
      }
      return this.sql.exec<{ next: number | null }>('SELECT MIN(leaves) AS next FROM guests WHERE leaves IS NOT NULL').one().next;
    }) } };
  }
  protected override owes(): Readonly<Record<string, Handler>> {
    return {
      ...super.owes(),
      'dates:tell': async ({ target }) => {
        const [date = '', who = ''] = target.split('/'), d = this.#date(date), invited = d && this.#guests(date).some((g) => g.who === who);
        const heard = await personAt(this.env, who).invited(who, `${date}.${this.num}`, invited ? { ...this.#view(d), mine: false, answer: 'waiting', guests: [] } : null);
        if (!isRefusal(heard)) return;
        if (heard.refused !== 'NOT_FOUND') throw new Error('the guest did not hear of the date');
        this.write(() => { this.sql.exec('DELETE FROM guests WHERE who = ?', who); this.says({ say: 'dates' }); }); // their account is gone
      },
      'dates:answer': async ({ target }) => {
        const d = this.#date(target);
        if (!d) return;
        const heard = await personAt(this.env, d.home).answered(d.home, placeOf(target).bare, this.ref, d.answer);
        if (isRefusal(heard) && heard.refused !== 'NOT_FOUND') throw new Error('the author did not hear the answer');
      },
    };
  }

  /** For the letter that carries the invitation. */
  protected override answerTo(invitation: { readonly kind: 'date' | 'room'; readonly id: string }): 'yes' | 'no' | 'maybe' | null {
    if (invitation.kind !== 'date') return super.answerTo(invitation);
    const answer = this.#date(invitation.id)?.answer;
    return answer && answer !== 'waiting' ? answer : null;
  }
  protected override glance(): Glance {
    const { day, from, to } = todayIn(Date.now(), this.facts?.zone || 'UTC'), noon = Date.parse(`${day}T12:00:00Z`);
    const { today } = this.sql.exec<{ today: number }>(`SELECT COUNT(*) AS today FROM dates WHERE answer = 'yes' AND starts > ? AND starts < ?
      AND CASE WHEN day IS NULL THEN starts < ? AND (ends > ? OR starts >= ?) ELSE starts < ? AND ends > ? END`, from - (MOST.days + 1) * DAY, to + DAY, to, from, from, noon, noon).one();
    return { ...super.glance(), today };
  }
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    return { ...super.parts(), dates: async (next) => {
      const found = this.sql.exec<Kept>('SELECT * FROM dates WHERE id > ? ORDER BY id LIMIT 200', next ?? '').toArray();
      return { rows: found.map((d) => ({ kind: 'date', value: this.#view(d) })), files: [], next: found.length === 200 ? found[199]!.id : null };
    } };
  }
  /** The dates of somebody who left go with them, and they leave my lists of guests. */
  protected override drops(who: Num): { gone: number; more: boolean } {
    const above = super.drops(who);
    if (who === this.num) return above;
    const gone = this.sql.exec('SELECT 1 FROM dates WHERE home = ? UNION ALL SELECT 1 FROM guests WHERE who = ?', who, who).toArray().length;
    this.sql.exec('DELETE FROM dates WHERE home = ?', who);
    this.sql.exec('DELETE FROM guests WHERE who = ?', who);
    this.sql.exec("DELETE FROM owed WHERE kind IN ('dates:tell', 'dates:answer') AND instr(target, ?) > 0", who);
    if (gone) this.says({ say: 'dates' });
    return { gone: above.gone + gone, more: above.more };
  }
}
