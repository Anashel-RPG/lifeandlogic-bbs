// follows: simple, view
// The home screen, whose title is the name of the board: its objects in lines, « Create My BBS » until this member has one, the divider, then its own announcements. A phone leaves the shortcuts and « Create My BBS » to the computer.
import { OWN } from '../../src/words/links';
import { bands, button, divider, iconGrid, type Row } from '../kit/controls';
import { h } from '../kit/dom';
import { pictured } from '../kit/icons';
import { desk, hello, marks, me, settings, tree } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { count, number } from '../kit/words';
import { newsList } from './news';
import { AHEAD, BOARD, drawingOf, MINE, THINGS } from './rules';
import { askFolders, mayMake, once, onlyOne, unreadIn } from './things';
import { SAY } from './words';

export const TOOLS = 'compose reply next flag search history directory chat files help';

const titleNow = (): string => hello.get()?.board.name || BOARD.label;

async function fill(win: Win): Promise<Drawn> {
  const { signal } = win, only = onlyOne(() => [objects, news.list]), objects = iconGrid({ label: SAY.homeIcons, class: 'six', signal, chose: only(() => objects) });
  const news = newsList(win, OWN.home, only(() => news.list), () => heads());
  const visit = h('div', { class: 'banner', data: { kind: 'calm' } }, h('p', {}, SAY.visiting), button('login', SAY.signIn));

  function heads(): void {
    const who = me(), files = news.count();
    win.title(titleNow());
    bands(win, {
      tools: `${TOOLS} profile settings`, bottom: titleNow(), brief: '',
      summary: [`${BOARD.label} \u00a0 ${SAY.heldFiles(number(files), files === 1, news.more())} \u00a0 ${SAY.heldIcons(THINGS.length + (mayMake() ? 1 : 0))} `,
        [h('button', { type: 'button', class: 'bare', data: { go: who ? 'profile' : 'login', ...(who && { member: '' }) } }, who ? who.name : SAY.signIn)]],
    });
  }
  function draw(): void {
    const chosen = settings().deskIcons, visitor = !me();
    visit.hidden = !visitor;
    objects.draw([...THINGS, ...(mayMake() ? [MINE] : [])].map((t): Row => ({
      id: `desk:${t.key}`, icon: drawingOf(t.key, t.icon, chosen), unread: unreadIn(t.key) > 0, cells: [t.label], ...(t === MINE ? { class: 'wide-only' } : {}), ...(visitor && t.member ? { say: SAY.needs } : {}),
    })));
    heads();
  }
  const again = once(() => { draw(); news.draw(); }, signal);
  draw();
  for (const one of [desk, marks, tree, hello] as const) one.watch(again, signal);
  tree.watch(() => { if (tree.get()) void news.ask(); }, signal);
  void news.ask(true);
  // The names of the objects come with their pictures. News arrives after them, and says that it is on its way.
  await pictured(objects.node);
  win.body.classList.add('parted');
  if (!signal.aborted) win.body.append(visit, news.trouble, objects.node, divider(), news.node);
  return {
    wants: ['desk', 'board', 'mail', `conf:${OWN.home}`], chosen: () => [...objects.chosen(), ...news.list.chosen()], focus: objects.focus,
    // The background shows the shortcuts, and what is unread in a folder comes with this window.
    async refresh(heard) { if (heard !== 'board') await askFolders(signal); draw(); await news.ask(heard.startsWith('conf:')); },
  };
}
/** Between the icons of the left side and those of the right one, on the smallest computer. */
export const desktop: Screen = { kind: 'desktop', box: (look) => (look === 'early' ? [108, 66, 662, 498] : [122, 66, 716, 498]), title: titleNow, who: 'anybody', drawings: AHEAD, fill };
