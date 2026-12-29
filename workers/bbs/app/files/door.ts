// follows: rule, door
// What a viewer was given, read again before anything is asked: it comes back from a kept layout or from an address that somebody else wrote.
import { nameFor } from '../../src/files/kinds';
import { FILE_TYPES, type FileRef, type FileType } from '../../src/shapes/base';

export type Viewer = 'picture' | 'movie' | 'sound' | 'text';
/** Where a file hangs. A report, and the words under the viewer, need it. */
export type Hangs = { readonly in: 'conference'; readonly conference: string; readonly n: string } | { readonly in: 'mail'; readonly letter: string } | { readonly in: 'person' | 'draft' };
export interface Seen { readonly id: string; readonly href: string; readonly name: string; readonly size: number; readonly type: FileType | null; readonly hangs: Hangs }

const ours = new WeakSet<object>();
/** What a viewer needs to open a file, from what the board gave. */
export function givenOf(ref: FileRef, href: string): Record<string, string> {
  const given = { id: ref.id, href, name: ref.name, size: String(ref.size), type: ref.type };
  ours.add(given);
  return given;
}
/** An address and a kept layout say what somebody wrote. From them a viewer takes the place of the file alone, and asks the board for the rest. */
export const isOurs = (given: object): boolean => ours.has(given);

/** Only the doors of our files, and nothing after them. */
export function hangsAt(href: string): Hangs | null {
  const [, place = '', a = '', b = '', c] = /^\/files\/(mail|c|people|drafts)\/([\w-]{1,80})\/([\w-]{1,80})(?:\/([\w-]{1,80}))?$/.exec(href) ?? [];
  if (place === 'c') return c && /^\d{1,9}$/.test(b) ? { in: 'conference', conference: a, n: b } : null;
  if (!place || c) return null;
  return place === 'mail' ? { in: 'mail', letter: a } : { in: place === 'people' ? 'person' : 'draft' };
}
export function seenOf(given: Readonly<Record<string, string>>): Seen | null {
  const { id = '', href = '', name = '', size = '', type = '' } = given, hangs = hangsAt(href);
  const known = FILE_TYPES.find((t) => t === type);
  return hangs && known && id && name && /^\d{1,12}$/.test(size) ? { id, href, name, size: Number(size), type: known, hangs } : null;
}
/** What the board says of a file in the headers of its answer. It keeps each file under a name that ends with its type. */
export function toldBy(headers: Pick<Headers, 'get'>, href: string, hangs: Hangs): Seen {
  const of = (header: string, what: RegExp): string => what.exec(headers.get(header) ?? '')?.[1] ?? '';
  const name = decodeURIComponent(of('content-disposition', /filename\*=UTF-8''([^;]+)$/)) || 'file', size = Number(of('content-range', /\/(\d+)$/) || headers.get('content-length'));
  return { id: href.slice(href.lastIndexOf('/') + 1), href, name, size, type: FILE_TYPES.find((t) => nameFor(name, t) === name) ?? null, hangs };
}
/** The words of a text file. It says with its first bytes that it is UTF-16. A text that is no UTF-8 comes from an older computer. A character cut at the end is left out. */
export function wordsIn(bytes: Uint8Array): string {
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : null;
  try { return new TextDecoder(wide ?? 'utf-8', { fatal: !wide }).decode(bytes, { stream: true }); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}
/** What the report screen reads. A picture of a profile is reported with the profile. */
export function reportOf({ id, name, hangs }: Pick<Seen, 'id' | 'name' | 'hangs'>): Readonly<Record<string, string>> | null {
  if (hangs.in === 'conference') return { kind: 'file', file: id, conference: hangs.conference, post: hangs.n, name };
  return hangs.in === 'mail' ? { kind: 'file', file: id, letter: hangs.letter, name } : null;
}
/** The kind of a file of this computer, from what the browser says of it. Null: no viewer shows it. */
export function localKind(type: string): 'picture' | 'movie' | 'sound' | null {
  const [kind] = type.split('/');
  return type === 'image/svg+xml' ? null : kind === 'image' ? 'picture' : kind === 'video' ? 'movie' : kind === 'audio' ? 'sound' : null;
}
