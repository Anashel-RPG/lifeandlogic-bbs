// follows: door, vault
// The two lists of addresses that the operator writes. A member's object keeps the print of its address, so a list is read again at each act and the address is nowhere.
import { addressOf } from '#hub-core/session/link';
import { ringOf } from '../gates';

type Env = Cloudflare.Env;
const JOB = 'listed';
export const listPrint = (env: Env, address: string): Promise<string> => ringOf(env).print(JOB, address);
/** Whether one of these lists holds this address now. A list that is missing names nobody, and so does a print that is missing. */
export async function isListed(env: Env, lists: readonly (string | undefined)[], print: string | undefined): Promise<boolean> {
  if (!print) return false;
  const ring = ringOf(env), all = lists.flatMap((list) => (list ?? '').split(',')).map((one) => addressOf(one)).filter((one) => one !== null);
  for (const address of all) if ((await ring.prints(JOB, address)).includes(print)) return true;
  return false;
}
