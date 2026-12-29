// follows: owner, view, simple
// Session Status, as in the model, then the devices where this account is signed in. Each one can be ended from here.
import type { SessionStatus } from '../../src/shapes/sign';
import { call, troubleOf, wordsFor } from '../kit/api';
import { bar, button, rowList, table } from '../kit/controls';
import { h, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { run } from '../kit/port';
import { sent } from '../kit/sayings';
import { me, online } from '../kit/store';
import type { Command, Screen, Win } from '../kit/types';
import { full, number, size, when } from '../kit/words';
import { boardName } from './card';
import { SESSION as W } from './words';

/** Each open window of this kind, for « Sign Out This Device » in the menus and under the right button. */
const live = new WeakMap<Win, { readonly can: () => boolean; readonly end: () => Promise<void> }>();
export const endSession: Command = {
  name: 'end-session', can: ({ win }) => (win && live.get(win)?.can()) ?? false, run: ({ win }) => (win ? live.get(win)?.end() : undefined),
};

const born = Date.now();
/** The board names a device by three words, and never keeps the long name of a browser. No drawing shows a tablet, so it has the one of a computer. */
const drawingOf = (device: string): string => (device === 'A phone' ? 'telephone' : 'computer');
export const session: Screen = {
  kind: 'session', box: [247, 150, 464, 490], title: W.title,
  async fill(win) {
    let got: SessionStatus | null = null, busy = false;
    const top = h('div', {}), fault = h('p', { class: 'note', role: 'alert', hidden: true }), end = button('end-session', W.end, { press: () => void ending(rows.chosen()[0]) });
    live.set(win, { can: () => !busy && rows.chosen().length > 0, end: () => ending(rows.chosen()[0]) });
    const others = button('end-others', W.endOthers, { press: () => void ending('others') });
    const rows = rowList({ label: W.list, signal: win.signal, class: 'c3', picks: true, open: () => undefined, chose: buttons,
      columns: W.columns.map((label) => ({ key: label, label, plain: true })) });
    const tell = (words: string): void => { fault.textContent = words; fault.hidden = !words; };
    function buttons(): void { end.disabled = busy || !rows.chosen().length; others.disabled = busy || !got?.rows.some((r) => !r.here); }
    function draw(): void {
      const { on, chosen, waiting } = online.get(), here = Math.max(0, Math.floor((Date.now() - born) / 1_000));
      top.replaceChildren(table(W.table, W.heads, [[W.account, me()?.name ?? ''], [W.connection, chosen ? W.chosen : on ? W.online : W.offline], [W.here, W.time(Math.floor(here / 60), here % 60)],
        [W.waiting, h('span', { data: { waiting: waiting + (got?.mail.waiting ?? 0) } }, number(waiting + (got?.mail.waiting ?? 0)))],
        ...(got ? [[W.unread, number(got.mail.unread)], [W.storage, W.used(size(got.storage.used), size(got.storage.most))]] : [])]));
      if (got) rows.draw(got.rows.map((r) => ({ id: `session:${r.id}`, icon: drawingOf(r.device),
        cells: [sent(r.device), when(r.signedIn), r.here ? W.thisOne : when(r.seen)], say: W.ends(full(r.ends)) })));
      buttons();
    }
    async function ask(): Promise<void> {
      try { got = await call('GET /api/sessions', {}, undefined, { signal: win.signal }); tell(''); } catch (e) { if (win.signal.aborted) return; if (!troubleOf(e)) throw e; tell(wordsFor(e)); }
      draw();
    }
    async function ending(which: string | undefined): Promise<void> {
      const id = which?.replace(/^session:/, '');
      if (!id || busy) return;
      if (got?.rows.some((r) => r.here && r.id === id)) { await run('sign-out'); return; }
      busy = true;
      buttons();
      try {
        got = await call('POST /api/sessions/end', {}, { id }, { signal: win.signal });
        tell('');
        say(id === 'others' ? W.endedOthers : W.ended);
      } catch (e) { if (win.signal.aborted) return; if (!troubleOf(e)) throw e; tell(wordsFor(e)); } finally { busy = false; }
      draw();
    }
    const facts = h('div', { class: 'facts' }, glyph('time'), h('div', {}, h('b', {}, boardName()), h('p', {}, W.since(full(me()?.signedIn ?? Date.now())))));
    // The window keeps its height. Many devices scroll in their own list. On a small phone the table scrolls with it, and the buttons stay in sight.
    win.body.append(h('div', { class: 'form', style: { height: '100%', padding: '0', gap: '0' } },
      h('div', { style: { display: 'flex', flexDirection: 'column', flex: '0 1 auto', minHeight: '0', overflow: 'auto' } },
        h('div', { class: 'form', style: { flex: 'none', minHeight: '0', paddingBottom: '6px' } }, facts, top),
        h('div', { style: { flex: '0 1 auto', minHeight: '72px', overflow: 'auto', background: 'white' } }, rows.node)),
      h('div', { class: 'form', style: { flex: '1 0 auto', minHeight: '0', paddingTop: '3px' } }, fault, bar(end, others, button('close', W.close, { main: true })))));
    draw();
    await ask();
    return { wants: ['online', 'waiting', 'desk', 'mail'], refresh: (heard) => (heard === 'online' || heard === 'waiting' ? draw() : ask()), chosen: () => rows.chosen() };
  },
};
