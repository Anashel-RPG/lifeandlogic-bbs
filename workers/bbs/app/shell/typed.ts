// follows: release, owner
// What the person typed and that is not sent. It comes back after a reload, in the window and the field where it was, for the one who typed it. Never a password or a code.
import { first } from '#hub-core/page/files';
import { unsavedIn } from '../kit/ask';
import { onlyHere, waiting } from '../kit/offline';
import type { Last } from '../kit/types';
import { S, type Open } from './state';

type Field = HTMLInputElement | HTMLTextAreaElement;
/** Each field where somebody typed. */
const touched = new WeakSet<Element>(), NAME = 'windows', NEVER = /password|one-time-code/;
/** The number of the member who is here. Empty for a visitor. */
const here = (): string => S.hello?.me?.id ?? '';
const TEXT = /^(?:text|search|email|url|tel|number|date|time)$/;
const holds = (node: Element): node is Field => (node instanceof HTMLTextAreaElement || (node instanceof HTMLInputElement && TEXT.test(node.type)))
  && !NEVER.test(`${node.type} ${node.autocomplete}`);
const fieldsOf = (o: Open): Field[] => [...o.body.querySelectorAll('input,textarea')].filter(holds);
/** The name of a field in its window. Two fields of the same name take their rank. */
const nameOf = (field: Field, all: readonly Field[]): string => `${field.name}.${all.filter((f) => f.name === field.name).indexOf(field)}`;
/** The fields of this window where a text stands that somebody typed. */
const typedIn = (o: Open): Field[] => fieldsOf(o).filter((f) => touched.has(f) && f.value.trim() !== '');
export const isTyped = (o: Open): boolean => typedIn(o).length > 0;
/** The session ends: what became of the last words of this window. The window says it when it can. A word to search is nothing to save, and what a form saved is not lost. */
export async function lastOf(o: Open): Promise<Last> {
  if (o.drawn.last) return o.drawn.last();
  return typedIn(o).some((f) => f.type !== 'search') && (unsavedIn(o.body) ?? true) ? 'lost' : '';
}

/** The texts of one window by the name of their field. `by`: who is here with them. No field has this name: each one ends with its rank. */
type Kept = Readonly<Record<string, string>>;
function read(): string {
  const out: Record<string, Kept> = {};
  for (const o of S.windows) {
    const all = fieldsOf(o), mine = all.filter((f) => touched.has(f));
    if (mine.length) out[o.key] = { ...Object.fromEntries(mine.map((f) => [nameOf(f, all), f.value])), by: here() };
  }
  return JSON.stringify(out);
}
/** Written back once the windows are drawn. A field that the screen filled with the same text stays as it is. */
export async function typedBack(): Promise<void> {
  const text = first()?.kept(NAME);
  if (!text) return;
  let kept: Record<string, Kept>;
  try { kept = JSON.parse(text) as typeof kept; } catch { return; }
  await Promise.all(S.windows.map(async (o) => {
    const mine = kept[o.key];
    // Another member may have signed in while the page loaded again.
    if (!mine || (mine['by'] && mine['by'] !== here())) return;
    await o.filling;
    const all = fieldsOf(o);
    for (const field of all) {
      const was = mine[nameOf(field, all)];
      if (was === undefined || was === field.value) continue;
      field.value = was;
      touched.add(field);
      // The screen hears it as if it was typed, so its draft follows.
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }));
}
export function startTyped(): void {
  S.stage.addEventListener('input', (e) => { const node = e.target as Element; if (holds(node)) touched.add(node); }, true);
  const page = first();
  page?.keep(NAME, read);
  page?.busy(isBusy);
}
/** A reload would lose something, or cut it: a text, a message that only this page has, a film, a sound or a file on its way. */
export const isBusy = (): boolean => S.windows.some(isTyped) || onlyHere(waiting.get()) > 0 || playing();
const playing = (): boolean => [...S.stage.querySelectorAll<HTMLMediaElement>('video,audio')].some((m) => !m.paused && !m.ended) || S.stage.querySelector('.transfer progress') !== null;
