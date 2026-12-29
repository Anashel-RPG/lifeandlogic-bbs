// follows: owner, queue, need
// Objects that extend Kept share nightly copies, an outbox for work they owe and one way to write changes.
import type { Step } from '#hub-core/steps';
import type { Job } from '#hub-core/object/base';
import { CopiedObject, type Opening } from '#hub-core/object/copy';
import { addOwed, OWED, outbox, tryAgain, type Handler } from '#hub-core/outbox';
import { watched } from './ops/signs';

export abstract class Kept extends CopiedObject {
  /** From the first day to now. A class writes `[...Kept.STEPS, …its own]`, and a released step never changes. */
  static override readonly STEPS: readonly Step[] = [OWED];
  protected get sql(): SqlStorage { return this.ctx.storage.sql; }
  protected override copies(): R2Bucket { return this.env.COPIES; }
  /** After a copy came back. Each class erases again the people of `after.erased`, starts above `after.highest`, and builds its indexes again. */
  protected override opening(_after: Opening): void { /* nothing of its own here */ }

  /** The kinds of work that this object owes to others, each with who serves it. */
  protected owes(): Readonly<Record<string, Handler>> { return {}; }
  /** A copy that fails, or work that is late, is told to the Watch once, and once more when all is well. */
  protected override jobs(): Readonly<Record<string, Job>> {
    return watched(this.ctx, this.env, this.constructor.name, { ...super.jobs(), outbox: outbox(this.sql, this.owes()) });
  }

  /** One change: the copy of the night is asked for, and all of it is kept or nothing. No wait inside. */
  protected write<T>(work: () => T): T {
    this.changed();
    return this.ctx.storage.transactionSync(work);
  }
  /** Work for another object or for a vendor, in the same change as what asks for it. The same three words twice are one piece of work. `atOnce`: also when an earlier try was put off. */
  protected owe(kind: string, target: string, ref: string, atOnce = false): void {
    this.wakeFor('outbox');
    addOwed(this.sql, kind, target, ref);
    if (atOnce) tryAgain(this.sql, kind, target);
  }
}
