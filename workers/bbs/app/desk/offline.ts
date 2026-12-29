// follows: simple, need
// The Offline window: whether the board answers, what waits to leave, what came back and why. The row itself is the kit's.
import { Trouble, wordsFor } from '../kit/api';
import { bar, button, form, rowList, type Row } from '../kit/controls';
import { h } from '../kit/dom';
import { check, waiting, workOffline, type Waiting } from '../kit/offline';
import { open } from '../kit/port';
import { hello, online } from '../kit/store';
import type { Drawn, Rect, Screen, Win } from '../kit/types';
import { linkOf, type Link } from './rules';
import { SAY } from './words';

const SAID: Readonly<Record<Link, string>> = { online: SAY.isOnline, chosen: SAY.byChoice, lost: SAY.noAnswer };
const ACT: Readonly<Record<Link, string>> = { online: SAY.work, chosen: SAY.connect, lost: SAY.check };
/** The kit keeps the reason as the word of the door. */
const whyBack = ({ why }: Waiting): string => wordsFor(new Trouble('refused', why, { status: 400, data: { error: why, why } }));
const rowOf = (w: Waiting): Row => ({
  id: `waiting:${w.id}`, icon: w.state === 'returned' ? 'failed' : 'queued', state: w.state,
  cells: [w.title || SAY.noTitle, w.to, h('span', { class: 'badge', data: { state: w.state === 'returned' ? 'unsent' : 'waiting' } }, SAY.states[w.state])],
  ...(w.state === 'returned' ? { say: whyBack(w) } : {}),
});

function fill(win: Win): Drawn {
  const said = h('p'), counted = h('p', { data: { waiting: '' } }), why = h('p', { class: 'note' });
  const openIt = (id: string | undefined): void => { if (id) void open('compose', { id: id.slice(8) }); };
  const list = rowList({ label: SAY.queue, signal: win.signal, open: openIt, chose: () => tellWhy(),
    columns: (['subject', 'to', 'state'] as const).map((key) => ({ key, label: SAY[key], plain: true })) });
  const act = button('toggle', '', { main: true, press: () => void change() });
  const take = button('open-waiting', SAY.openIt, { press: () => openIt(list.chosen()[0] ?? `waiting:${back()[0]?.id ?? waiting.get()[0]?.id ?? ''}`) });
  const back = (): readonly Waiting[] => waiting.get().filter((w) => w.state === 'returned');
  /** The reason of the chosen message, or of the first one that came back. */
  function tellWhy(): void {
    const all = back(), id = list.chosen()[0]?.slice(8), one = all.find((w) => w.id === id) ?? all[0];
    why.hidden = !one;
    why.replaceChildren(...(one ? [h('b', {}, one.title || SAY.noTitle), h('br'), whyBack(one), ' ', SAY.returned] : []));
  }
  function draw(): void {
    const link = linkOf(online.get()), rows = waiting.get();
    said.textContent = `${SAY.connection} \u00a0 ${SAID[link]}`;
    if (link === 'online') delete said.dataset['state']; else said.dataset['state'] = 'offline';
    // The same number as in Session Status: the messages that came back wait for the person, not for the network.
    counted.textContent = SAY.waiting(online.get().waiting);
    act.textContent = ACT[link];
    list.node.hidden = take.hidden = !rows.length;
    if (rows.length) list.draw(rows.map(rowOf));
    tellWhy();
  }
  async function change(): Promise<void> {
    const link = linkOf(online.get());
    act.disabled = true;
    try {
      if (link === 'lost') { win.status((await check()) ? '' : SAY.stillOff); return; }
      await workOffline(link === 'online');
      // What came back needs a look, so the window stays.
      if (!back().length) await win.close();
    } finally { act.disabled = false; draw(); }
  }
  win.body.append(form(h('b', {}, hello.get()?.board.name ?? ''), said, counted, h('p', {}, SAY.explain), list.node, why, bar(take, button('close', SAY.cancel), act)));
  draw();
  waiting.watch(draw, win.signal);
  online.watch(draw, win.signal);
  return { wants: ['online', 'waiting'], refresh: draw, chosen: list.chosen, focus: () => act.focus({ preventScroll: true }) };
}
/** Higher when something is in the row: the reason of what came back and the buttons are then in sight. */
const box = (): Rect => (waiting.get().length ? [222, 110, 512, 450] : [222, 177, 512, 291]);
export const offline: Screen = { kind: 'offline', box, title: SAY.offline, fill };
