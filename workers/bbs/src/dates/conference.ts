// follows: owner, door, ceiling
// The shared calendar of a conference. Who may read there reads it, and who may approve writes in it: a date is seen by everybody at once, with nobody to approve it first.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { deskAt } from '../ask';
import { ConferenceFiles } from '../files/conference';
import type { Part, Trail } from '../inside';
import type { Num, PersonRef } from '../shapes/base';
import type { DateRow, NewDate } from '../shapes/dates';
import { COLUMNS, differs, FIELDS_SQL, MOST, valuesOf, whatOf, type What, type WhatRow } from './rows';

/** `who` is null for a date of the board itself. */
const MINE: Step[] = [{ name: 'dates', sql: `CREATE TABLE dates (id TEXT PRIMARY KEY, who TEXT, name TEXT NOT NULL, ${FIELDS_SQL}) WITHOUT ROWID; CREATE INDEX dates_who ON dates (who)` }];
type Kept = WhatRow & { id: string; who: string | null; name: string };
/** The page of a copy that begins with the dates, after the posts. */
const COPY = 'dates:';

export abstract class ConferenceDates extends ConferenceFiles {
  static override readonly STEPS: readonly Step[] = [...ConferenceFiles.STEPS, ...MINE];
  protected override owes(): Readonly<Record<string, Handler>> {
    return { ...super.owes(), 'dates:note': async ({ ref }) => {
      if (isRefusal(await deskAt(this.env).note('desk', JSON.parse(ref) as Trail))) throw new Error('the log did not take the line');
    } };
  }

  /** Nobody can open the calendar of a conference that ended, not even who wrote in it. */
  protected override ending(): void { super.ending(); this.sql.exec('DELETE FROM dates'); }

  #date(date: string): Kept | undefined { return this.sql.exec<Kept>('SELECT * FROM dates WHERE id = ?', date).toArray()[0]; }
  #view(id: string, d: Kept, who: Num | null): DateRow {
    return { ...whatOf(d), id: `${d.id}.${id}`, by: { id: d.who, name: d.name }, mine: d.who !== null && d.who === who, answer: 'yes', guests: [], conference: id };
  }
  #closed(id: string, who: Num | null, act: 'read' | 'approve' | 'remove', staff: boolean): Refusal | undefined {
    const role = this.may(id, who, act, staff);
    return isRefusal(role) ? role : undefined;
  }
  #lay(date: string, by: PersonRef, what: What): void {
    this.sql.exec(`INSERT OR REPLACE INTO dates (id, who, name, ${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, date, by.id, by.name, ...valuesOf(what));
  }
  /** What somebody does to the date of another member goes in the operator's log. */
  #note(id: string, who: Num, act: string, date: string): void {
    this.owe('dates:note', crypto.randomUUID(), JSON.stringify({ who, act, on: `${date}.${id}`, why: '', at: Date.now() } satisfies Trail));
  }

  /** The whole calendar, `MOST.shared` dates at most. The door cuts the period. */
  dates(id: string, who: Num | null, staff = false): readonly DateRow[] | Refusal {
    return this.bindTo(id) ?? this.#closed(id, who, 'read', staff) ?? this.sql.exec<Kept>('SELECT * FROM dates ORDER BY starts, id').toArray().map((d) => this.#view(id, d, who));
  }
  dateOf(id: string, who: Num | null, date: string, staff = false): DateRow | Refusal {
    const no = this.bindTo(id) ?? this.#closed(id, who, 'read', staff); if (no) return no;
    const d = this.#date(date);
    return d ? this.#view(id, d, who) : refuse('NOT_FOUND');
  }
  /** Made or changed. The date of somebody else is changed by who may remove here, and it keeps its author. */
  setDate(id: string, by: PersonRef & { readonly id: Num }, date: string, what: What, staff = false): DateRow | Refusal {
    const no = this.bindTo(id) ?? this.#closed(id, by.id, 'approve', staff); if (no) return no;
    const was = this.#date(date), theirs = was !== undefined && was.who !== by.id, may = theirs ? this.#closed(id, by.id, 'remove', staff) : undefined;
    if (may) return may;
    if (!was && this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM dates').one().n >= MOST.shared) return refuse('CLOSED', 'full');
    return this.write(() => {
      if (theirs && differs(was, what)) this.#note(id, by.id, 'date changed', date);
      this.#lay(date, theirs ? { id: was.who, name: was.name } : by, what);
      return this.#view(id, this.#date(date)!, by.id);
    });
  }
  dropDate(id: string, who: Num, date: string, staff = false): true | Refusal {
    const no = this.bindTo(id) ?? this.#closed(id, who, 'read', staff); if (no) return no;
    const was = this.#date(date);
    if (!was) return refuse('NOT_FOUND');
    const theirs = was.who !== who, may = this.#closed(id, who, theirs ? 'remove' : 'approve', staff);
    if (may) return may;
    return this.write(() => {
      if (theirs) this.#note(id, who, 'date removed', date);
      this.sql.exec('DELETE FROM dates WHERE id = ?', date);
      return true;
    });
  }
  /** A date of the board itself, once for each id. Only our own objects call it, and no door does. */
  fix(id: string, by: PersonRef, date: NewDate): true | Refusal {
    return this.bindTo(id) ?? this.write(() => { if (!this.#date(date.id)) this.#lay(date.id, by, whatOf(date)); return true; });
  }

  override forget(id: string, who: Num): { gone: number; more: boolean } | Refusal {
    const above = super.forget(id, who);
    if (isRefusal(above)) return above;
    return this.write(() => {
      const gone = this.sql.exec('SELECT 1 FROM dates WHERE who = ?', who).toArray().length;
      this.sql.exec('DELETE FROM dates WHERE who = ?', who);
      return { gone: above.gone + gone, more: above.more };
    });
  }
  override copyFor(id: string, who: Num, next: string | null): Part | Refusal {
    const no = this.bindTo(id); if (no) return no;
    if (!next?.startsWith(COPY)) {
      const above = super.copyFor(id, who, next);
      return isRefusal(above) || above.next ? above : { ...above, next: COPY };
    }
    const found = this.sql.exec<Kept>('SELECT * FROM dates WHERE who = ? AND id > ? ORDER BY id LIMIT 200', who, next.slice(COPY.length)).toArray();
    return { rows: found.map((d) => ({ kind: 'date', value: this.#view(id, d, who) })), files: [], next: found.length === 200 ? COPY + found[199]!.id : null };
  }
}
