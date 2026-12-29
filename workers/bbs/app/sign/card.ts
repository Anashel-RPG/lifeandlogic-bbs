// follows: simple, quiet
// What the sign-in screens share: their language, the head of the card, the line that says what happens, the way to the other side, and the question that asks for a letter.
import { LANG_NAMES, LANGS, LOCALES, type At, type Lang } from '../../src/shapes/base';
import { CARD, joinError } from '../../src/words/join';
import { fill, type Sentence, type Values } from '../../src/words/say';
import { call, troubleOf, whyOf } from '../kit/api';
import { cell } from '../kit/cell';
import { button, panelhead, values } from '../kit/controls';
import { h, say, type Kid } from '../kit/dom';
import { open, windows } from '../kit/port';
import { note as keep, noted } from '../kit/shelf';
import { hello, me } from '../kit/store';
import type { Given, Win } from '../kit/types';
import { loadAgain } from '../shell/news';
import { firstLang, tongue } from '../tongues';
import { CARDS, offOf, paperAt, wayBack, type Paper } from './rules';
import { CARD_MORE } from './words';

/** The card, the choice of a name and the page of a suspension turn at once from one language to another. The other windows keep the language that their page began in. */
export const lang = cell<Lang>(firstLang(noted('lang'), navigator.languages));
export const says = (sentence: Sentence, given: Values = {}): string => fill(sentence[lang.get()], given);
export const boardName = (): string => hello.get()?.board.name ?? '';
/** Written in the language that the reader chose here. */
export const localDate = (at: At, how: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(LOCALES[lang.get()], how).format(at).replace(/\b0?(\d+) h /, '$1\u00a0h\u00a0');

/** When a card is taller than its window, it scrolls behind its buttons. They stay in sight, and the height of the card is the same. On a phone the looks do it. */
const FOOT = { position: 'sticky', bottom: '0', zIndex: '3', margin: 'auto -22px -18px', padding: '6px 22px 18px', borderTop: '1px solid #999', background: 'var(--sheet)' };
const BARE = Object.fromEntries(Object.keys(FOOT).map((name) => [name, '']));
function inSight(win: Win): () => void {
  const look = (): void => {
    const foot = win.body.querySelector<HTMLElement>('.form>.bar:last-child');
    if (foot) Object.assign(foot.style, innerWidth >= 700 && win.body.scrollHeight > win.body.clientHeight ? FOOT : BARE);
  };
  const eye = new ResizeObserver(look);
  win.signal.addEventListener('abort', () => eye.disconnect(), { once: true });
  // A field that takes the focus stops above the buttons.
  win.body.style.scrollPaddingBottom = '72px';
  return () => { eye.disconnect(); eye.observe(win.body); if (win.body.firstElementChild) eye.observe(win.body.firstElementChild); };
}
/** Draws a card, and draws it again in the other language. What is typed stays. Gives the act that draws it again. */
export function inBoth(win: Win, title: () => string, draw: () => readonly Kid[], drawn: () => void = () => undefined): () => void {
  const watched = inSight(win);
  const again = (): void => {
    const typed = values(win.body), from = document.activeElement, held = from instanceof HTMLElement && win.body.contains(from) ? from.dataset['go'] ?? (from as HTMLInputElement).name : '';
    win.title(title());
    win.body.lang = lang.get();
    win.body.replaceChildren(h('div', { class: 'form' }, draw()));
    for (const entry of win.body.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input[name],select[name]')) {
      const was = typed[entry.name];
      if (typeof was === 'boolean') (entry as HTMLInputElement).checked = was; else if (was !== undefined) entry.value = was;
    }
    watched();
    if (held) win.body.querySelector<HTMLElement>(`[data-go="${CSS.escape(held)}"],[name="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
    drawn();
  };
  again();
  lang.watch(again, win.signal);
  // Somebody who chose a language here and goes on as a guest finds the board in it: the page starts again once no card is left.
  win.signal.addEventListener('abort', () => { setTimeout(() => { if (lang.get() !== tongue && !windows().some((o) => CARDS.has(o.kind))) void loadAgain(); }, 400); }, { once: true });
  return again;
}
/** The drawing, the name of the card, the board, and the languages. */
export function head(icon: string, title: string, under: string): HTMLElement {
  const node = panelhead(icon, title, under);
  node.lastElementChild?.classList.add('grow');
  const tongues = h('select', { name: 'language', data: { go: 'language' }, value: lang.get(), 'aria-label': says(CARD.language) }, LANGS.map((one) => h('option', { value: one, lang: one }, LANG_NAMES[one])));
  tongues.addEventListener('change', () => { const one = tongues.value as Lang; keep('lang', one); lang.set(one); });
  node.append(tongues);
  return node;
}

/** The way to the terms or to the privacy page, in the language of the card: nobody accepts a text in front of the other one. */
export const paper = (which: Paper, words: Sentence): HTMLElement => h('a', { href: paperAt(which, lang.get()), target: '_blank', rel: 'noopener' }, says(words));

/** The line of a card. It is read aloud when it changes, and its state is a shape and a word. An empty text takes it away, and gives its place to a fault of a field. */
export interface Line { readonly node: HTMLElement; say(text: string, state?: 'waiting' | 'offline' | '', word?: string): void }
export function line(text: string): Line {
  const node = h('p', { class: 'note', hidden: !text }, text);
  return {
    node,
    say(words, state = '', word = '') {
      node.hidden = !words;
      if (state) node.dataset['state'] = state; else delete node.dataset['state'];
      node.replaceChildren(...(state ? [h('span', { class: 'badge', data: { state } }, word), ' '] : []), words);
      // The line stands just above the buttons, which stay in sight over a tall card: it never stays behind them.
      if (words) node.scrollIntoView({ block: 'nearest' });
      say(words);
    },
  };
}

// ── The other side ──
/** The letter that was asked last, on this page only. The address of the page never holds an email address. `off`: what the clock of this computer lacks. */
export interface Asked { readonly email: string; readonly again: At; readonly off: number; readonly next: string }
let asked: Asked | null = null;
export const lastAsked = (): Asked | null => asked;
export async function askLetter(email: string, next: string, how: { readonly signal: AbortSignal; readonly once: string }): Promise<Asked> {
  const { again, now } = await call('POST /sign-in/ask', {}, { email, lang: lang.get(), next }, { ...how, through: true });
  return (asked = { email, again, off: offOf(now, Date.now()), next });
}
export const inAMinute = (): string => localDate(Date.now() + 60_000, { hour: 'numeric', minute: '2-digit' });
/** A letter that could not be asked: what happened, and what to do next. */
export function refusal(e: unknown): string {
  const code = troubleOf(e)?.code;
  if (code === 'WAIT') return joinError('slow', lang.get(), { time: inAMinute() });
  return code === 'NOT_SENT' || code === 'CLOSED' ? says(CARD_MORE.blocked) : joinError(whyOf(e) || 'else', lang.get());
}
const still = (): boolean => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** The card turns: this side leaves, and the other one comes at the same place. */
export async function turnTo(win: Win, kind: string, given: Given = {}): Promise<void> {
  if (!still()) {
    win.frame.classList.add('turn-out');
    await new Promise((done) => setTimeout(done, 160));
    if (win.signal.aborted) return;
  }
  await win.close();
  const next = await open(kind, given);
  if (!next || still()) return;
  next.frame.classList.add('turn-in');
  setTimeout(() => next.frame.classList.remove('turn-in'), 260);
}

/** The page starts again as the person who just came in, at the window where they were. */
export function enter(next: string): void {
  history.replaceState(null, '', wayBack(next));
  location.reload();
}
/** The first tab learns that the letter was opened in another one. */
export async function cameIn(signal: AbortSignal): Promise<boolean> {
  try { return (await call('GET /api/hello', {}, undefined, { signal })).me !== null; } catch { return false; }
}
