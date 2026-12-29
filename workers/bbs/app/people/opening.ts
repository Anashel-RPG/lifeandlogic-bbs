// follows: rule
// A window that needs one answer of the board before it can be drawn, such as a form. No page and no network here.

export interface Opening {
  /** Asks, unless the window is drawn or its question is on its way. « Try Again » is this. */
  readonly load: () => Promise<void>;
  /** A word of the page. When the connection is back, a window that is not drawn yet asks by itself. */
  readonly heard: (word: string, there: boolean) => Promise<void>;
}
interface Steps<T> { readonly signal: AbortSignal; readonly ask: () => Promise<T>; readonly draw: (got: T) => void | Promise<void>; readonly sorry: (error: unknown) => void }
/** `draw` runs once, so what a person types afterwards is never drawn over. `sorry` says in the window that there is no answer, with « Try Again ».
 *  `signal`: a window that closed meanwhile, or that shows something else now, is left alone. */
export function opening<T>({ signal, ask, draw, sorry }: Steps<T>): Opening {
  let drawn = false, asking = false;
  async function load(): Promise<void> {
    if (drawn || asking) return;
    asking = true;
    let got: T;
    try { got = await ask(); } catch (e) { if (!signal.aborted) sorry(e); return; } finally { asking = false; }
    if (signal.aborted) return;
    drawn = true;
    await draw(got);
  }
  return { load, async heard(word, there) { if (word === 'online' && there) await load(); } };
}
