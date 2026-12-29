// follows: simple, door
// « Customize My BBS »: its look, its folders and its members. The server decides again who may change it.
import type { ConferenceChange, ConferenceView } from '../../src/shapes/conf';
import { dropConference } from '../conf/about';
import { askView, learnView, nameOfConference, viewOf } from '../conf/known';
import { boardChanged } from '../conf/leaving';
import { call, wordsFor } from '../kit/api';
import { tellTrouble, unsaved, type Unsaved } from '../kit/ask';
import { bar, button, form, tabs, wrong } from '../kit/controls';
import { h, say } from '../kit/dom';
import { tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { foldersOf, type Folders } from './folders';
import { lookForm } from './look';
import { membersOf, type Members } from './members';
import { EDIT, MAKE } from './words';

const PARTS = [['look', EDIT.look], ['folders', EDIT.folders], ['members', EDIT.members]] as const;
async function fill(win: Win): Promise<Drawn> {
  const id = win.given['id'] ?? '', { signal } = win;
  let typed: Unsaved | null = null, folders: Folders | null = null, members: Members | null = null, sending = false;

  function show(view: ConferenceView): void {
    const { name, about, icon } = view, { theme, art, picture } = view.home!, look = lookForm(win, { name, about, icon, theme, art }, null, picture ? `${picture.path}?show=1` : null);
    const main = button('save', EDIT.save, { main: true, press: () => void save() });
    folders = foldersOf(win, id);
    members = membersOf(win, id);
    const foot = {
      look: bar(button('delete-conference', EDIT.drop, { press: () => void drop() }), h('span', { class: 'grow' }), button('close', EDIT.cancel), main),
      other: bar(h('span', { class: 'grow' }), button('close', EDIT.close, { main: true })),
    };
    const parts: Readonly<Record<string, HTMLElement>> = { look: look.node, folders: folders.node, members: members.node }, first = win.given['part'] ?? 'look';
    // The buttons of the part that shows are the last thing of the form, and they stay in sight.
    const all = form(tabs(EDIT.tabs, PARTS, first in parts ? first : 'look', (part) => turn(part), signal).node, ...Object.values(parts));
    const turn = (part: string): void => {
      for (const [key, node] of Object.entries(parts)) node.hidden = key !== part;
      (part === 'look' ? foot.other : foot.look).remove(); all.append(part === 'look' ? foot.look : foot.other); win.body.scrollTop = 0;
    };
    win.title(EDIT.title(name));
    win.body.replaceChildren(all);
    turn(first in parts ? first : 'look');
    folders.draw();
    typed = unsaved(win, { more: () => `${look.icon()}|${look.picture()}|${folders?.typed() ?? ''}` });

    async function save(): Promise<void> {
      const now = look.read(), was = viewOf(id) ?? view;
      if (sending) return;
      if (!now.name) { wrong(win.body, 'name', MAKE.noName); return; }
      // Only what changed leaves: another person who runs it may have changed the rest meanwhile.
      const change = Object.fromEntries((['name', 'about', 'icon'] as const).filter((key) => now[key] !== was[key]).map((key) => [key, now[key]])) as ConferenceChange;
      sending = true; main.disabled = true;
      try {
        if (!(await look.ready())) return;
        const chosen = look.picture();
        if (Object.keys(change).length) learnView(await call('PUT /api/conferences/:id', { id }, change));
        if (now.theme !== was.home?.theme || now.art !== was.home?.art || chosen !== undefined) {
          learnView(await call('PUT /api/homes/:id/dress', { id }, { theme: now.theme, art: now.art, ...(chosen !== undefined && { picture: chosen }) }));
          look.kept();
        }
        boardChanged();
        tell(`rights:${id}`);
        say(EDIT.saved);
        await typed?.close();
      } catch (e) { tellTrouble(win, e, { taken: MAKE.taken }); } finally { sending = false; main.disabled = false; }
    }
    async function drop(): Promise<void> { if (!sending) { sending = true; try { await dropConference(viewOf(id) ?? view, win); } finally { sending = false; } } }
  }
  async function load(): Promise<void> {
    try {
      const view = await askView(id, signal);
      if (signal.aborted) return;
      if (!view.home || !view.can.rights) { win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(null)))); return; }
      show(view);
      await members?.load();
    } catch (e) {
      if (!signal.aborted) win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e)), button('retry', EDIT.again, { press: () => void load() })));
    }
  }
  await load();
  return {
    wants: [`rights:${id}`], leaving: () => !viewOf(id) || !typed || typed.leaving(), focus: () => win.body.querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true }),
    // What is typed stays. The folders and the requests come again.
    async refresh() { try { await askView(id, signal); folders?.draw(); members?.draw(); await members?.load(); } catch { /* the next act says it */ } },
  };
}
export const edit: Screen = { kind: 'home-edit', box: [122, 40, 740, 560], title: (given) => EDIT.title(nameOfConference(given['id'] ?? '')), fill };
