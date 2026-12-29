// follows: simple, owner
// The page starts again, and everything that it held in its memory goes. That is how the end of a session leaves nothing of a member behind.

const acts = new Set<Promise<unknown>>();
let gone = false;
/** An act of this page that ends the session by itself and has its own page to show next. The shell waits for it before it starts the page again. */
export function ending<T>(act: () => Promise<T>): Promise<T> {
  const one = act(), over = (): void => void acts.delete(one);
  acts.add(one);
  one.then(over, over);
  return one;
}
/** Once every one of these acts has finished, well or badly. */
export const acted = (): Promise<unknown> => Promise.allSettled([...acts]);
/** The first one that asks decides the address. `note`: what the page that comes next has to say. It stands in the history of this tab until that page has read it. */
export function startPage(address: string, note: unknown = null): void {
  if (gone) return;
  gone = true;
  history.replaceState(note, '', address);
  location.reload();
}
