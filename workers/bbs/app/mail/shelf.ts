// follows: need, simple
// The drafts that this device holds, one entry for each: `bbs.draft.<member>.<draft>`. An entry leaves when the board has the text and its window is closed.
// The browser writes it before the next letter is typed, so a page that is killed loses nothing.
import type { Held } from './pen';

/** What is asked of the browser's own storage. */
export interface Shelf { readonly length: number; key(n: number): string | null; getItem(name: string): string | null; setItem(name: string, text: string): void; removeItem(name: string): void }
const at = (num: string, id = ''): string => `bbs.draft.${num}.${id}`;
/** False when the browser keeps nothing: a private window, or no room left. */
export function keepHeld(num: string, held: Held, shelf: Shelf | null = local(num)): boolean {
  if (!num || !shelf) return false;
  try { shelf.setItem(at(num, held.id), JSON.stringify(held)); return true; } catch { return false; }
}
export function dropHeld(num: string, id: string, shelf: Shelf | null = local()): void { try { shelf?.removeItem(at(num, id)); } catch { /* nothing was kept */ } }
export function heldAt(num: string, id: string, shelf: Shelf | null = local()): Held | null {
  try { const text = shelf?.getItem(at(num, id)); return text ? JSON.parse(text) as Held : null; } catch { return null; }
}
/** Every draft of this member on this device, the last written first. The ones of somebody else are never read. */
export function allHeld(num: string, shelf: Shelf | null = local()): readonly Held[] {
  if (!num || !shelf) return [];
  const names = Array.from({ length: shelf.length }, (_, i) => shelf.key(i) ?? '').filter((k) => k.startsWith(at(num)));
  return names.map((k) => heldAt(num, k.slice(at(num).length), shelf)).filter((d) => d !== null).sort((a, b) => b.at - a.at);
}
/** `num`: to write for this member. Null once the device has forgotten them, so an autosave that comes late writes nothing. */
function local(num?: string): Shelf | null {
  try { const it = (globalThis as { localStorage?: Shelf }).localStorage ?? null; return num === undefined || it?.getItem('bbs.me') === num ? it : null; } catch { return null; }
}
