// follows: simple, door
// Who gets in, and the requests that wait. The roles of each member are in the window « Permissions », as in every conference.
import type { AskRow, Entry } from '../../src/shapes/home';
import { ENTRIES } from '../../src/shapes/home';
import { learnView, viewOf } from '../conf/known';
import { boardChanged } from '../conf/leaving';
import { call } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { bar, button, radios } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { open } from '../kit/port';
import { tell } from '../kit/store';
import type { Win } from '../kit/types';
import { nameOf, when } from '../kit/words';
import { EDIT, ENTRY_MORE, ENTRY_NAMES } from './words';

export interface Members { readonly node: HTMLElement; draw(): void; load(): Promise<void> }
export function membersOf(win: Win, id: string): Members {
  const way = h('div', {}), waiting = h('div', { class: 'home-asks', role: 'list', 'aria-label': EDIT.requests });
  let rows: readonly AskRow[] = [], busy = false;
  async function act<T>(run: () => Promise<T>): Promise<T | null> {
    if (busy) return null;
    busy = true;
    try { const done = await run(); win.status(''); return done; } catch (e) { tellTrouble(win, e, { CHANGED: EDIT.late }); return null; } finally { busy = false; }
  }
  async function turn(entry: Entry): Promise<void> {
    // From here everybody reads what was written between its members.
    if (entry === 'open' && await ask({ title: EDIT.opening, text: EDIT.openWords(rows.length), choices: [['open', EDIT.openIt], ['stay', EDIT.cancel]], main: 'stay' }) !== 'open') { draw(); return; }
    const view = await act(() => call('PUT /api/conferences/:id', { id }, { entry }));
    if (view) { learnView(view); say(EDIT.saved); boardChanged(); tell(`rights:${id}`); await load(); }
    draw();
  }
  async function answer({ who: { id: person, name } }: AskRow, yes: boolean): Promise<void> {
    if (!person) return;
    const left = await act(() => call('POST /api/homes/:id/asks', { id }, { person, yes }));
    if (left) { rows = left.rows; say(yes ? EDIT.entered(name) : EDIT.declined(name)); tell(`rights:${id}`); draw(); } else await load();
  }
  function draw(): void {
    const now = viewOf(id)?.home?.entry ?? 'invite';
    way.replaceChildren(radios('entry', EDIT.entry, ENTRIES.map((one) => [one, ENTRY_NAMES[one], ENTRY_MORE[one]] as const), now));
    // A choice here is kept at once. Save, in the part « Look », has nothing to do with it.
    for (const one of way.querySelectorAll('input')) one.name = 'way-in';
    waiting.replaceChildren(...(rows.length ? rows.map((row) => h('div', { role: 'listitem' }, h('span', {}, nameOf(row.who), ' ', h('small', {}, when(row.at))),
      button('let-in', EDIT.yes, { label: `${EDIT.yes} ${row.who.name}`, press: () => void answer(row, true) }), button('decline', EDIT.no, { label: `${EDIT.no} ${row.who.name}`, press: () => void answer(row, false) })))
      : [h('p', {}, EDIT.noRequest)]));
  }
  async function load(): Promise<void> {
    try { rows = (await call('GET /api/homes/:id/asks', { id }, undefined, { signal: win.signal })).rows; draw(); } catch (e) { if (!win.signal.aborted) tellTrouble(win, e); }
  }
  on(way, 'change', (e) => void turn((e.target as HTMLInputElement).value as Entry), win.signal);
  draw();
  const roles = button('access', EDIT.roles, { press: () => void open('access', { id }, { from: roles }) });
  return { node: h('div', { class: 'home-look' }, h('div', {}, way, bar(roles, h('span', { class: 'grow' }))), h('div', {}, h('b', {}, EDIT.requests), waiting)), draw, load };
}
