// follows: simple, rule, vault
// One page that a person reads in any browser, with no network and no script. Every word that somebody wrote passes by `forText`.
import { forText } from '#hub-core/page/headers';
import { hourSaid } from '../dates/clock';
import { LOCALES, type Lang } from '../shapes/base';
import { DEVICES, LABELS, sayer, TITLES } from './words';

type Row = { readonly kind: string; readonly value: unknown };
type Fields = Readonly<Record<string, unknown>>;
/** A file of the copy: its name, and where it is in the ZIP. */
export interface Linked { readonly id: string; readonly name: string; readonly path: string }
export interface Reader { readonly lang: Lang; readonly zone: string }

const STYLE = `:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:0 auto;padding:1.5rem 1rem 4rem}
h1{font-size:1.6rem}h2{font-size:1.3rem;margin-top:3rem;border-bottom:1px solid}
h3{font-size:1.05rem;margin:0 0 .3rem}article{margin:1.2rem 0;padding:0 0 1.2rem;border-bottom:1px solid #8886}
dl{margin:0;display:grid;grid-template-columns:max-content 1fr;gap:0 .8rem}dt{opacity:.7}dd{margin:0;overflow-wrap:anywhere}
.text{white-space:pre-wrap;overflow-wrap:anywhere;margin:.7rem 0}`;
/** What only a program needs. The page says that it is in data.json. */
const PROGRAM = new Set(['settings', 'layout', 'mark', 'reading']);
const TIMES = new Set(['agent', 'at', 'joined', 'since', 'signedIn', 'seen', 'ends', 'starts']);
const HEADS = ['subject', 'title'], TEXTS = ['body', 'text', 'note', 'about'];
/** Told in this order. A field that is not here is in data.json. */
const SHOWN = ['name', 'number', 'from', 'to', 'cc', 'bcc', 'conference', 'room', 'by', 'at', 'folder', 'day', 'starts', 'ends', 'zone', 'place', 'guests', 'location', 'joined', 'agent',
  'since', 'lang', 'device', 'signedIn', 'seen', 'type', 'size'];

const isFields = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);
export function dateOf(at: number, { lang, zone }: Reader): string {
  const as = (timeZone: string): string => hourSaid(new Intl.DateTimeFormat(LOCALES[lang], { dateStyle: 'long', timeStyle: 'short', timeZone }).format(at));
  try { return as(zone); } catch { return as('UTC'); }
}
/** A person, a list, a number or a text, as one line. Another member is told by their name. */
function plain(value: unknown): string {
  if (Array.isArray(value)) return value.map(plain).filter(Boolean).join(', ');
  if (isFields(value)) return plain(value['name'] ?? value['who']);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function article({ kind, value }: Row, files: readonly Linked[], reader: Reader): string {
  if (!isFields(value)) return '';
  const say = sayer(reader.lang), head = HEADS.map((key) => value[key]).find((v): v is string => typeof v === 'string'), rows: string[] = [];
  // A post and a chat line give the name of their conference or room beside its number.
  const own = kind === 'post' || kind === 'line' ? { ...value, conference: kind === 'post' ? value['name'] : null, room: kind === 'line' ? value['name'] : null, name: null } : value;
  for (const key of SHOWN) {
    const v = own[key as keyof typeof own] as unknown, said = TIMES.has(key) && typeof v === 'number' ? dateOf(v, reader) : plain(v);
    const words = key === 'device' ? DEVICES[said]?.[reader.lang] ?? said : said;
    if (words) rows.push(`<dt>${forText(LABELS[key]?.[reader.lang] ?? key)}</dt><dd>${forText(words)}</dd>`);
  }
  const link = (f: Linked): string => `<a href="${forText(f.path.split('/').map(encodeURIComponent).join('/'))}">${forText(f.name)}</a>`;
  if (files.length) rows.push(`<dt>${forText(LABELS['files']![reader.lang])}</dt><dd>${files.map(link).join(', ')}</dd>`);
  const texts = TEXTS.map((key) => value[key]).filter((v): v is string => typeof v === 'string' && v !== '').map((t) => `<div class="text" dir="auto">${forText(t)}</div>`).join('');
  return `<article>${head === undefined ? '' : `<h3 dir="auto">${forText(head || say('noTitle'))}</h3>`}<dl>${rows.join('')}</dl>${texts}</article>\n`;
}

const titleOf = (part: string, lang: Lang): string => TITLES[part]?.[lang] ?? part;
export function top(parts: readonly string[], board: string, at: number, reader: Reader): string {
  const say = sayer(reader.lang), title = forText(say('title')), p = (text: string): string => `<p>${forText(text)}</p>`;
  return `<!doctype html>\n<html lang="${reader.lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><meta name="referrer" content="no-referrer"><title>${title}</title>
<style>${STYLE}</style></head><body>
<h1>${title}</h1>${p(`${say('made', { at: dateOf(at, reader) })} ${say('what', { board })}`)}${p(`${say('attached')} ${say('program')}`)}
<nav><h2>${forText(say('parts'))}</h2><ul>${parts.map((part) => `<li><a href="#${forText(part)}">${forText(titleOf(part, reader.lang))}</a></li>`).join('')}</ul></nav>\n`;
}
export const opens = (part: string, { lang }: Reader): string => `<section id="${forText(part)}"><h2>${forText(titleOf(part, lang))}</h2>\n`;
export const closes = (some: boolean, { lang }: Reader): string => `${some ? '' : `<p>${forText(sayer(lang)('none'))}</p>`}</section>\n`;
/** One row for a person, with its own files under it. */
export const rowHtml = (row: Row, files: readonly Linked[], reader: Reader): string => (PROGRAM.has(row.kind) ? '' : article(row, files, reader));
/**
 * One row for a program. The address of a file on the board opens nothing in a copy, and its place in the ZIP does.
 * A number of a file is found among the files of this row alone: the page that sends a file chooses its number, so somebody else may have the same one.
 */
export function rowJson({ kind, value }: Row, files: readonly Linked[]): string {
  const left = [...files];
  return JSON.stringify({ kind, value, ...(files.length && { files: files.map((f) => f.path) }) }, (_, v: unknown): unknown => {
    if (!isFields(v) || typeof v['path'] !== 'string') return v;
    const i = left.findIndex((f) => f.id === v['id']);
    return i < 0 ? v : { ...v, path: left.splice(i, 1)[0]!.path };
  });
}
export const bottom = (gone: readonly string[], { lang }: Reader): string => `${gone.length ? `<p>${forText(sayer(lang)('gone') + gone.join(', '))}</p>` : ''}</body></html>\n`;
