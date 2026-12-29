// follows: rule, simple
// The rules of the mail that need no store, no network and no clock: titles, quotes, who gets an answer, pages of a list, and the pace.
import { take, type Level } from '../bucket';
import { hourSaid } from '../dates/clock';
import type { Stored } from '../inside';
import type { Bucket } from '../limits';
import { folded } from '../people/names';
import { FORMER, type Addressee, type At, type FileRef, type Lang, type Num, type PersonRef, type SortBy, type Sorted } from '../shapes/base';
import type { Audience, Draft, Parent } from '../shapes/mail';

export const DAY = 86_400_000, PAGE = 50;
/** What one message holds. `body` in characters. A longer one is refused whole, and never cut. */
export const MOST = { people: 100, files: 50, subject: 200, body: 200_000, typed: 500, name: 60 } as const;

/** The numbers of the mail. One letter has one number everywhere, and the sender's own copy is the same one with `s-`. */
export const LETTER = /^l-[\w-]{36}$/, KEPT = /^[\w.:-]{1,140}$/, DRAFT = /^(?![lsf]-)[\w-]{8,80}$/, FOLDER = /^f-[\w-]{36}$/, FILE = /^[\w-]{1,80}$/;
export const wireOf = (id: string): string => (id.startsWith('s-') ? `l-${id.slice(2)}` : id);
export const ownOf = (id: string): string => (id.startsWith('l-') ? `s-${id.slice(2)}` : id);

/** What the page sees of a file. Its place in the bucket stays on the server. */
export const fileRef = ({ id, name, size, type, print, about }: Stored, path: string): FileRef => ({ id, name, size, type, path, print, ...(about && { about }) });

/** What no screen shows, and the marks that make a line read backwards. */
const UNSEEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
/** The text as it was typed, with its blanks. */
export const cleanBody = (text: string): string => text.replace(/\r\n?/g, '\n').toWellFormed().replace(UNSEEN, '');
export const isBlank = (text: string): boolean => !text.trim();

// ── Titles and quotes ──

const ANSWERED = /^re(?:\((\d{1,4})\))?\s*:\s*/i, SENT_ON = /^(?:fwd|fw|tr)\s*:\s*/i;
const fits = (text: string): string => text.slice(0, MOST.subject).replace(/[\ud800-\udbff]$/, '').trimEnd();
/** « Re: », then « Re(2): », then « Re(3): ». Every mark of an answer in front counts, whatever program wrote it. */
export function answerTitle(subject: string): string {
  let rest = subject.trim(), count = 1;
  for (let mark = ANSWERED.exec(rest); mark; mark = ANSWERED.exec(rest)) { count += Number(mark[1] ?? 1); rest = rest.slice(mark[0].length); }
  return fits(`${count > 1 ? `Re(${count})` : 'Re'}: ${rest}`);
}
export const forwardTitle = (subject: string): string => fits(`Fwd: ${subject.trim().replace(SENT_ON, '')}`);

/** A text that would pass the size of one message stops at a whole line and says so. */
function clipped(lines: readonly string[]): string {
  const out: string[] = [];
  let size = 0;
  for (const line of lines) {
    if ((size += line.length + 1) <= MOST.body - 2000) { out.push(line); continue; }
    // One line that fills the whole message is cut inside: a message of one line must not leave empty.
    if (!out.length) out.push(line.slice(0, MOST.body - 2000).replace(/[\ud800-\udbff]$/, ''));
    out.push('…');
    break;
  }
  return out.join('\n');
}
/** Each line behind « > ». */
export const quoted = (body: string): string => clipped(body.trimEnd().split('\n').map((line) => (line.startsWith('>') ? `>${line}` : line ? `> ${line}` : '>')));
const HEADS = {
  en: { title: 'Forwarded message', from: 'From: ', at: 'Date: ', subject: 'Subject: ', tag: 'en-CA' },
  fr: { title: 'Message transféré', from: 'De : ', at: 'Date : ', subject: 'Objet : ', tag: 'fr-CA' },
  ko: { title: '전달된 메시지', from: '보낸 사람: ', at: '날짜: ', subject: '제목: ', tag: 'ko-KR' },
} as const;
/** The text of somebody else that I send on, under its author, its date on my clock and its title. */
export function sentOn({ from, at, subject, body }: Pick<Source, 'from' | 'at' | 'subject' | 'body'>, quote: boolean, lang: Lang, zone: string): string {
  const head = HEADS[lang], when = hourSaid(new Intl.DateTimeFormat(head.tag, { dateStyle: 'long', timeStyle: 'short', timeZone: zone || 'UTC' }).format(at));
  return `\n\n${head.title}\n${head.from}${nameNow(from)}\n${head.at}${when}\n${head.subject}${subject}\n\n${quote ? quoted(body) : clipped(body.split('\n'))}`;
}

/** The two lines that `sentOn` writes over a text, in a quote or not. The last piece is the name. */
const HEADER = new RegExp(`^(>* ?)(${HEADS.en.title}|${HEADS.fr.title})\\n\\1(${HEADS.en.from}|${HEADS.fr.from})(.+)$`, 'gm');
/** Of these people, those whose name still stands in such a line. The member may have taken it out since. */
export function headsIn(body: string, all: readonly PersonRef[]): PersonRef[] {
  const names = new Set(Array.from(body.matchAll(HEADER), (found) => found[4]));
  return all.filter(({ id, name }, i) => id !== null && names.has(name) && all.findIndex((a) => a.id === id && a.name === name) === i);
}
/** The text once these names left the lines that the board wrote. Every other word stays as it was. */
export const withoutHeads = (body: string, names: readonly string[]): string => (names.length
  ? body.replace(HEADER, (line, marks: string, title: string, from: string, name: string) => (names.includes(name) ? `${marks}${title}\n${marks}${from}${FORMER}` : line)) : body);

// ── Who gets an answer ──

/** What an answer or a forward starts from. `to` and `cc` are empty for a post. */
export interface Source {
  readonly parent: Parent; readonly from: PersonRef; readonly to: readonly Addressee[]; readonly cc: readonly Addressee[]; readonly subject: string; readonly body: string; readonly at: At;
  /** The conference of a post, as an address. */
  readonly conference: Addressee | null;
  /** I wrote it myself. */
  readonly mine: boolean;
}
export const sameOne = (a: Pick<Addressee, 'kind' | 'id'>, b: Pick<Addressee, 'kind' | 'id'>): boolean => a.kind === b.kind && a.id === b.id;
/** Once each. The first place wins: To, then Cc, then Bcc. */
export function onceEach(lists: readonly (readonly Addressee[])[]): Addressee[][] {
  const seen = new Set<string>();
  return lists.map((list) => list.filter((a) => { const key = `${a.kind}/${a.id}`; if (seen.has(key)) return false; seen.add(key); return true; }));
}
/** A blind copy is never proposed. Somebody who left is no address. An answer to my own letter goes to the people it went to. */
export function audience(source: Source, to: Audience, me: Num): { readonly to: readonly Addressee[]; readonly cc: readonly Addressee[] } {
  const live = (list: readonly Addressee[]): Addressee[] => list.filter((a) => a.id && !(a.kind === 'person' && a.id === me));
  const { from } = source, author: Addressee[] = from.id && from.id !== 'board' ? [{ kind: 'person', id: from.id, name: from.name }] : [], place = source.conference ? [source.conference] : [];
  if (to === 'conference') return { to: place.length ? place : [...source.to, ...source.cc].filter((a) => a.kind === 'conference'), cc: [] };
  const first = source.mine && !place.length && live(source.to).length ? live(source.to) : author;
  if (to === 'sender') return { to: first, cc: [] };
  const [all = [], cc = []] = onceEach([[...place, ...(source.mine && place.length ? [] : first), ...live(source.to)], live(source.cc)]);
  const others = all.filter((a) => a.kind === 'conference' || a.id !== me);
  return { to: others.length || cc.length ? others : all, cc };
}

// ── Lists ──

export const namesOf = (list: readonly Addressee[]): string => list.map((a) => a.name).join(', ');
/** The key of an order: no capital, no accent. A long one is cut, and the date then decides. */
export const sortKey = (text: string): string => folded(text).trim().slice(0, 80);
export const nameNow = ({ id, name }: PersonRef): string => (id === null ? FORMER : name);

/** One order of the list: its column, its way, and the row after which the next page starts. Every order ends with the date and the number, so no two rows are equal. */
export interface Order { readonly columns: readonly string[]; readonly down: boolean }
const COLUMNS: Readonly<Record<SortBy, readonly string[]>> = { who: ['who_key', 'at', 'id'], subject: ['subject_key', 'at', 'id'], size: ['size', 'at', 'id'], at: ['at', 'id'] };
export const orderOf = ({ sort, down }: Sorted): Order => (sort ? { columns: COLUMNS[sort], down: down === true } : { columns: COLUMNS.at, down: true });
export type Key = readonly (string | number)[];
export const cursorOf = (key: Key): string => JSON.stringify(key);
/** Null when it is not the key of this order: the list changed its order meanwhile, or somebody wrote it by hand. */
export function keyIn(next: string, { columns }: Order): Key | null {
  let key: unknown;
  try { key = JSON.parse(next); } catch { return null; }
  if (!Array.isArray(key) || key.length !== columns.length) return null;
  return key.every((value, i) => (columns[i] === 'at' || columns[i] === 'size' ? Number.isSafeInteger(value) : typeof value === 'string')) ? key as Key : null;
}

// ── The pace ──

/** `strangers`: the new people that this member wrote to in the last day, with the time when each letter leaves. */
export interface Pace { readonly level: Level | null; readonly strangers: readonly { readonly who: Num; readonly at: At }[] }
export interface Young { readonly posts: Bucket; readonly strangers: number | null }
/**
 * When each copy leaves. The people of one letter count as one message, and each conference as one. In the first week, the strangers past the count of the day wait for a place.
 * Nobody is refused: what is over has a time, and leaves by itself.
 */
export function timesOf(pace: Pace, all: readonly Addressee[], known: (who: Num) => boolean, { posts, strangers: most }: Young, now: At): { readonly pace: Pace; readonly due: readonly At[] } {
  let level = pace.level, together: number | null = null;
  const strangers = pace.strangers.filter((s) => s.at > now - DAY).sort((a, b) => a.at - b.at);
  const one = (): number => { const next = take(level, posts, now); level = next.level; return next.wait; };
  const due = all.map((a) => {
    if (a.kind === 'conference') return now + one();
    const wait = (together ??= one());
    if (most === null || known(a.id)) return now + wait;
    const had = strangers.find((s) => s.who === a.id);
    if (had) return Math.max(now + wait, had.at);
    const at = Math.max(now + wait, strangers.length >= most ? strangers[strangers.length - most]!.at + DAY : now);
    strangers.push({ who: a.id, at });
    return at;
  });
  return { pace: { level, strangers }, due };
}

// ── Drafts ──

export type Content = Omit<Draft, 'id' | 'rev' | 'at'>;
export const contentOf = ({ to, cc, bcc, typed, subject, body, files, parent, priority }: Draft): Content => ({ to, cc, bcc, typed, subject, body, files, parent, priority });
export const BLANK: Content = { to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: '', body: '', files: [], parent: null, priority: 'normal' };
