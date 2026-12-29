// follows: simple, quiet
// The window of a BBS: its welcome, then its first window with the folders and the messages. Each folder opens in a window of its own.
import { listIn } from '../conf/list';
import { askView, nameOfConference, viewOf } from '../conf/known';
import { button, type Row } from '../kit/controls';
import { h } from '../kit/dom';
import { isInside } from '../kit/homes';
import { open } from '../kit/port';
import { conferences, hello, inHome, isUnread, quiet } from '../kit/store';
import type { Drawn, Given, Screen, Win } from '../kit/types';
import { welcome } from './welcome';
import { DOOR } from './words';

const TOOLS = 'compose reply next flag search history directory files help';
/** The name of a folder, for a window that shows one. */
const folderOf = ({ id = '', folder = '' }: Given): string | undefined => viewOf(id)?.home?.folders.find((one) => one.id === folder)?.name;
const titleOf = (given: Given): string => folderOf(given) ?? nameOfConference(given['id'] ?? '');

async function fill(win: Win): Promise<Drawn> {
  const { id = '', folder = '' } = win.given;
  // A window that comes back after a reload may be the one of a BBS that this person left, or that closed meanwhile.
  if (!isInside(win.given) || !conferences().some((one) => one.id === id)) return welcome(win, id);
  // A folder that shows the portal, or a calendar, is another window. After a reload the page knows nothing of this BBS yet, and it asks. What the board refuses, the list below says.
  if (folder) {
    if (!viewOf(id)) await askView(id, win.signal).catch(quiet);
    const shelf = viewOf(id)?.home?.folders.find((one) => one.id === folder)?.shelf;
    if (shelf === 'events') return (await import('../dates/calendar')).calendarIn(win, { id, name: () => titleOf(win.given), writes: () => viewOf(id)?.can.approve === true });
    if (shelf && hello.get()?.board.portal) return (await import('../portal/folder')).shelfIn(win, id, folder, shelf);
  }
  // The site of the portal stands first, with its own mark. A double click asks before it leaves the board.
  const portal = (): boolean => !folder && hello.get()?.board.portal !== undefined && conferences().some((one) => one.id === id && one.home?.portal);
  const site = (): readonly Row[] => (portal() ? [{ id: `site:${id}`, icon: 'portal-site', cells: [nameOfConference(id)], say: DOOR.site }] : []);
  const rows = (): readonly Row[] => [...site(), ...folders()], folders = (): readonly Row[] => (viewOf(id)?.home?.folders ?? []).filter((one) => one.parent === (folder || null))
    .map((one) => ({ id: `place:${id}:${one.id}`, icon: one.icon, cells: [one.name], unread: one.last > 0 && Boolean(inHome(id)) && isUnread(id, one.last) }));
  const visiting = h('div', { class: 'banner', data: { kind: 'calm' } }, h('p', {}, DOOR.visiting), button('join-home', DOOR.join));
  const said = h('p', {}), waiting = h('div', { class: 'banner', data: { kind: 'calm' } }, said, button('answer-asks', DOOR.answer, { press: () => void open('home-edit', { id, part: 'members' }) }));
  return listIn(win, {
    folder: folder || 'front', tools: TOOLS, rows, title: () => titleOf(win.given), above: h('div', {}, visiting, waiting),
    drawn() {
      visiting.hidden = Boolean(inHome(id));
      const asks = viewOf(id)?.home?.asks ?? 0;
      waiting.hidden = !asks || Boolean(folder);
      said.textContent = DOOR.waits(asks);
    },
  });
}
export const home: Screen = { kind: 'home', box: [122, 60, 772, 640], card: (given) => (isInside(given) ? null : [700, 560]), title: titleOf, fill };
