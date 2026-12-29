// follows: simple, quiet
// The welcome of a BBS. The picture that its owner chose stands whole in the window with no word on it, and who runs it and Enter are under it. Without a picture, its poster stands there. Whoever is in finds the newest announcement.
import type { Notice } from '../../src/shapes/conf';
import type { HomeDoor } from '../../src/shapes/home';
import { askView, viewOf } from '../conf/known';
import { addShortcut } from '../desk/shortcuts';
import { reportOf } from '../files/door';
import { call, wordsFor } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { button } from '../kit/controls';
import { h, on, say, type Kid } from '../kit/dom';
import { glyph, pictured } from '../kit/icons';
import { open } from '../kit/port';
import { askDesk, askTree, homes, me, quiet } from '../kit/store';
import { bodyOf } from '../kit/text';
import type { Drawn, Win } from '../kit/types';
import { nameOf, when } from '../kit/words';
import { poster, scene } from './poster';
import { DOOR } from './words';

/** Joining puts the icon of the BBS on the Desktop, whether the answer is there or still to come. */
export async function join(id: string): Promise<'in' | 'asked'> {
  const { state } = await call('POST /api/homes/:id/join', { id });
  await Promise.all([askTree(), askDesk()]);
  await addShortcut({ kind: 'conference', target: id });
  say(state === 'in' ? DOOR.joined(homes().find((one) => one.id === id)?.name ?? DOOR.title) : DOOR.sent);
  return state;
}

/** One line, and its text over it once it is chosen: it is read then. */
function newest(win: Win, id: string, one: Notice, reads: () => void): HTMLElement {
  const text = h('div', { class: 'door-text', id: `${win.key}-newest`, hidden: true }, h('p', { class: 'door-from' }, `${nameOf(one.from)} · ${when(one.at)}`), one.body ? bodyOf(one.body) : null);
  const mark = one.unread ? [h('i', { class: 'signal', 'aria-hidden': 'true' }), h('span', { class: 'sr' }, DOOR.unread)] : null;
  const line = h('button', { type: 'button', class: 'bare door-line', data: { state: one.unread ? 'unread' : 'read' }, 'aria-expanded': 'false', 'aria-controls': text.id },
    glyph('news'), h('span', { class: 'door-pin' }, mark), h('span', {}, one.subject), h('time', {}, when(one.at)));
  on(line, 'click', (e) => {
    e.stopPropagation();
    text.hidden = !text.hidden;
    line.setAttribute('aria-expanded', String(!text.hidden));
    if (line.dataset.state === 'unread') { line.dataset.state = 'read'; line.querySelector('.door-pin')!.replaceChildren(); reads(); call('POST /api/conferences/:id/announcements/read', { id }, { n: [one.n] }).catch(quiet); }
  }, win.signal);
  return h('div', { class: 'door-notice' }, text, line);
}

export async function welcome(win: Win, id: string): Promise<Drawn> {
  const { signal } = win;
  let door: HomeDoor | null = null, notice: Notice | null = null, busy = false, lost = '';
  const runs = (): boolean => viewOf(id)?.can.rights === true || door?.home.by.id === me()?.id;
  const enter = (): void => { void open('home', { id, in: '1' }); };
  const act = (go: string, label: string, run: () => Promise<unknown>, main = false): HTMLButtonElement => button(go, label, { main, press: () => void press(run) });
  async function press(run: () => Promise<unknown>): Promise<void> {
    if (busy) return;
    busy = true;
    try { await run(); } catch (e) { tellTrouble(win, e, DOOR.gone); } finally { busy = false; }
  }
  const enterNow = async (): Promise<void> => { enter(); };
  function doing({ state, home }: HomeDoor): readonly HTMLElement[] {
    if (state === 'in') return [act('enter-home', DOOR.enter, enterNow, true)];
    if (state === 'asked') return [act('unask', DOOR.back, async () => { await call('DELETE /api/homes/:id/join', { id }); say(DOOR.taken); await load(); })];
    const comes = async (): Promise<void> => { if (await join(id) === 'in') enter(); else await load(); };
    return home.entry === 'open' ? [act('look-home', DOOR.look, enterNow), act('join', DOOR.join, comes, true)] : [act('join', DOOR.ask, comes, true)];
  }
  function draw(): void {
    if (!door) return;
    const { name, about, icon, home, state } = door, asks = viewOf(id)?.home?.asks ?? 0, { theme, art, picture } = home, shown = picture?.id === lost ? undefined : picture;
    win.title(name);
    const by: Kid = [state === 'asked' ? DOOR.waiting : DOOR.by(home.by.name), asks ? ` · ${DOOR.requests(asks)}` : ''];
    const last = notice && newest(win, id, notice, () => { notice = notice && { ...notice, unread: false }; });
    // Whoever runs it takes a picture away in « Customize My BBS ». Everybody else has a way to say that it should not be there.
    const report = shown && !runs() ? button('report', DOOR.report, { class: 'bare', press: () => void open('report', reportOf({ id: shown.id, name, hangs: { in: 'conference', conference: id, n: '0' } })!) }) : null;
    const top = shown ? scene(`${shown.path}?show=1`, about || name) : poster({ name, about, icon, theme, art });
    top.dataset['ratio'] = '1.5';
    // A picture that does not arrive leaves its place to the poster.
    if (shown) top.querySelector('img')!.addEventListener('error', () => { lost = shown.id; if (!signal.aborted) draw(); }, { once: true });
    const foot = h('div', { class: 'connection' }, h('span', { class: 'grow' }, by, report && [' · ', report]), h('span', { style: { display: 'flex', gap: '9px', marginLeft: 'auto' } }, doing(door)));
    win.body.replaceChildren(h('div', { class: 'home-door' }, top, last, foot));
  }
  async function load(): Promise<void> {
    try {
      const waited = door?.state === 'asked';
      door = await call('GET /api/homes/:id', { id }, undefined, { signal });
      // The door opens without its announcement when that one is late or lost.
      notice = door.state === 'in' ? (await call('GET /api/conferences/:id/announcements', { id }, {}, { signal }).catch(() => ({ rows: [] }))).rows[0] ?? null : null;
      // Whoever runs it reads how many people wait.
      if (runs()) await askView(id, signal).catch(quiet);
      if (signal.aborted) return;
      draw();
      // The answer opens it for somebody who looks at this window. Somebody who works in another one keeps it, and finds the button here.
      if (waited && door.state === 'in' && win.frame.classList.contains('active')) { await Promise.all([askTree(), askDesk()]); if (!signal.aborted) { say(DOOR.joined(door.name)); enter(); } }
    } catch (e) {
      if (signal.aborted) return;
      win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e, DOOR.gone)), button('retry', DOOR.again, { press: () => void load() })));
    }
  }
  await load();
  await pictured(win.body);
  // Enter does what the framed button does.
  win.frame.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === win.frame && !e.repeat) { e.preventDefault(); win.body.querySelector<HTMLElement>('.connection .default')?.click(); }
  }, { signal });
  return { wants: ['board', 'desk', `notices:${id}`], refresh: load, focus: () => win.frame.focus({ preventScroll: true }) };
}
