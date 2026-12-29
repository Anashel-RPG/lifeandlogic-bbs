// follows: view, shape, simple
// What everybody may see: the conferences that are not hidden, the rooms, the notices. One row for each, written by its own object, and the tree is drawn from them.
import type { Step } from '#hub-core/steps';
import type { At } from '../shapes/base';
import type { Branch, RoomRow, Tree } from '../shapes/conf';
import type { BoardDress, HomeCard } from '../shapes/home';

export const TREE: readonly Step[] = [
  { name: 'board-tree', sql: `CREATE TABLE branches (id TEXT PRIMARY KEY, name TEXT NOT NULL, parent TEXT, about TEXT NOT NULL, icon TEXT NOT NULL, kind TEXT NOT NULL, open INTEGER NOT NULL,
      last INTEGER NOT NULL, at INTEGER NOT NULL, place INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE rooms (id TEXT PRIMARY KEY, name TEXT NOT NULL, about TEXT NOT NULL, here INTEGER NOT NULL) WITHOUT ROWID` },
  // What the operator told everybody. The newest one is on the board, and an empty text takes it down.
  { name: 'board-notices', sql: 'CREATE TABLE notices (id TEXT PRIMARY KEY, text TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID; CREATE INDEX notices_at ON notices (at)' },
  // What the open lines have not heard yet. `mark` grows, so that the same thing asked again during a sending is told again.
  { name: 'board-news', sql: 'CREATE TABLE news (kind TEXT NOT NULL, id TEXT NOT NULL, mark INTEGER NOT NULL, PRIMARY KEY (kind, id)) WITHOUT ROWID' },
  // The card of the BBS of a member, as text.
  { name: 'board-homes', sql: 'ALTER TABLE branches ADD COLUMN home TEXT' },
];

/** The tree goes to every page, so the text of « About » is cut there. The conference gives it whole. */
const ABOUT = 300, CARD = 120;
/** A BBS of a member that shows its card to everybody and its inside to those who are in. */
export const isCard = ({ home }: Pick<Branch, 'home'>): boolean => home !== undefined && home.entry !== 'open';
/** The conferences that every member may read: the card of a BBS that one asks to join is left out. Each conference still checks the reader's rights itself. */
export const readable = (tree: Tree): Tree => ({ ...tree, conferences: tree.conferences.filter((c) => !isCard(c)) });
export const short = (text: string, most = ABOUT): string => (text.length <= most ? text : `${text.slice(0, most - 2).trimEnd()} …`);

type Row = Record<string, SqlStorageValue>;
interface BranchRow extends Row {
  id: string; name: string; parent: string | null; about: string; icon: string; kind: string; open: number; last: number; at: number; place: number; home: string | null;
}
const NAMES = ['name', 'parent', 'about', 'icon', 'kind', 'open', 'last', 'at', 'place', 'home'] as const;

/** Writes one conference as it is now. False when nothing changed. */
export function putBranch(sql: SqlStorage, b: Branch): boolean {
  const next = [b.name, b.parent, short(b.about, b.home ? CARD : ABOUT), b.icon, b.kind, b.open ? 1 : 0, b.last, b.at, b.order, b.home ? JSON.stringify(b.home) : null];
  const [was] = sql.exec<BranchRow>('SELECT * FROM branches WHERE id = ?', b.id).toArray();
  if (was && NAMES.every((name, i) => was[name] === next[i])) return false;
  sql.exec(`INSERT OR REPLACE INTO branches (id, ${NAMES.join(', ')}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, b.id, ...next);
  return true;
}
export const dropBranch = (sql: SqlStorage, id: string): boolean => sql.exec('DELETE FROM branches WHERE id = ?', id).rowsWritten > 0;
/** The tree shows it, and every member may read it. The card of a BBS that one asks to join says nothing of what is written there. */
export function hasBranch(sql: SqlStorage, id: string): boolean {
  const [row] = sql.exec<{ home: string | null }>('SELECT home FROM branches WHERE id = ?', id).toArray();
  return row !== undefined && !isCard({ ...(row.home && { home: JSON.parse(row.home) as HomeCard }) });
}
export const moveBranch = (sql: SqlStorage, id: string, last: number, at: At): boolean =>
  sql.exec('UPDATE branches SET last = ?, at = ? WHERE id = ? AND (last <> ? OR at <> ?)', last, at, id, last, at).rowsWritten > 0;

/** « same »: nothing changed. « here »: only the number of people did. */
export function putRoom(sql: SqlStorage, id: string, row: RoomRow | null): 'same' | 'here' | 'changed' {
  const [was] = sql.exec<{ name: string; about: string; here: number }>('SELECT name, about, here FROM rooms WHERE id = ?', id).toArray();
  if (!row) { if (was) sql.exec('DELETE FROM rooms WHERE id = ?', id); return was ? 'changed' : 'same'; }
  const about = short(row.about), alike = was?.name === row.name && was.about === about;
  if (alike && was.here === row.here) return 'same';
  sql.exec('INSERT OR REPLACE INTO rooms (id, name, about, here) VALUES (?, ?, ?, ?)', id, row.name, about, row.here);
  return alike ? 'here' : 'changed';
}

/** A conference inside a closed one shows at the top: the number of the closed one is told to nobody. */
export function drawTree(sql: SqlStorage, v: number, dress?: BoardDress): Tree {
  const rows = sql.exec<BranchRow>('SELECT * FROM branches ORDER BY place, name, id').toArray(), known = new Set(rows.map((r) => r.id));
  return {
    v,
    conferences: rows.map(({ id, name, parent, about, icon, kind, open, last, at, place, home }) => ({
      id, name, about, icon, last, at, order: place, open: open === 1, kind: kind as Branch['kind'], parent: parent !== null && known.has(parent) ? parent : null,
      ...(home && { home: JSON.parse(home) as HomeCard }),
    })),
    rooms: sql.exec<Row & RoomRow>("SELECT id, name, about, here FROM rooms ORDER BY id <> 'r-main', name, id").toArray(),
    ...(dress && { dress }),
  };
}
/** What somebody with no account sees: the conferences that a visitor may read, and no trace of the others. The open rooms too, with how many people are in each one. */
export function forVisitors(tree: Tree): Tree {
  const open = tree.conferences.filter((c) => c.open), known = new Set(open.map((c) => c.id));
  return { ...tree, conferences: open.map((c) => (c.parent === null || known.has(c.parent) ? c : { ...c, parent: null })) };
}
