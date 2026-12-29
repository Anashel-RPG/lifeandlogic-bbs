// follows: simple, door
// The files of the page: the library, the viewers, and what the menus do with a file. The server asks the right again at each act.
import { call } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { say } from '../kit/dom';
import { open } from '../kit/port';
import { tell } from '../kit/store';
import type { Command, Part, Place } from '../kit/types';
import { reportOf, hangsAt } from './door';
import { download, files, libraryAt, opens, rowAt, view } from './library';
import { viewerOf } from '../mail/envelope';
import { fileIn, viewers } from './viewer';
import { LIB } from './words';

/** The file of a message, chosen in a window of another area: its row holds its own button and its own link. */
const nodeAt = (at: Place): HTMLElement | null => {
  const item = at.chosen[0] ?? '';
  return item.startsWith('file:') && at.kind !== 'files' ? at.win?.body.querySelector<HTMLElement>(`[data-item="${CSS.escape(item)}"]`) ?? null : null;
};
const linkAt = (at: Place): HTMLAnchorElement | null => nodeAt(at)?.querySelector<HTMLAnchorElement>('a[download]') ?? null;

/** Name, address and place of the file that the person points at, wherever it is. */
function fileAt(at: Place): { readonly id: string; readonly name: string; readonly href: string } | null {
  const seen = fileIn(at.win), row = rowAt(at), here = libraryAt(at), link = linkAt(at);
  if (seen) return seen;
  if (row && here && opens(here, row)) return { id: row.file.id, name: row.file.name, href: row.file.path };
  return link ? { id: at.chosen[0]!.slice(5), name: link.download, href: new URL(link.href).pathname } : null;
}
function report(at: Place): Readonly<Record<string, string>> | null {
  const file = fileAt(at), hangs = file ? hangsAt(file.href) : null;
  return file && hangs ? reportOf({ ...file, hangs }) : null;
}
async function approve(at: Place): Promise<void> {
  const here = libraryAt(at)!, row = rowAt(at)!;
  try { await call('POST /api/conferences/:id/decide', { id: here.id }, { n: row.n, yes: true }); say(LIB.approved(row.file.name)); tell(`conf:${here.id}`); } catch (e) { tellTrouble(at.win!, e); }
}
/** The post of a file has its description, its history, and what those who look after the library may do. */
const inPost = (name: string, can: (at: Place) => boolean): Command => ({
  name, can: (at) => rowAt(at) !== null && opens(libraryAt(at)!, rowAt(at)!) && can(at),
  run: (at) => void open('post', { id: libraryAt(at)!.id, n: String(rowAt(at)!.n) }, { from: at.from }),
});
const about = (kind: string, can: (at: Place) => boolean): Command => ({
  name: kind, can: (at) => libraryAt(at)?.view != null && can(at), run: (at) => void open(kind, { id: libraryAt(at)!.id }, { from: at.from }),
});

const commands: readonly Command[] = [
  { name: 'open', can: (at) => { const row = rowAt(at); return row ? viewerOf(row.file.type) !== null && opens(libraryAt(at)!, row) : nodeAt(at)?.querySelector('button') != null; },
    run: (at) => { const row = rowAt(at); if (row) view(libraryAt(at)!, row, at.from); else nodeAt(at)!.querySelector('button')!.click(); } },
  { name: 'download', can: (at) => fileAt(at) !== null, run: (at) => { const { name, href } = fileAt(at)!; download(name, href); } },
  { name: 'attach', can: (at) => libraryAt(at)?.view?.can.post === true, run: (at) => libraryAt(at)!.pick() },
  { name: 'report', can: (at) => report(at) !== null, run: (at) => void open('report', report(at)!, { from: at.from }) },
  { name: 'approve', can: (at) => rowAt(at)?.pending === true && libraryAt(at)?.view?.can.approve === true, run: approve },
  inPost('refuse', (at) => rowAt(at)?.pending === true && libraryAt(at)?.view?.can.approve === true),
  inPost('remove', (at) => libraryAt(at)?.view?.can.remove === true),
  inPost('history', () => true),
  about('about', () => true), about('access', (at) => libraryAt(at)?.view?.can.rights === true),
];
export const part: Part = { screens: [files, ...viewers], commands };
