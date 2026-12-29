// follows: rule, door
// What a file is. Its first bytes decide, and its name must agree. No store, no clock.
import type { FileType } from '../shapes/base';

/** The endings of each type. The first one is what a name without an ending receives. */
const ENDINGS: Readonly<Record<FileType, readonly string[]>> = {
  png: ['png'], jpeg: ['jpg', 'jpeg', 'jpe', 'jfif'], gif: ['gif'], webp: ['webp'], txt: ['txt', 'text'], pdf: ['pdf'], zip: ['zip'], mp3: ['mp3'], wav: ['wav', 'wave'], mp4: ['mp4', 'm4v'],
};
export const PICTURES: readonly FileType[] = ['png', 'jpeg', 'gif', 'webp'];
/** The type that we say when we serve it. It is ours, and never the sender's word. */
export const MIME: Readonly<Record<FileType, string>> = {
  png: 'image/png', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', txt: 'text/plain; charset=utf-8', pdf: 'application/pdf', zip: 'application/zip',
  mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4',
};
/** What a browser plays in a window. Everything else downloads. */
export const SHOWN: readonly FileType[] = [...PICTURES, 'mp3', 'wav', 'mp4'];

const ENDING = /\.([a-z][a-z0-9]{0,9})$/i;
const endingOf = (name: string): string | null => ENDING.exec(name)?.[1]?.toLowerCase() ?? null;
const typeSaid = (ending: string): FileType | null => (Object.keys(ENDINGS) as FileType[]).find((type) => ENDINGS[type].includes(ending)) ?? null;

/** Before any byte came: whether a file of this name can be one of ours. */
export function couldBe(name: string): boolean {
  const ending = endingOf(name);
  return ending === null || typeSaid(ending) !== null;
}
/** The name under which the file is kept, or null when it says another type than the bytes. A picture named as another kind of picture takes its true ending. */
export function nameFor(name: string, type: FileType): string | null {
  const ending = endingOf(name), said = ending && typeSaid(ending), own = ENDINGS[type][0]!;
  if (ending === null) return `${name}.${own}`;
  if (said === type) return name;
  return said && PICTURES.includes(said) && PICTURES.includes(type) ? `${name.slice(0, -ending.length)}${own}` : null;
}
/** A name of 180 characters at most, on one line. Its ending stays when it is cut. */
export function tidyName(name: string): string {
  const one = name.replace(/\s+/g, ' ').trim() || 'file', ending = ENDING.exec(one)?.[0] ?? '';
  return one.length <= 180 ? one : `${one.slice(0, 180 - ending.length).replace(/[\ud800-\udbff]$/, '')}${ending}`;
}

const FILMS = /^(isom|iso[2-9]|mp4[12]|avc1|M4V |M4VH|M4VP|M4A |MSNV|dash|f4v |mmp4)$/;
const word = (b: Uint8Array, from: number, to: number): string => String.fromCharCode(...b.subarray(from, to));

/** The first frame of a sound of the third layer, with a rate that exists. */
const isFrame = ([a = 0, b = 0, c = 0]: Uint8Array): boolean => a === 0xff && (b & 0xe0) === 0xe0 && (b & 0x18) !== 0x08 && (b & 0x06) === 0x02 && (c & 0xf0) !== 0xf0 && (c & 0x0c) !== 0x0c;

/** The type that the bytes say, or null for everything that is not one of the ten. `first` is the start of the file, 10 MiB at most, and `whole` says that nothing follows. */
export function typeOf(first: Uint8Array, whole: boolean): FileType | null {
  const four = word(first, 0, 4);
  if (four === '\x89PNG') return word(first, 4, 8) === '\r\n\x1a\n' && word(first, 12, 16) === 'IHDR' ? 'png' : null;
  if (first[0] === 0xff && first[1] === 0xd8 && first[2] === 0xff) return 'jpeg';
  if (/^GIF8[79]a$/.test(word(first, 0, 6))) return 'gif';
  if (four === 'RIFF') return word(first, 8, 12) === 'WEBP' ? 'webp' : word(first, 8, 12) === 'WAVE' ? 'wav' : null;
  if (word(first, 0, 5) === '%PDF-') return 'pdf';
  if (four === 'PK\x03\x04' || four === 'PK\x05\x06') return 'zip';
  if (word(first, 4, 8) === 'ftyp') return FILMS.test(word(first, 8, 12)) ? 'mp4' : null;
  if (word(first, 0, 3) === 'ID3' || isFrame(first)) return 'mp3';
  return isText(first, whole) ? 'txt' : null;
}

/** What a browser would read as a page, a drawing or a program, whatever its name says. The list of the browsers themselves, then ours. A comment or a doctype is enough. */
const PAGE = /^(?:<!doctype\b|<!--|<\?|<%|#!|<(?:html|head|script|iframe|h1|div|font|table|a|style|title|b|body|br|p|svg)[\s/>])/i;
/** Any tag with an attribute, `<svg/onload=…>` and `<rss version=…>` too. The name of somebody in a chat, `<nick> hello`, has none. */
const TAG = /^<[a-z][\w-]*(?::[a-z][\w-]*)?[\s/][^<>]*[\w:-]\s*=/i;
/** Tags that nobody writes alone in a text: with a word after the name, or with another tag just after. */
const MORE = /^<(?:img|image|meta|link|base|form|input|button|select|video|audio|object|embed|applet|frame|frameset|math|marquee|details|xsl:\w+|rss|feed)(?:[\s/]+[^\s>]|\s*\/?>\s*<[a-z!/?])/i;
const isPage = (text: string): boolean => [PAGE, TAG, MORE].some((one) => one.test(text));

function textOf(bytes: Uint8Array, whole: boolean): string | null {
  const [a, b] = bytes, read = (kind: string, how: { fatal: boolean }): string => new TextDecoder(kind, how).decode(bytes, { stream: !whole });
  if ((a === 0xff && b === 0xfe) || (a === 0xfe && b === 0xff)) try { return read(a === 0xff ? 'utf-16le' : 'utf-16be', { fatal: true }); } catch { return null; }
  // An older program writes its accents in another way. It is text all the same.
  try { return read('utf-8', { fatal: true }); } catch { return read('windows-1252', { fatal: false }); }
}
function isText(bytes: Uint8Array, whole: boolean): boolean {
  if (!bytes.length) return false;
  const text = textOf(bytes, whole);
  // Every program and every packed file has bytes that no text has.
  return text !== null && !/[\0-\x08\x0b\x0e-\x1f\x7f]/.test(text) && !isPage(text.trimStart().slice(0, 2000)); // a byte order mark is a blank for `trimStart`
}
