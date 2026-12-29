// follows: simple
// The letter keys: one letter with no Ctrl and no ⌘, never while somebody types, and off when the person says so.
const NAME = 'bbs.letters';
let on = ((): boolean => { try { return localStorage.getItem(NAME) !== 'off'; } catch { return true; } })();
export const lettersOn = (): boolean => on;
export function keepLetters(yes: boolean): void {
  on = yes;
  try { if (yes) localStorage.removeItem(NAME); else localStorage.setItem(NAME, 'off'); } catch { /* it holds until the page closes */ }
}
/** A field, a choice, a list that finds by letters, a player: they keep every key. */
const TAKES = 'input,textarea,select,[contenteditable]:not([contenteditable=false]),video,audio,dialog,'
  + '[role=textbox],[role=combobox],[role=menu],[role=menubar],[role=menuitem],[role=slider],[role=spinbutton]';
export const typesIn = (node: Element | null): boolean => !!node?.closest(TAKES);
