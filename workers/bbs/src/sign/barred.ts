// follows: vault, need
// The operator shut an address out. Its prints lead to a number that nobody has, so the address stays shut after the account is gone, and nothing says whose it was.
import { ask } from '#hub-core/door/private';
import { indexOf } from '#hub-core/vault/person';
import { BOARD, patient } from '../ask';
import type { Num } from '../shapes/base';

type Env = Cloudflare.Env;
/** The number of a shut address. `newPerson` never gives it, and no object is made for it. */
export const BARRED: Num = `p_${'0'.repeat(32)}`;

/** Moves each print from one number to another. It bears being called again. Throws « try again » when a print did not follow. */
async function move(env: Env, prints: readonly string[], was: Num, now: Num): Promise<void> {
  const index = indexOf(env.PRINTS, BOARD);
  for (const print of prints) {
    await ask(async () => index(print).leave(was), patient(5), 'prints');
    const who = await ask(async () => index(print).claim(now), patient(5), 'prints');
    if (who !== now) throw new Error('somebody else took this print meanwhile');
  }
}
export const shut = (env: Env, prints: readonly string[], num: Num): Promise<void> => move(env, prints, num, BARRED);
/** While the member is still here: their address leads to them again. */
export const open = (env: Env, prints: readonly string[], num: Num): Promise<void> => move(env, prints, BARRED, num);
/** Once the member is gone: the address can join again, as somebody new. `prints` is what `Person.bar` gave. */
export async function unbar(env: Env, prints: readonly string[]): Promise<void> {
  const index = indexOf(env.PRINTS, BOARD);
  for (const print of prints) await ask(async () => index(print).leave(BARRED), patient(5), 'prints');
}
