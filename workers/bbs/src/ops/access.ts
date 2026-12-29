// follows: door, owner
import type { Refusal } from '#hub-core/door/refusal';
import { AccessList, rolesOf, type Hold, type Marks } from '#hub-core/session/access';
import { rowsIn } from './census';

/** Who may sit at the operator's desk. The secret `OPERATORS` names each one. */
export const ROLES = rolesOf({ operator: { rights: ['operate'], ours: true } }, 'operator');

/** The list of the operators, by the prints of their addresses. */
export class Access extends AccessList {
  protected override readonly roles = ROLES;

  /**
   * At the sign-in of an address that the secret `OPERATORS` names today, which the door has just checked. The first time, the address takes its place in the list.
   * No door of the board takes a place away: the secret decides who comes in. A place that `take` of the library removed would not come back here, because its print is known.
   */
  enter(company: string, marks: Marks): Hold | Refusal | null {
    const no = this.bindTo(company); if (no) return no;
    const known = [...marks.person, ...marks.plain].some((print) => this.ctx.storage.sql.exec('SELECT 1 FROM prints WHERE print = ?', print).toArray().length > 0);
    const own = marks.person.some((print) => this.ctx.storage.sql.exec('SELECT 1 FROM prints WHERE print = ?', print).toArray().length > 0);
    // A second address of a mailbox that is already in the list is another operator, and a blocked mailbox still shuts it: `admit` reads both.
    if (!own) this.restoreOwner(company, 'settings', marks.person, `Operator ${this.#next()}${known ? ', second address' : ''}`);
    return this.admit(company, marks);
  }
  /** How many rows it holds, for the census of the night. */
  rows(company: string): number | Refusal { return this.bindTo(company) ?? rowsIn(this.ctx.storage); }
  #next(): number { return this.ctx.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM entries').one().n + 1; }
}
