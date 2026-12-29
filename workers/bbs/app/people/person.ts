// follows: need, simple
// The profile of a member, and the acts on a person: block, unblock, open.
import type { Num } from '../../src/shapes/base';
import type { Profile } from '../../src/shapes/desk';
import { call, troubleOf } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bar, button, form } from '../kit/controls';
import { h, say, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import { open } from '../kit/port';
import { askDesk, isBlocked, me, member, onTold, quiet, tell } from '../kit/store';
import { bodyOf } from '../kit/text';
import type { Command, Place, Screen, Win } from '../kit/types';
import { day } from '../kit/words';
import { PERSON as W } from './words';

/** The names that this page has shown, for the sentence that follows a block. */
const names = new Map<Num, string>();
export const nameSeen = (id: Num, name: string): void => { names.set(id, name); };
const badge = (state: string, words: string): HTMLElement => h('span', { class: 'badge', data: { state } }, words);
export const pairs = (...rows: readonly (readonly [string, Kid] | null)[]): HTMLElement => h('dl', { class: 'pairs' }, rows.map((row) => row && [h('dt', {}, row[0]), h('dd', {}, row[1])]));
/** The picture of a profile, from its own door. Without one, the drawing of a person. */
export const portrait = (path: string | null, words: string): HTMLElement => (path ? h('img', { class: 'portrait', src: `${path}${path.startsWith('/') ? '?show=1' : ''}`, alt: words,
  width: 64, height: 64 }) : glyph('user'));

function draw(win: Win, seen: Profile): void {
  const { id, name, location, about, picture, since, online, chat } = seen, mine = id === me()?.id, barred = isBlocked(id) || seen.blocked;
  names.set(id, name);
  win.title(name);
  const acts = mine ? [button('close', W.close), button('profile', W.edit, { main: true })]
    : [button('report', W.report), button(barred ? 'unblock' : 'block', barred ? W.unblock : W.block), button('invite', W.invite, { disabled: barred || !chat || online === null }),
      button('compose', W.write, { main: true })];
  win.body.replaceChildren(form(
    h('div', { class: 'panelhead' }, portrait(picture?.path ?? null, W.picture(name)), h('div', {}, h('b', {}, name), barred ? h('p', {}, badge('suspended', W.blocked)) : location ? h('p', {},
      location) : null)),
    pairs(barred && location ? [W.location, location] : null, [W.since, day(since)], online === null ? null : [W.now, badge(online ? 'online' : 'offline', online ? W.online : W.away)], [W.chat,
      chat && online !== null ? W.free : W.notFree]),
    about ? bodyOf(about) : null, bar(...acts)));
}

export const person: Screen = {
  kind: 'person', title: W.title, box: [246, 118, 440, 360],
  async fill(win) {
    const id = win.given['id'] ?? '', read = () => call('GET /api/people/:id', { id }, undefined, { signal: win.signal });
    let last = '', failed = false;
    async function look(): Promise<void> {
      try {
        const seen = await read(), now = JSON.stringify([seen, isBlocked(id)]);
        if (failed) win.status('');
        failed = false;
        // The same profile leaves the window as it is, with the focus and the scroll.
        if (now !== last) { const held = win.frame.contains(document.activeElement); draw(win, seen); last = now;
          if (held && !win.frame.contains(document.activeElement)) win.frame.focus({ preventScroll: true }); }
      } catch (e) {
        if (troubleOf(e)?.code !== 'NOT_FOUND') { failed = true; tellTrouble(win, e); return; }
        last = '';
        win.body.replaceChildren(h('div', { class: 'empty' }, glyph('user'), h('p', {}, W.gone), button('close', W.close)));
      }
    }
    await look();
    onTold((word) => { if (word === `person:${id}`) void look(); }, win.signal);
    return { wants: ['desk', 'online'], refresh: look, chosen: () => [`person:${id}`], focus: () => win.body.querySelector<HTMLElement>('.default')?.focus() };
  },
};

// ── The acts on a person ──
const chosenIn = (at: Place): readonly Num[] => {
  const all = at.chosen.filter((item) => item.startsWith('person:')).map((item) => item.slice(7));
  return all.length ? all : at.kind === 'person' && at.given['id'] ? [at.given['id']] : [];
};
const others = (at: Place): readonly Num[] => chosenIn(at).filter((id) => id !== me()?.id);
const inList = (at: Place): boolean => at.kind === 'blocked';

/** The board first, then the Desktop, whose list of blocked people hides the posts and the lines everywhere. */
async function change(at: Place, ids: readonly Num[], yes: boolean): Promise<void> {
  try {
    for (const id of ids) await (yes ? call('POST /api/people/:id/block', { id }) : call('DELETE /api/people/:id/block', { id }));
  } catch (e) { if (at.win && troubleOf(e)) { tellTrouble(at.win, e); return; } throw e; }
  await askDesk().catch(quiet);
  tell('desk');
  const first = names.get(ids[0]!) ?? at.win?.frame.querySelector(`[data-item="person:${ids[0]}"]`)?.textContent ?? W.title,
    words = ids.length > 1 ? W.areFree(ids.length) : (yes ? W.isBlocked : W.isFree)(first);
  say(words);
  if (at.win && !at.win.signal.aborted) at.win.status(words);
}
export const acts: readonly Command[] = [
  { name: 'open', can: (at) => at.chosen.length === 1 && chosenIn(at).length === 1 && at.kind !== 'person', run: (at) => void open('person', { id: chosenIn(at)[0]! }, { from: at.from }) },
  { name: 'block', can: (at) => member() && !inList(at) && others(at).length === 1 && !isBlocked(others(at)[0]!), run: (at) => change(at, others(at), true) },
  { name: 'unblock', can: (at) => member() && others(at).length > 0 && (inList(at) || others(at).every(isBlocked)), run: (at) => change(at, others(at), false) },
];
