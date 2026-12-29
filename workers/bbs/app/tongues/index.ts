// follows: simple, need
// The language of the windows. The English words stand in the `words.ts` of each area. A French or a Korean page loads its own pack before any window reads a word, and an English page loads none.
// A page speaks one language from its first line to its last: another choice starts the page again.
import { LANGS, type Lang } from '../../src/shapes/base';
import { note, noted } from '../kit/shelf';
import { use } from './speak';

/** The language chosen here before, or the first one of the browser that the board speaks. */
export function firstLang(chosen: string, spoken: readonly string[]): Lang {
  for (const one of [chosen, ...spoken]) { const lang = LANGS.find((known) => known === one.slice(0, 2).toLowerCase()); if (lang) return lang; }
  return 'en';
}
/** What this page speaks. It is set before any window exists. */
export let tongue: Lang = 'en';
/** Reads the pack of this reader. One that does not arrive leaves the page in English: a board in another language is better than no board. */
export async function ready(): Promise<void> {
  const wanted = firstLang(noted('lang'), navigator.languages);
  try { if (wanted === 'fr') use((await import('./fr')).fr); else if (wanted === 'ko') use((await import('./ko')).ko); } catch { return; }
  tongue = wanted;
  document.documentElement.lang = tongue;
}
/** The language of the account comes before the one that this device kept. True once, when the page has to start again to speak it. A browser that keeps nothing stays as it is. */
export function turns(lang: Lang): boolean {
  if (noted('lang') === lang) return false;
  note('lang', lang);
  return lang !== tongue && noted('lang') === lang;
}
