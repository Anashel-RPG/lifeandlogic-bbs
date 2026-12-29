// follows: rule
// What MailBox shows: the letters of the board, with what this device holds and the board does not have yet. No page and no network here.
import type { SortBy } from '../../src/shapes/base';
import type { Folder, LetterRow } from '../../src/shapes/mail';
import type { Held } from './pen';

/** `here`: this device alone has these words. `waiting`, `returned`: a message in the row of this device. */
export interface Shown extends LetterRow { readonly here?: boolean; readonly row?: 'waiting' | 'returned' }
interface InRow { readonly id: string; readonly title: string; readonly to: string; readonly at: number; readonly state: 'waiting' | 'leaving' | 'returned';
  readonly draft: { readonly body: string; readonly files: readonly string[]; readonly priority: LetterRow['priority'] } }

const toOf = (d: Held): string => [...d.content.to, ...d.content.cc, ...d.content.bcc].map((a) => a.name).join(', ');
const heavy = (text: string): number => new TextEncoder().encode(text).length;
const draftRow = (d: Held): Shown => ({ id: d.id, way: 'draft', who: toOf(d), subject: d.content.subject, at: d.at, size: heavy(d.content.body), unread: false,
  files: d.content.files.length, priority: d.content.priority, folder: 'mailbox', here: true });
const waitingRow = (w: InRow): Shown => ({ id: w.id, way: 'draft', who: w.to, subject: w.title, at: w.at, size: heavy(w.draft.body), unread: false, files: w.draft.files.length,
  priority: w.draft.priority, folder: 'mailbox', row: w.state === 'returned' ? 'returned' : 'waiting' });

/** The same number is one line. The row of this device says it best, then its own words, then the board. `held` are drafts that no window shows. */
export function joined(board: readonly LetterRow[], held: readonly Held[], row: readonly InRow[]): readonly Shown[] {
  const mine = new Map<string, Shown>(), gone = new Set(held.filter((d) => d.discarded).map((d) => d.id));
  for (const d of held) if (d.dirty && !d.discarded) mine.set(d.id, draftRow(d));
  for (const w of row) mine.set(w.id, waitingRow(w));
  const all = board.filter((r) => !gone.has(r.id)).map((r): Shown => { const own = r.way === 'draft' ? mine.get(r.id) : undefined; mine.delete(r.id); return own ?? r; });
  return [...[...mine.values()].sort((a, b) => b.at - a.at), ...all];
}
/** The order of the board, for what is here while the board cannot be reached. */
export function ordered(rows: readonly Shown[], by: SortBy, down: boolean): readonly Shown[] {
  const words = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true }), way = down ? -1 : 1;
  return [...rows].sort((a, b) => way * (by === 'size' || by === 'at' ? a[by] - b[by] : words.compare(a[by], b[by])) || b.at - a.at || (a.id < b.id ? -1 : 1));
}
/** The folders inside this one. MailBox holds the first ones, and the Trash when it has something. */
export const inside = (all: readonly Folder[], parent: string | null): readonly Folder[] => all.filter((f) => f.id !== 'mailbox' && f.parent === parent && (f.id !== 'trash' || f.count > 0))
  .sort((a, b) => Number(a.id === 'trash') - Number(b.id === 'trash') || a.name.localeCompare(b.name));
/** « Letters / 1999 / Harbour »: where a folder is. A folder never goes inside itself. */
export function paths(all: readonly Folder[], without: ReadonlySet<string> = new Set()): readonly { readonly id: string; readonly path: string; readonly depth: number }[] {
  const out: { id: string; path: string; depth: number }[] = [];
  const walk = (parent: string | null, path: string, depth: number): void => {
    for (const f of inside(all, parent)) if (f.id !== 'trash' && !without.has(f.id) && depth < 20) { const now = path ? `${path} / ${f.name}` : f.name;
      out.push({ id: f.id, path: now, depth }); walk(f.id, now, depth + 1); }
  };
  walk(null, '', 0);
  return out;
}
/** The next unread one after the open one, then from the beginning. */
export function nextOf(rows: readonly LetterRow[], after: string | null): LetterRow | null {
  const at = after ? rows.findIndex((r) => r.id === after) : -1, turn = [...rows.slice(at + 1), ...rows.slice(0, Math.max(0, at))];
  return turn.find((r) => r.unread && r.way === 'in') ?? null;
}
