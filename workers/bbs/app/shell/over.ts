// follows: owner, need
// The end of a session. The page starts again, so nothing of the member stays on the screen or in its memory. The page that comes next says what happened, and names nobody.
import type { Me } from '../../src/shapes/sign';
import type { Last } from '../kit/types';
import { lastWords } from './rules';
import { S } from './state';
import { lastOf } from './typed';

/** What the next page tells. `messages`: how many left this device with the session. `words`: what became of the last words typed. `suspended`: the reason and the end of a suspension. */
export interface Note { readonly over: true; readonly messages: number; readonly words: Last; readonly suspended?: Me['suspended']; readonly lang?: Me['lang'] }

let note: Note | null = null;
/** What the page before this one left to say. It leaves the history of this tab at the first reading, so a reload says nothing more. */
export function noteOfEnd(): Note | null {
  const got = history.state as Note | null;
  if (got?.over === true) { note = got; history.replaceState(null, ''); }
  return note;
}
/** What became of the last words of all the windows, asked while they are open. Words that the board did not take within two seconds are lost. */
export function lastOfAll(): Promise<Last> {
  const all = Promise.all(S.windows.map((o) => lastOf(o).catch((): Last => 'lost')));
  return Promise.race([all.then(lastWords), new Promise<Last>((ok) => { setTimeout(ok, 2_000, 'lost'); })]);
}
