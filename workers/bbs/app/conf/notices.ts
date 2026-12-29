// follows: simple, view
// What the operators announce in a conference, or whoever runs a BBS in it: a band at the bottom of its window. Closed, it says how many are unread. Open, it shows two lines, and its edge draws it higher.
import type { Notice } from '../../src/shapes/conf';
import { call, newId } from '../kit/api';
import { ask as question, tellTrouble, unsaved } from '../kit/ask';
import { area, bar, button, field, form, panelhead, values, wrong } from '../kit/controls';
import { h, on, replace, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { me, quiet, tell } from '../kit/store';
import { bodyOf } from '../kit/text';
import type { Drawn, Screen, Win } from '../kit/types';
import { nameOf, when } from '../kit/words';
import { announces, nameOfConference, viewOf } from './known';
import { NOTICE } from './words';

export interface Band {
  /** Asks for them again. A new one that is unread opens the band, even after a hand closed it. */
  fresh(): Promise<void>;
  /** A message was chosen: the preview is no longer theirs. */
  left(): void;
  /** The preview came or went. */
  turned(): void;
}
/** `paper`: shows this in the preview, and says no when there is none. `alone`: no message stays chosen. */
interface Near { paper(node: HTMLElement): boolean; alone(): void }

export function noticesOf(win: Win, id: string, near: Near): Band {
  const { signal } = win, foot = win.frame.querySelector<HTMLElement>(':scope > .bottom')!;
  const list = h('div', { class: 'scroll notices', id: `${win.key}-notices`, role: 'group', 'aria-label': NOTICE.title }), count = h('small');
  const strip = h('button', { type: 'button', class: 'bare notice-strip', 'aria-controls': list.id }, h('em', { class: 'arrow', 'aria-hidden': true }), glyph('news', { place: 'title' }), h('b', {}, NOTICE.title), count);
  const all = h('button', { type: 'button', class: 'bare show-all' });
  // In this order until the window closes: a line that was just read stays where it is.
  let rows: readonly Notice[] = [], closed = true, choice: number | null = null, height = 0, inPane = false;
  const read = new Set<number>(), fresh = (one: Notice): boolean => one.unread && !read.has(one.n);

  function size(): void { all.hidden = closed || list.scrollHeight <= list.clientHeight; }
  function fold(shut: boolean): void {
    closed = list.hidden = shut;
    foot.classList.toggle('closed', shut);
    strip.setAttribute('aria-expanded', String(!shut));
    size();
  }
  const line = (): number => list.querySelector('button')?.offsetHeight ?? 24;
  function to(value: number): void {
    height = Math.max(line(), Math.min(Math.floor(win.frame.clientHeight * .4), Math.round(value)));
    list.style.setProperty('--height', `${height}px`);
    size();
  }
  function paperOf(one: Notice, whole: boolean): HTMLElement {
    const away = announces(id) ? bar(h('span', { class: 'grow' }), button('remove-notice', NOTICE.remove, { press: () => void remove(one) })) : null;
    return h('div', { class: 'text notice-body' }, whole ? [h('h2', {}, one.subject), h('p', { class: 'notice-from' }, `${nameOf(one.from)} · ${when(one.at)}`)] : null, one.body ? bodyOf(one.body) : null, away);
  }
  function draw(): void {
    foot.classList.toggle('bulletins', rows.length > 0);
    if (!rows.length) { for (const part of [strip, all, list]) part.remove(); foot.classList.remove('closed'); return; }
    if (!strip.isConnected) { foot.prepend(strip, all); foot.append(list); }
    const left = rows.filter(fresh).length;
    count.textContent = left ? NOTICE.unread(left) : ''; count.hidden = !left;
    all.textContent = NOTICE.all(rows.length);
    list.style.setProperty('--shown', String(Math.min(2, rows.length)));
    replace(list, rows.map((one) => {
      const chosen = choice === one.n, open = chosen && !inPane;
      return h('div', { data: { item: String(one.n) } },
        h('button', { type: 'button', class: `bare notice-line${chosen ? ' selected' : ''}`, data: { state: fresh(one) ? 'unread' : 'read' }, 'aria-current': chosen ? 'true' : null, 'aria-expanded': inPane ? null : String(open) },
          h('span', { class: 'pins' }, fresh(one) ? [h('i', { class: 'signal', 'aria-hidden': 'true' }), h('span', { class: 'sr' }, NOTICE.new)] : null),
          h('span', {}, nameOf(one.from)), h('span', {}, one.subject), h('time', {}, when(one.at))),
        open ? paperOf(one, false) : null);
    }));
    size();
  }
  function show(one: Notice): void {
    inPane = near.paper(paperOf(one, true));
    draw();
    if (inPane) return;
    // The band grows for the text that it opens, as high as it may go.
    const open = list.querySelector<HTMLElement>('.notice-body')!.parentElement!;
    if (open.offsetHeight > list.clientHeight) to(open.offsetHeight);
    open.scrollIntoView({ block: 'nearest' });
  }
  function pick(n: number): void {
    const one = rows.find((r) => r.n === n); if (!one) return;
    if (choice === n && !inPane) { choice = null; draw(); return; }
    near.alone();
    choice = n;
    if (fresh(one)) { read.add(n); if (me()) call('POST /api/conferences/:id/announcements/read', { id }, { n: [n] }).catch(quiet); }
    show(one);
    list.querySelector<HTMLElement>(`[data-item="${n}"] button`)?.focus({ preventScroll: true });
  }
  async function remove(one: Notice): Promise<void> {
    if (await question({ title: NOTICE.sure, text: one.subject, choices: [['remove', NOTICE.remove], ['stay', NOTICE.keep]], danger: 'remove' }) !== 'remove') return;
    try { await call('DELETE /api/conferences/:id/announcements/:n', { id, n: String(one.n) }); say(NOTICE.removed); await band.fresh(); } catch (e) { tellTrouble(win, e); }
  }

  on(list, 'click', (e) => {
    const at = (e.target as Element).closest<HTMLElement>('.notice-line');
    if (at) { e.stopPropagation(); pick(Number(at.parentElement!.dataset.item)); }
  }, signal);
  on(all, 'click', (e) => { e.stopPropagation(); to(list.scrollHeight); list.scrollTop = 0; }, signal);
  // Closed, the strip only opens. Open, it is the edge that moves, and a press with no move closes it.
  let from = 0, was = 0, moved = false;
  on(strip, 'click', (e) => { e.stopPropagation(); if (!moved || !e.detail) fold(!closed); moved = false; }, signal);
  on(strip, 'pointerdown', (e) => { moved = false; if (e.button || closed) return; from = e.clientY; was = list.offsetHeight; strip.setPointerCapture(e.pointerId); }, signal);
  on(strip, 'pointermove', (e) => { if (!strip.hasPointerCapture(e.pointerId) || (!moved && Math.abs(e.clientY - from) < 3)) return; moved = true; to(was + from - e.clientY); }, signal);
  on(strip, 'keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault(); e.stopPropagation();
    if (closed) fold(false); else to(list.offsetHeight + (e.key === 'ArrowUp' ? line() : -line()));
  }, signal);
  const watch = new ResizeObserver(size);
  watch.observe(list);
  signal.addEventListener('abort', () => { watch.disconnect(); }, { once: true });

  const band: Band = {
    async fresh() {
      if (!viewOf(id)?.can.read) { rows = []; draw(); return; }
      const got = (await call('GET /api/conferences/:id/announcements', { id }, {}, { signal })).rows, had = new Map(rows.map((one, i) => [one.n, i]));
      const come = got.filter((one) => !had.has(one.n)), first = !strip.isConnected;
      // The unread first, then by date. Those that stand there already keep their order.
      rows = [...come.filter(fresh), ...come.filter((one) => !fresh(one)), ...got.filter((one) => had.has(one.n)).sort((a, b) => had.get(a.n)! - had.get(b.n)!)];
      if (choice !== null && !rows.some((one) => one.n === choice)) { choice = null; if (inPane) near.alone(); }
      draw();
      if (rows.length && (first || come.some(fresh))) fold(!rows.some(fresh));
      size();
    },
    left() { if (choice !== null) { choice = null; inPane = false; draw(); } },
    turned() { const one = rows.find((r) => r.n === choice); if (one) show(one); },
  };
  return band;
}

// ── A new one ──
function fill(win: Win): Drawn {
  const id = win.given['id'] ?? '', once = newId();
  let sending = false;
  async function send(): Promise<void> {
    const got = values(win.body), subject = String(got['subject'] ?? '').trim();
    if (sending) return;
    wrong(win.body, 'subject', subject ? '' : NOTICE.noSubject);
    if (!subject) return;
    sending = true; main.disabled = true;
    try {
      await call('POST /api/conferences/:id/announcements', { id }, { subject, body: String(got['body'] ?? '').trim() }, { once });
      say(NOTICE.made);
      tell(`notices:${id}`);
      await typed.close();
    } catch (e) { tellTrouble(win, e); } finally { sending = false; main.disabled = false; }
  }
  const main = button('create', NOTICE.make, { main: true, press: () => void send() });
  win.body.append(form(panelhead('news', NOTICE.head, (viewOf(id)?.home ? NOTICE.home : NOTICE.under)(nameOfConference(id))), field('subject', NOTICE.subject, '', { max: 120, required: true }), area('body', NOTICE.body, '', { max: 4000 }),
    bar(button('close', NOTICE.keep), main)));
  const typed = unsaved(win);
  return { leaving: typed.leaving, focus: () => win.body.querySelector('input')?.focus() };
}
export const announce: Screen = { kind: 'new-announcement', box: [226, 92, 520, 380], title: NOTICE.head, fill };
