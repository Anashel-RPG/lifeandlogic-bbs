// follows: simple
// Dates, sizes and counts as this reader writes them, and the short strings that several screens use.
import { FORMER, LOCALES, type At, type PersonRef } from '../../src/shapes/base';
import { tongue } from '../tongues';
import { answerOf, dayOf, fullOf, hourOf, numberOf, sizeOf, untilOf, whenOf, type Reader } from './clock';
import { h } from './dom';
import { open } from './port';
import { sent } from './sayings';
import { settings } from './store';

/** The language of this page, written as in the reader's own country when the browser speaks it. */
export function reader(): Reader {
  const { zone } = settings(), own = navigator.languages.find((l) => l.toLowerCase().startsWith(tongue));
  return { locale: own ?? LOCALES[tongue], zone };
}
export const when = (at: At): string => whenOf(at, reader(), Date.now());
export const full = (at: At): string => fullOf(at, reader());
export const hour = (at: At): string => hourOf(at, reader());
export const day = (at: At): string => dayOf(at, reader());
export const until = (at: At): string => untilOf(at, reader(), Date.now());
export const size = (bytes: number): string => sizeOf(bytes, reader().locale);
export const number = (n: number): string => numberOf(n, reader().locale);
export const count = (n: number, one: string, many = `${one}s`): string => `${number(n)} ${n === 1 ? one : many}`;
/** « Files: 3 ». French puts a space before the colon. */
export const labelled = (label: string, value: string | number): string => `${label}${tongue === 'fr' ? '\u00a0' : ''}: ${value}`;
export const answerTitle = answerOf;

export const nameOf = (who: PersonRef): string => sent(who.name || FORMER);
/** The name of somebody, which opens their profile. A former member has none. */
export function person(who: PersonRef): HTMLElement {
  const { id } = who;
  if (id === null) return h('span', {}, nameOf(who));
  return h('button', { type: 'button', class: 'byline', data: { item: `person:${id}` }, on: { click: (e) => { e.stopPropagation(); void open('person', { id }, { from: e.currentTarget as Element });
  } } }, who.name);
}
