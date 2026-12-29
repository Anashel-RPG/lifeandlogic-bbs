// follows: owner, home, vault
import { Refused } from '#hub-core/door/refusal';

// Letters, digits, « _ » and « - ». An address, a person's name and the separator do not pass.
const PART = /^[\w-]{1,64}$/;
// What a forgotten variable looks like once it is inside a name. Two owners would then share one object.
const FORGOTTEN = /^(undefined|null|NaN)$/;
const good = (part: unknown): boolean => typeof part === 'string' && PART.test(part) && !FORGOTTEN.test(part);
// Past 1,024 bytes the platform no longer tells an object its name.
const MOST = 1024;

/** The name of an object: the account first, then what it is. A part that is empty or badly formed is answered like something that does not exist. */
export function nameOf(account: string, ...parts: readonly string[]): string {
  const all = [account, ...parts], name = all.join(':');
  if (!all.every(good) || name.length > MOST) throw new Refused('NOT_FOUND');
  return name;
}

/** The account that an object belongs to, read in its own name. */
export const accountOf = (name: string | undefined): string | undefined => name?.split(':', 1)[0] || undefined;
