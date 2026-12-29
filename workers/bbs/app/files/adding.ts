// follows: owner, simple
// The files that a member is adding to a library. A card for each one: how far it is, its description, and the act. The cards belong to the page, so a window that closes loses nothing.
import { newId, wordsFor } from '../kit/api';
import { button, wrong } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { open } from '../kit/port';
import { sendDraft } from '../kit/offline';
import { tell } from '../kit/store';
import type { Draft } from '../../src/shapes/mail';
import { viewerOf } from '../mail/envelope';
import { givenOf } from './door';
import { goingRow } from './row';
import { begin, going, goingOf, stop } from './uploads';
import { LIB, UP } from './words';

export interface Library { readonly id: string; readonly name: string }
interface Card { readonly id: string; readonly library: Library; readonly node: HTMLElement; readonly life: AbortController; put: boolean; sending: boolean; readonly draft: string }
let cards: readonly Card[] = [];
export const cardsOf = (library: string): readonly HTMLElement[] => cards.filter((c) => c.library.id === library).map((c) => c.node);

function end(card: Card): void { card.life.abort(); cards = cards.filter((c) => c !== card); card.node.remove(); tell(`adding:${card.library.id}`); }
/** The file is a post of the library: its name is the title, its description is the text. */
const draftOf = (card: Card, name: string, about: string): Draft => ({
  id: card.draft, rev: 0, to: [{ kind: 'conference', id: card.library.id, name: card.library.name }], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' },
  subject: name, body: about, files: [card.id], parent: null, priority: 'normal', at: Date.now(),
});

/** Sends it to the board at once, and gives its card. */
export function addTo(library: Library, file: File): HTMLElement {
  const id = begin(file), life = new AbortController(), { signal } = life;
  const row = h('div', { role: 'list', 'aria-label': UP.list }), told = h('p', { class: 'note', role: 'status', hidden: true });
  const about = h('input', { type: 'text', name: 'about', maxlength: 500, autocomplete: 'off' });
  const main = button('add', LIB.put, { main: true, press: () => press() }), bar = h('div', { class: 'bar' }, main);
  const fields = h('div', { class: 'form' }, h('label', {}, LIB.about, about), told, bar);
  const card: Card = { id, library, node: h('div', { class: 'adding', role: 'group', 'aria-label': file.name, data: { adding: id } }, row, fields), life, put: false, sending: false, draft: newId() };
  const tellIt = (words: string): void => { told.textContent = words; told.hidden = !words; };

  function draw(): void {
    const one = goingOf(id);
    // Another member is here now: what the one before was adding is not theirs.
    if (!one) { end(card); return; }
    const next = goingRow(one);
    if (!row.firstElementChild?.isEqualNode(next)) {
      const held = row.contains(document.activeElement);
      row.replaceChildren(next);
      if (held) row.querySelector('button')?.focus({ preventScroll: true });
    }
    fields.hidden = one.state === 'refused';
    if (card.put && one.state === 'ready') void send();
  }
  function press(): void {
    if (!about.value.trim()) {
      wrong(fields, 'about', LIB.describe);
      // On a phone, the bar of buttons stays on the bottom and would cover the sentence.
      fields.scrollIntoView({ block: 'end' });
      return;
    }
    wrong(fields, 'about', '');
    card.put = true;
    about.readOnly = true;
    main.disabled = true;
    tellIt(LIB.putSoon);
    draw();
  }
  async function send(): Promise<void> {
    if (card.sending) return;
    card.sending = true;
    tellIt(LIB.adding);
    const name = goingOf(id)?.name ?? file.name;
    try {
      const gone = await sendDraft(draftOf(card, name, about.value.trim()));
      say(gone.state === 'waiting' ? LIB.offline : gone.sent.state === 'waiting' ? LIB.slow : LIB.added(name));
      going.set(new Map([...going.get()].filter(([one]) => one !== id)));
      if (cards.includes(card)) end(card);
      tell(`conf:${library.id}`);
    } catch (e) {
      card.put = card.sending = false;
      about.readOnly = false;
      main.disabled = false;
      tellIt(wordsFor(e));
    }
  }
  on(row, 'click', (e) => {
    const act = (e.target as Element).closest<HTMLElement>('button[data-go]')?.dataset['go'], ref = goingOf(id)?.ref;
    if (!act) return;
    e.stopPropagation();
    if (act === 'view') { if (ref) void open(viewerOf(ref.type)!, givenOf(ref, ref.path), { from: e.target as Element }); return; }
    stop(id);
    if (cards.includes(card)) end(card);
    say(UP.removed(file.name));
  }, signal);
  going.watch(draw, signal);
  cards = [...cards, card];
  draw();
  return card.node;
}
