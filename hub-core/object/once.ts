// follows: owner, queue
import { isRefusal, Refused } from '#hub-core/door/refusal';
import { HEADERS } from '#hub-core/page/request';
import type { Step } from '#hub-core/steps';
import { sha256 } from '#hub-core/vault/ring';

/** The step that a class adds to its own list before it uses once(). */
export const ONCE: Step = { name: 'once', sql: 'CREATE TABLE once (key TEXT PRIMARY KEY, at INTEGER NOT NULL, answer TEXT NOT NULL) WITHOUT ROWID; CREATE INDEX once_at ON once (at)' };

/**
 * Applies a change once for its key, in one write with the key. The second time it changes nothing and gives the first answer again.
 * A change that throws, or that answers with a refusal, is undone whole and leaves no key: the next try may pass.
 */
export function once<T>(storage: DurableObjectStorage, key: string, change: () => T): { answer: T; again: boolean } {
  if (!key || key.length > 200) throw new RangeError('the key of a change has between 1 and 200 characters');
  const undo = new Error('refused'), refused: T[] = [];
  try {
    return storage.transactionSync(() => {
      const [row] = storage.sql.exec<{ answer: string }>('SELECT answer FROM once WHERE key = ?', key);
      if (row) return { answer: JSON.parse(row.answer) as T, again: true };
      const answer = change();
      if (typeof (answer as { then?: unknown } | null | undefined)?.then === 'function') { // the answer of another object is one too, and it is no instance of Promise
        Promise.resolve(answer).catch(() => undefined);
        throw new TypeError('a change is made in one stretch: what it does after a wait would be outside its write');
      }
      if (isRefusal(answer)) { refused.push(answer); throw undo; }
      const text = JSON.stringify(answer ?? null);
      storage.sql.exec('INSERT INTO once (key, at, answer) VALUES (?, ?, ?)', key, Date.now(), text);
      return { answer: JSON.parse(text) as T, again: false }; // the same answer both times, to the letter
    });
  } catch (e) {
    if (e === undo) return { answer: refused[0]!, again: false };
    throw e;
  }
}

const PLAIN = /^[\w.:-]{1,80}$/;
/** The key of a change: where it comes from, its kind, and its number. Two different lists never give one key, and a number of any length has one. */
export async function changeKey(from: string, ...parts: readonly string[]): Promise<string> {
  const all = [from, ...parts], key = all.join(' ');
  if (!parts.length || all.some((p) => !p)) throw new RangeError('a key says where the change comes from and its number');
  return key.length <= 200 && all.every((p) => PLAIN.test(p)) ? key : `#${await sha256(JSON.stringify(all))}`;
}

/** The id that a page or an app gives to one act, in the header x-once. The door reads it here, and hands it to the owner's object inside a key. */
export function actOf(request: Request): string {
  const act = request.headers.get(HEADERS.once) ?? '';
  if (!/^[\w-]{16,64}$/.test(act)) throw new Refused('BAD_REQUEST', HEADERS.once);
  return act;
}

/** Forgets the keys older than a date, a page at a time. It says whether some are left. */
export function forgetOnce(sql: SqlStorage, before: number, most = 1000): boolean {
  sql.exec('DELETE FROM once WHERE key IN (SELECT key FROM once WHERE at < ? ORDER BY at LIMIT ?)', before, most);
  return sql.exec('SELECT 1 FROM once WHERE at < ? LIMIT 1', before).toArray().length > 0;
}
