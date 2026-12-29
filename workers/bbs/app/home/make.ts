// follows: simple, door
// « Create My BBS »: one for each member. It opens on its splash, and its icon stands on the Desktop behind the windows.
import { ENTRIES } from '../../src/shapes/home';
import { boardChanged } from '../conf/leaving';
import { learnView } from '../conf/known';
import { addShortcut } from '../desk/shortcuts';
import { call, newId } from '../kit/api';
import { tellTrouble, unsaved } from '../kit/ask';
import { bar, button, form, radios, values, wrong } from '../kit/controls';
import { h, say } from '../kit/dom';
import { open } from '../kit/port';
import { askDesk, askTree } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { lookForm } from './look';
import { ENTRY_MORE, ENTRY_NAMES, MAKE } from './words';

function fill(win: Win): Drawn {
  const once = newId(), look = lookForm(win, { name: '', about: '', icon: 'desktop', theme: 'harbour', art: 'icon' },
    radios('entry', MAKE.entry, ENTRIES.map((one) => [one, ENTRY_NAMES[one], ENTRY_MORE[one]] as const), 'open'));
  let sending = false;
  async function send(): Promise<void> {
    const what = look.read();
    if (sending) return;
    if (!what.name) { wrong(win.body, 'name', MAKE.noName); return; }
    wrong(win.body, 'name', '');
    sending = true; main.disabled = true;
    try {
      if (!(await look.ready())) return;
      let view = await call('POST /api/homes', {}, { ...what, entry: values(look.node)['entry'] as (typeof ENTRIES)[number] }, { once });
      const picture = look.picture();
      if (picture) { view = await call('PUT /api/homes/:id/dress', { id: view.id }, { theme: what.theme, art: what.art, picture }); look.kept(); }
      learnView(view);
      await Promise.all([askTree(), askDesk()]);
      await addShortcut({ kind: 'conference', target: view.id });
      boardChanged();
      say(MAKE.made(view.name));
      await typed.close();
      void open('home', { id: view.id });
    } catch (e) { tellTrouble(win, e, { taken: MAKE.taken }); } finally { sending = false; main.disabled = false; }
  }
  const main = button('create', MAKE.make, { main: true, press: () => void send() });
  win.body.append(form(look.node, bar(h('span', { class: 'grow' }), button('close', MAKE.cancel), main)));
  const typed = unsaved(win, { more: () => `${look.icon()}|${look.picture()}` });
  return { leaving: typed.leaving, focus: () => win.body.querySelector('input')?.focus() };
}
export const make: Screen = { kind: 'home-new', box: [140, 48, 720, 530], title: MAKE.title, fill };
