// follows: shape, simple
import { failed, type Fields } from '#hub-core/log';

/** One change to an object's tables. It only adds, and its text never changes once a release has it. */
export interface Step { name: string; sql: string }

/** For a class that had tables before it had a list: looks at an old object, once, and says how many steps it already has. */
export type Already = (sql: SqlStorage) => number;

/** `upTo` is the name of the last step to run, for a load of an older copy. `about` says whose object it is, in the line of a failure. */
export interface StepOptions { already?: Already | undefined; upTo?: string | undefined; about?: Fields }

/**
 * Runs the steps this object has not run yet, in order, each in one transaction with its name.
 * Called first thing in the constructor and nowhere else, so no request ever meets a half-changed table. Returns how many ran.
 */
export function runSteps(storage: DurableObjectStorage, steps: readonly Step[], { already, upTo, about }: StepOptions = {}): number {
  let at = upTo;
  try {
    const last = upTo === undefined ? steps.length : steps.findIndex((s) => s.name === upTo) + 1;
    if (upTo !== undefined && !last) throw new Error(`no step of the code is called « ${upTo} »`);
    const known = storage.kv.get<string[]>('steps');
    const done = known ?? steps.slice(0, already?.(storage.sql) ?? 0).map((s) => s.name);
    const wrong = done.findIndex((name, i) => i < steps.length && steps[i]!.name !== name);
    if (wrong >= 0) {
      at = done[wrong];
      throw new Error(`step ${wrong + 1} ran here as « ${at} » and the code calls it « ${steps[wrong]!.name} »`);
    }
    if (!known) storage.kv.put('steps', done);

    const todo = steps.slice(done.length, last);
    for (const step of todo) {
      at = step.name;
      storage.transactionSync(() => {
        storage.sql.exec(step.sql);
        done.push(step.name);
        storage.kv.put('steps', done);
      });
    }
    if (todo.length) storage.sql.exec('PRAGMA optimize'); // the maker asks for it after a new index
    return todo.length;
  } catch (e) {
    failed('STEP_FAILED', e, { ...about, kind: at });
    throw e;
  }
}
