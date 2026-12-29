// follows: simple, door
// A new conference, alone or inside another one, open to everybody or private.
import { call, newId } from '../kit/api';
import { tellTrouble, unsaved } from '../kit/ask';
import { area, bar, button, check, choice, field, form, panelhead, values, wrong } from '../kit/controls';
import { say } from '../kit/dom';
import { askDesk, askTree, quiet, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { openConference } from './acts';
import { learnView, nameOfConference } from './known';
import { MAKE } from './words';

function fill(win: Win): Drawn {
  const inside = win.given['inside'] ?? '', once = newId();
  let sending = false;
  async function send(): Promise<void> {
    const got = values(win.body), name = String(got['name'] ?? '').trim();
    if (sending) return;
    if (!name) { wrong(win.body, 'name', MAKE.noName); return; }
    wrong(win.body, 'name', '');
    sending = true; main.disabled = true;
    try {
      const view = await call('POST /api/conferences', {}, { name, about: String(got['about'] ?? '').trim(), parent: String(got['parent'] ?? '') || null, hidden: got['hidden'] === true,
        supervised: got['supervised'] === true, ...(got['library'] ? { kind: 'library' as const } : {}) }, { once });
      learnView(view);
      say(MAKE.made(view.name));
      void Promise.all([askTree(), askDesk()]).then(() => tell('board')).catch(quiet);
      await typed.close();
      openConference(view.id);
    } catch (e) { tellTrouble(win, e, { taken: MAKE.taken }); } finally { sending = false; main.disabled = false; }
  }
  const main = button('create', MAKE.make, { main: true, press: () => void send() });
  win.body.append(form(
    panelhead('board-new', MAKE.head, MAKE.under), field('name', MAKE.name, '', { max: 60, required: true }), area('about', MAKE.about, '', { max: 500 }),
    inside ? choice('parent', MAKE.where, [[inside, nameOfConference(inside)], ['', MAKE.top]], inside) : null,
    check('hidden', MAKE.hidden), check('supervised', MAKE.supervised), check('library', MAKE.library), bar(button('close', MAKE.cancel), main)));
  const typed = unsaved(win);
  return { leaving: typed.leaving, focus: () => win.body.querySelector('input')?.focus() };
}
export const make: Screen = { kind: 'new-conference', box: [214, 84, 520, 476], title: MAKE.title, fill };
