// follows: simple, edge
// One letter, as the model draws it. Opening it marks it read.
import type { Letter } from '../../src/shapes/mail';
import { invitation } from '../dates/invitation';
import { call, troubleOf, wordsFor } from '../kit/api';
import { bands, button } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { open } from '../kit/port';
import { hello, quiet, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { until, when } from '../kit/words';
import { envelope } from './envelope';
import { countUnread, known } from './list';
import { ENVELOPE, MAIL as W } from './words';

const said = (words: string, ...acts: readonly Kid[]): HTMLElement => h('div', { class: 'banner', data: { kind: 'calm' } }, h('p', {}, words), acts);
/** The letters that a window showed, whole: a reply, the thread and the history start from them. */
export const letters = new Map<string, Letter>();

/** Marks one letter, here at once and on the board. A refusal puts the mark back. */
export async function markLetter(id: string, read: boolean): Promise<void> {
  const was = known.get(id);
  if (was) known.set(id, { ...was, unread: !read });
  countUnread(read ? -1 : 1);
  try { await call('POST /api/mail/:id/read', { id }, { read }); } catch (e) { if (was) known.set(id, was); countUnread(read ? 1 : -1); throw e; } finally { tell('mail'); }
}

async function fill(win: Win): Promise<Drawn> {
  const id = win.given.id ?? '', { signal } = win;
  let drawn = '';
  function draw(letter: Letter): void {
    // The mark of what is read changes nothing here: what a person selected or scrolled stays.
    const { unread: _unread, ...rest } = letter, now = JSON.stringify(rest);
    if (now === drawn) return;
    drawn = now;
    letters.set(id, letter);
    known.set(id, letter);
    const { invitation: asks } = letter, icon = letter.priority === 'normal' ? 'message' : letter.priority, at = win.body.scrollTop, held = win.body.contains(document.activeElement);
    // The first messages of the board have no author: the board itself wrote them.
    const page = envelope({ icon, from: letter.from.id === 'board' ? null : letter.from, to: letter.to, cc: letter.cc, bcc: letter.bcc, subject: letter.subject, at: letter.at,
      body: letter.body, files: letter.attached.map((ref) => ({ ref, href: ref.path })) });
    if (asks?.kind === 'date') page.querySelector('.text')?.before(invitation(win, asks.id));
    const room = asks?.kind === 'room' ? said(asks.answered ? W.answered[asks.answered] : W.room,
      asks.answered ? null : button('invited', W.roomOpen, { press: (e) => void open('invited', {}, { from: e.currentTarget as Element }) })) : null;
    const gone = letter.folder === 'trash' || letter.gone ? said(W.inTrash, button('restore', W.putBack)) : null, waits = letter.leaves ? said(W.leavesAt(until(letter.leaves))) : null;
    win.body.replaceChildren(...[gone, waits, room, page].filter((n) => n !== null));
    win.body.scrollTop = at;
    if (held) win.frame.focus({ preventScroll: true });
    win.title(letter.subject || ENVELOPE.untitled);
    bands(win, { summary: [when(letter.at), hello.get()?.board.name ?? ''], brief: when(letter.at) });
  }
  async function load(): Promise<void> {
    try {
      const letter = await call('GET /api/mail/:id', { id }, undefined, { signal });
      draw(letter);
      if (letter.unread && !win.signal.aborted && !marked) { marked = true; void markLetter(id, true).catch(quiet); }
    } catch (e) {
      if (signal.aborted || !troubleOf(e)) throw e;
      const lost = troubleOf(e)?.code === 'NOT_FOUND';
      // What is on the screen stays when only the network is missing.
      if (drawn && !lost) return;
      drawn = '';
      win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e, { NOT_FOUND: W.gone })),
        lost ? button('mail', W.title) : button('retry', W.again, { press: () => void load() })));
    }
  }
  let marked = false;
  bands(win, { tools: 'reply compose next flag history directory' });
  await load();
  return { wants: ['mail'], refresh: load };
}
export const read: Screen = { kind: 'read', box: [208, 188, 665, 426], title: W.message, fill };
