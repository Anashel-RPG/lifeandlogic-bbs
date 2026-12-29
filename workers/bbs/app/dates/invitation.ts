// follows: simple, edge
// The answer of a guest, in the window of the event and in the letter that brings the invitation.
import type { Answer, DateRow } from '../../src/shapes/dates';
import { call, troubleOf, wordsFor } from '../kit/api';
import { bar, button } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { conferences, onTold } from '../kit/store';
import type { Command, Place, Win } from '../kit/types';
import { person } from '../kit/words';
import { answerWith, authorTime, whenText } from './show';
import { ANSWERED, REFUSED, W } from './words';

type Said = Exclude<Answer, 'waiting'>;
const ANSWERS: readonly (readonly [name: string, answer: Said, label: string])[] = [['decline', 'no', W.decline], ['maybe', 'maybe', W.maybe], ['accept', 'yes', W.accept]];
const answering = new WeakMap<HTMLElement, (answer: Said) => Promise<void>>();

/** When, where, who, and what each one answered. */
export function facts(row: DateRow): HTMLElement {
  const line = (name: string, value: Kid): Kid[] => (value ? [h('dt', {}, name), h('dd', {}, value)] : []), shared = row.conference ? conferences().find((c) => c.id === row.conference)?.name : null;
  return h('dl', { class: 'pairs' }, line(W.when, whenText(row)), line(W.theirs, authorTime(row)), line(W.place, row.place), line(W.author, person(row.by)), line(W.shared, shared),
    line(W.note, row.note ? h('span', { style: { whiteSpace: 'pre-line' } }, row.note) : null),
    row.mine && row.guests.length ? line(W.answers, row.guests.map((g) => h('div', {}, person(g.who), ` ${ANSWERED[g.answer]}`))) : null);
}
/** The three answers. The one that was given is pressed, and another one can still be chosen. */
export function answers(win: Win, row: DateRow, done: (row: DateRow) => void, ...more: readonly HTMLElement[]): HTMLElement {
  const buttons = ANSWERS.map(([name, answer, label]) => { const b = button(name, label, { main: row.answer === 'waiting' && answer === 'yes', press: () => void give(answer) });
    b.setAttribute('aria-pressed', String(row.answer === answer)); return b; });
  async function give(answer: Said): Promise<void> {
    for (const b of buttons) b.disabled = true;
    try { const now = await answerWith(row.id, answer, win.signal); win.status(''); done(now); } catch (e) {
      if (win.signal.aborted) return;
      win.status(wordsFor(e, REFUSED));
      if (!troubleOf(e)) throw e;
    } finally { for (const b of buttons) b.disabled = false; }
  }
  answering.set(win.frame, give);
  return bar(h('b', {}, row.answer === 'waiting' ? '' : W.answered[row.answer]), more, buttons);
}

/** The band of a letter that invites. It asks for the event by itself, and follows its changes until the window closes. */
export function invitation(win: Win, id: string): HTMLElement {
  const node = h('div', { class: 'form', 'aria-label': W.invitation, role: 'group', style: { minHeight: '0' }, data: { invitation: id } }, h('p', {}, W.loading));
  const draw = (row: DateRow): void => {
    const held = node.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset['go'] : undefined;
    node.replaceChildren(facts(row), ...(row.mine ? [] : [answers(win, row, draw)]));
    if (held) node.querySelector<HTMLElement>(`[data-go="${held}"]`)?.focus({ preventScroll: true });
  };
  const load = async (): Promise<void> => {
    try { const row = await call('GET /api/dates/:id', { id }, undefined, { signal: win.signal }); draw(row); } catch (e) {
      if (win.signal.aborted) return;
      answering.delete(win.frame);
      node.replaceChildren(h('p', {}, wordsFor(e, REFUSED)));
      if (!troubleOf(e)) throw e;
    }
  };
  onTold((word) => { if (word === 'dates') void load(); }, win.signal);
  void load();
  return node;
}

const giver = (at: Place): ((answer: Said) => Promise<void>) | undefined =>
  (at.win && ['read', 'date'].includes(at.kind) && at.win.frame.querySelector('[data-go=accept]') ? answering.get(at.win.frame) : undefined);
export const commands: readonly Command[] = ANSWERS.map(([name, answer]): Command => ({ name, can: (at) => !!giver(at), run: (at) => giver(at)!(answer) }));
