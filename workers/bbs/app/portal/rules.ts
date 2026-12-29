// follows: rule
// What the folders of the portal work out, with no page and no network: the counts, the order, the filter, the map and the sentences of a film.
import type { Film, Marked, Part, Place, PortalFile } from '../../src/shapes/agent';

export type Mine = Readonly<Record<string, Marked>> | null;
export type Dot = readonly [x: number, y: number];
export const yesOf = ({ votes }: PortalFile): number => ('yes' in votes ? votes.yes : 0);
export const noOf = ({ votes }: PortalFile): number => ('no' in votes ? votes.no : 0);
export const upsOf = ({ votes }: PortalFile): number => ('ups' in votes ? votes.ups : 0);
export const saidOf = (mine: Mine, file: PortalFile): Marked | null => (mine && Object.hasOwn(mine, file.id) ? mine[file.id]! : null);

/** The last part of the place gives the country. Common US abbreviations share one entry in the country list. */
export const countryOf = ({ place }: PortalFile): string => (place.split(', ').pop() ?? '').replace(/^(USA|US|U\.S\.A?\.?)$/, 'United States');
export const whereOf = ({ place, year }: PortalFile): string => [place, year].filter(Boolean).join(', ');
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const lengthOf = ({ intro, parts }: Film): number => intro.dur + parts.reduce((all, one) => all + one.dur, 0);
/** Only an address of the web becomes a link. */
export const webOf = (url: string): string => (/^https?:\/\//i.test(url) ? url : '');
export const paragraphs = (text: string): readonly string[] => text.split(/\n+/).map((one) => one.trim()).filter(Boolean);

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** The letters begin a word of the name, of the place, of the year or of the author, or they stand anywhere in the name and in the country. */
export function matches(file: PortalFile, letters: string): boolean {
  const asked = plain(letters.trim());
  if (!asked) return true;
  return plain(`${file.name} ${file.place} ${countryOf(file)} ${file.year} ${file.by}`).split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(asked))
    || plain(`${file.name} ${countryOf(file)}`).includes(asked);
}
export type Order = 'votes' | 'name';
interface Asked { readonly letters: string; /** Those without a vote of this agent. */ readonly left: boolean; readonly order: Order; readonly mine: Mine;
  /** The vote filter keeps the current file in view. The search text still applies. */ readonly now: string }
export function shownOf(files: readonly PortalFile[], { letters, left, order, mine, now }: Asked): PortalFile[] {
  const worth = (file: PortalFile): number => yesOf(file) + upsOf(file);
  return files.filter((file) => (!left || !saidOf(mine, file) || file.id === now) && matches(file, letters))
    .sort((a, b) => (order === 'votes' ? worth(b) - worth(a) : 0) || a.name.localeCompare(b.name));
}
/** The next file without a vote: after this one in the list, then from its beginning, then those that the filter hides. */
export function nextOf(files: readonly PortalFile[], shown: readonly PortalFile[], mine: Mine, now: string): PortalFile | null {
  const at = shown.findIndex((file) => file.id === now);
  return [...shown.slice(at + 1), ...shown.slice(0, Math.max(0, at)), ...files].find((file) => file.id !== now && !saidOf(mine, file)) ?? null;
}
export function countries(files: readonly PortalFile[]): readonly (readonly [name: string, count: number])[] {
  const all = new Map<string, number>();
  for (const name of files.map(countryOf).filter(Boolean)) all.set(name, (all.get(name) ?? 0) + 1);
  return [...all].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// ── The map: four units for a degree, from 170 degrees west and 84 north ──
export const MAP = { wide: 1400, high: 536, top: 24 } as const;
export const onMap = ({ lat, lon }: Place): Dot => [((lon + 530) % 360) * 4, (84 - lat) * 4];
/** The dots of the land: « x,y;x,y ». Anything else in the text is left out. */
export const landOf = (text: string): readonly Dot[] => text.split(';').flatMap((one): Dot[] => { const [, x, y] = /^\s*(\d{1,4}),(\d{1,4})\s*$/.exec(one) ?? []; return x && y ? [[Number(x),
  Number(y)]] : []; });
/** Pins that would cover each other step apart, and stay inside the map. */
export function apart(spots: readonly Dot[], near: number, wide: number, high: number, edge = 12): readonly Dot[] {
  const at = spots.map(([x, y]): [number, number] => [x, y]), inside = (n: number, end: number): number => Math.min(end - edge, Math.max(edge, n));
  for (let turn = 0; turn < 90; turn++) for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) {
    const dx = a[0] - b[0] || 0.1, dy = a[1] - b[1] || 0.1, far = Math.hypot(dx, dy);
    if (far >= near) continue;
    const push = (near - far) / 2 / far;
    a[0] = inside(a[0] + dx * push, wide); a[1] = inside(a[1] + dy * push, high); b[0] = inside(b[0] - dx * push, wide); b[1] = inside(b[1] - dy * push, high);
  }
  return at.map(([x, y]) => [inside(x, wide), inside(y, high)]);
}

// ── The film ──
/** Each sentence of a part, with the second where the voice begins it. Without the marks of the recording, the length of the words says it. */
export function sentencesOf({ text, marks, dur }: Pick<Part, 'text' | 'marks' | 'dur'>): readonly { readonly at: number; readonly text: string }[] {
  const all = text.match(/[^.?!]+[.?!]+\s*/g) ?? [text];
  let before = 0;
  return all.map((one, i) => { const at = marks.length === all.length ? marks[i]! : (before / Math.max(1, text.length)) * dur; before += one.length; return { at, text: one.trim() }; });
}
