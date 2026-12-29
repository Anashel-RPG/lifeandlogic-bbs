// follows: simple, door
// What a conference is for, who may do what in it, and, for its controllers, the way to change it or to delete it.
import type { ConferenceChange, ConferenceView } from '../../src/shapes/conf';
import { call, wordsFor } from '../kit/api';
import { ask, tellBriefly, tellTrouble, unsaved, type Unsaved } from '../kit/ask';
import { area, bar, button, check, field, form, note, panelhead, values, wrong } from '../kit/controls';
import { h, say } from '../kit/dom';
import { open } from '../kit/port';
import { conferences, me, quiet, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { day, nameOf, number } from '../kit/words';
import { askView, forgetView, learnView, nameOfConference, viewOf } from './known';
import { boardChanged, closeAll, learnRights, leaveConference, showsLeave } from './leaving';
import { staysClosed } from './order';
import { ABOUT, LEAVE, LIST, MAKE, roleName } from './words';

/** Asks, then deletes a conference, or the BBS of a member, with what it holds. */
export async function dropConference(view: ConferenceView, win: Win): Promise<void> {
  const { id } = view;
  try {
    // The first question only counts what is inside. Nothing leaves before the yes.
    const { inside } = await call('DELETE /api/conferences/:id', { id }, {});
    if (await ask({ title: ABOUT.dropTitle, text: ABOUT.dropText(view.name, inside, view.hidden), choices: [['delete', ABOUT.dropIt], ['keep', ABOUT.keep]], main: 'keep',
      danger: 'delete' }) !== 'delete') return;
    await call('DELETE /api/conferences/:id', { id }, { sure: true });
    forgetView(id);
    say(ABOUT.dropped(view.name));
    await closeAll(id, win);
    boardChanged();
  } catch (e) { tellTrouble(win, e); }
}
async function fill(win: Win): Promise<Drawn> {
  const id = win.given['id'] ?? '', { signal } = win;
  let changing = false, sending = false, typed: Unsaved | null = null;

  function show(view: ConferenceView): void {
    const parent = conferences().find((c) => c.id === view.parent), pair = (name: string, value: string): HTMLElement[] => [h('dt', {}, name), h('dd', {}, value)];
    win.title(ABOUT.title(view.name));
    win.body.replaceChildren(form(
      panelhead(view.icon, view.name, view.about || ABOUT.none),
      h('dl', { class: 'pairs' }, pair(ABOUT.inside, parent?.name ?? ABOUT.top), pair(ABOUT.made, `${day(view.made)}, ${ABOUT.by} ${nameOf(view.by)}`), pair(ABOUT.messages, number(view.count)),
        ...(view.home ? [] : [pair(ABOUT.everyone, roleName(view.everyone)), pair(ABOUT.visitors, roleName(view.visitors))]), me() ? pair(ABOUT.you, roleName(view.role)) : null),
      (view.hidden && !view.home) || view.supervised ? note([view.hidden && !view.home ? ABOUT.hidden : '', view.supervised ? ABOUT.supervised : ''].filter(Boolean).join(' ')) : null,
      bar(view.can.rights ? button('change', ABOUT.change, { press: () => { if (view.home) { void open('home-edit', { id }); return; } changing = true; change(view); } }) : null, me() ? button('access', ABOUT.access) : null,
        showsLeave(view) ? button('leave', LEAVE.button, { press: () => void leaveConference(id, win) }) : null, h('span', { class: 'grow' }),
        button('close', ABOUT.close, { main: true }))));
  }
  function change(view: ConferenceView): void {
    const main = button('save', ABOUT.save, { main: true, press: () => void save(view) });
    win.body.replaceChildren(form(field('name', MAKE.name, view.name, { max: 60, required: true }), area('about', MAKE.about, view.about, { max: 500 }), check('hidden', MAKE.hidden, view.hidden),
      view.visitors === 'none' ? null : note(ABOUT.closing), check('supervised', MAKE.supervised, view.supervised),
      bar(button('delete-conference', ABOUT.drop, { press: () => void drop(view) }), h('span', { class: 'grow' }),
        button('cancel', ABOUT.cancel, { press: () => void back(view) }), main)));
    typed = unsaved(win);
    win.body.querySelector('input')?.focus();
  }
  /** « Cancel » loses what was typed as the close box does, so it asks the same question. */
  async function back(view: ConferenceView): Promise<void> { if (!(await leaving())) return; changing = false; show(view); focus(); }
  /** Nothing is left to save in a conference that was deleted here, or that this person can no longer open. */
  const leaving = (): boolean | Promise<boolean> => !changing || !viewOf(id) || !typed || typed.leaving();
  async function save(view: ConferenceView): Promise<void> {
    const got = values(win.body), next = { name: String(got['name'] ?? '').trim(), about: String(got['about'] ?? '').trim(), hidden: got['hidden'] === true, supervised: got['supervised'] === true };
    if (sending) return;
    if (!next.name) { wrong(win.body, 'name', MAKE.noName); return; }
    // Only what changed leaves: another controller may have changed the rest meanwhile.
    const changed = Object.fromEntries(Object.entries(next).filter(([key, value]) => view[key as keyof typeof next] !== value)) as ConferenceChange;
    sending = true;
    try {
      const now = Object.keys(changed).length ? await call('PUT /api/conferences/:id', { id }, changed) : view;
      learnView(now);
      changing = false;
      show(now);
      focus();
      if (staysClosed(changed, now)) tellBriefly(win, ABOUT.around, 12_000); else say(ABOUT.saved);
      tell(`rights:${id}`);
      boardChanged();
    } catch (e) { tellTrouble(win, e, { taken: MAKE.taken }); } finally { sending = false; }
  }
  async function drop(view: ConferenceView): Promise<void> { if (!sending) { sending = true; try { await dropConference(view, win); } finally { sending = false; } } }
  const focus = (): void => { (win.body.querySelector<HTMLElement>('.default') ?? win.frame).focus({ preventScroll: true }); };
  async function load(): Promise<void> {
    try {
      const view = await askView(id, signal);
      // Only a controller is asked about: the list says whether another one stays.
      if (view.role === 'controller' && view.hidden) await call('GET /api/conferences/:id/rights', { id }, {}, { signal }).then((all) => learnRights(id, all.rows, !all.next)).catch(quiet);
      if (!changing && !signal.aborted) show(view);
    } catch (e) {
      if (signal.aborted) return;
      if (viewOf(id)) { tellTrouble(win, e); return; }
      changing = false;
      win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e)), button('retry', LIST.again, { press: () => void load() })));
    }
  }
  const known = viewOf(id);
  if (known) show(known);
  await load();
  return { wants: [`rights:${id}`], refresh: load, leaving, focus };
}
export const about: Screen = { kind: 'about', box: [138, 132, 680, 404], title: (given) => ABOUT.title(nameOfConference(given['id'] ?? '')), who: 'anybody', fill };
