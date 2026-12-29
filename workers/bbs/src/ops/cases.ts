// follows: owner, need
// The tables of the operator's desk, and what each row says to the console and to the member who reported.
import type { Step } from '#hub-core/steps';
import type { Item, Stored } from '../inside';
import { FORMER, type At, type Lang, type Num, type Target } from '../shapes/base';
import type { Case, Reason, ReportSlip, Verdict } from '../shapes/ops';
import { veil } from '../veil';
import { answerOf } from './words';

type Row = Record<string, SqlStorageValue>;
export const CASES: Step = {
  name: 'cases',
  sql: `CREATE TABLE cases (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, spot TEXT NOT NULL, target TEXT NOT NULL, reason TEXT NOT NULL, note TEXT NOT NULL,
      by_num TEXT, by_name TEXT NOT NULL, about_num TEXT, about_name TEXT NOT NULL, at INTEGER NOT NULL, state TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, wanted TEXT,
      item TEXT, box TEXT, files TEXT NOT NULL, verdict TEXT, why TEXT, days INTEGER, judged INTEGER, judge TEXT,
      noticed INTEGER, ends INTEGER, given INTEGER, print TEXT) WITHOUT ROWID;
    CREATE INDEX cases_queue ON cases (done, at, id);
    CREATE UNIQUE INDEX cases_spot ON cases (spot) WHERE state <> 'closed' AND done = 0;
    CREATE INDEX cases_about ON cases (about_num);
    CREATE INDEX cases_by ON cases (by_num);
    CREATE INDEX cases_ends ON cases (ends) WHERE ends IS NOT NULL;
    CREATE TABLE reports (by_num TEXT NOT NULL, id TEXT NOT NULL, in_case TEXT NOT NULL, at INTEGER NOT NULL, reason TEXT NOT NULL, note TEXT NOT NULL, old INTEGER NOT NULL,
      PRIMARY KEY (by_num, id)) WITHOUT ROWID;
    CREATE INDEX reports_case ON reports (in_case, by_num);
    CREATE INDEX reports_mine ON reports (by_num, at, id)`,
};
/** The log records who does what, when and why. Three triggers prevent edits, deletion and replacement. A unique index stops duplicates. COVERED later permits name removal. */
export const LOG: Step = {
  name: 'log',
  sql: `CREATE TABLE log (n INTEGER PRIMARY KEY, at INTEGER NOT NULL, who TEXT NOT NULL, act TEXT NOT NULL, item TEXT NOT NULL, why TEXT NOT NULL);
    CREATE UNIQUE INDEX log_once ON log (at, who, act, item);
    CREATE TRIGGER log_stays BEFORE UPDATE ON log BEGIN SELECT RAISE(ABORT, 'a line of the log never changes'); END;
    CREATE TRIGGER log_keeps BEFORE DELETE ON log BEGIN SELECT RAISE(ABORT, 'a line of the log never leaves'); END;
    CREATE TRIGGER log_first BEFORE INSERT ON log WHEN EXISTS (SELECT 1 FROM log WHERE n = NEW.n) BEGIN SELECT RAISE(ABORT, 'a line of the log is never replaced'); END`,
};
export const ACTS_OF_THE_DESK: Step = {
  name: 'orders',
  sql: `CREATE TABLE stands (num TEXT PRIMARY KEY, act TEXT NOT NULL, why TEXT NOT NULL, days INTEGER, until INTEGER, at INTEGER NOT NULL, prints TEXT) WITHOUT ROWID;
    CREATE TABLE notices (id TEXT PRIMARY KEY, text TEXT NOT NULL, at INTEGER NOT NULL, mail INTEGER NOT NULL, upto TEXT) WITHOUT ROWID;
    CREATE TABLE waits (conference TEXT PRIMARY KEY, name TEXT NOT NULL, pending INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE seated (num TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID`,
};

/** A step that has run on a real place never changes, and a new one comes after it. */
export const UNLED: Step = { name: 'unled', sql: 'ALTER TABLE waits ADD COLUMN unled INTEGER NOT NULL DEFAULT 0' };
/** `aged`: when the words left a case that was decided long ago. The index has only the cases whose words are still here. */
export const AGED: Step = {
  name: 'aged',
  sql: `ALTER TABLE cases ADD COLUMN aged INTEGER;
    CREATE INDEX cases_words ON cases (judged) WHERE state = 'closed' AND aged IS NULL`,
};
/** A line still never changes, but for one act: the name of somebody who left goes out of its reason, and « Former member » stands in its place. */
export const COVERED: Step = {
  name: 'log covers',
  sql: `DROP TRIGGER log_stays;
    CREATE TRIGGER log_stays BEFORE UPDATE ON log WHEN NEW.n IS NOT OLD.n OR NEW.at IS NOT OLD.at OR NEW.who IS NOT OLD.who OR NEW.act IS NOT OLD.act OR NEW.item IS NOT OLD.item
      OR instr(NEW.why, 'Former member') = 0 BEGIN SELECT RAISE(ABORT, 'a line of the log changes for a name alone'); END`,
};
/** Days that the words of a report stay after its decision. */
export const WORDS_DAYS = 180;

export interface CaseRow extends Row {
  id: string; number: string; spot: string; target: string; reason: Reason; note: string; by_num: string | null; by_name: string; about_num: string | null; about_name: string;
  at: number; state: Case['state']; done: number; wanted: 'fold' | 'open' | 'remove' | 'seal' | 'hold' | null; item: string | null; box: string | null; files: string;
  verdict: Exclude<Verdict, 'free'> | null; why: string | null; days: number | null; judged: number | null; judge: string | null;
  noticed: number | null; ends: number | null; given: number | null; print: string | null; aged: number | null;
}
export interface ReportRow extends Row { by_num: string; id: string; in_case: string; at: number; reason: Reason; note: string; old: number }
export interface StandRow extends Row { num: string; act: 'suspend' | 'restore' | 'ban'; why: string; days: number | null; until: number | null; at: number; prints: string | null }
export interface NoticeRow extends Row { id: string; text: string; at: number; mail: number; upto: string | null }
/** What the case keeps of the item in clear, until it is sealed. */
export interface Shown { readonly title: string; readonly text: string }

/** One place on the board: two reports of the same thing meet in one case. */
export function spotOf(target: Target): string {
  switch (target.kind) {
    case 'post': return `post:${target.conference}:${target.n}`;
    case 'letter': return `letter:${target.id}`;
    case 'line': return `line:${target.room}:${target.n}`;
    case 'profile': return `profile:${target.person}`;
    case 'file': return 'letter' in target.in ? `file:letter:${target.in.letter}:${target.file}` : `file:${target.in.conference}:${target.in.n}:${target.file}`;
  }
}
/** What of a report says « the same thing »: the place, its author, its files by their prints, and its words when it has no file. */
export interface Thing { readonly place: string; readonly about: string | null; readonly prints: readonly string[]; readonly words: string | null }
/** The whole post or letter that a file is in, or the thing itself. Each picture of a welcome is one of its own: the next one in the same BBS is another thing. */
export const placeOf = (target: Target): string =>
  spotOf(target.kind !== 'file' ? target : 'letter' in target.in ? { kind: 'letter', id: target.in.letter } : target.in.n ? { kind: 'post', ...target.in } : target);
export const thingIn = (target: Target, about: string | null, files: readonly Pick<Stored, 'id' | 'print'>[], words: string | null): Thing => {
  // The other files of the message were not reported: another message that has one of them is another thing.
  const own = target.kind === 'file' ? files.filter((one) => one.id === target.file) : files;
  return { place: placeOf(target), about, prints: own.map((one) => one.print).filter(Boolean), words };
};
export const thingOf = (row: CaseRow): Thing => thingIn(targetOf(row), row.about_num, filesOf(row), row.item);
/** One message can be a letter and a post in two conferences. Its copies have the same author, and the same file, or the same words when there is no file. */
export function sameThing(a: Thing, b: Thing): boolean {
  if (a.place === b.place) return true;
  if (!a.about || a.about !== b.about) return false;
  return a.prints.length || b.prints.length ? a.prints.some((print) => b.prints.includes(print)) : a.words !== null && a.words === b.words;
}
/** The item was sealed with another case: nothing of it is here, and this case can only close. */
export const withheld = (row: CaseRow): boolean => (row.wanted === 'seal' || row.wanted === 'hold') && row.state !== 'sealed';
/** The letter that a case is about, whole or by one of its files. */
export const letterOf = (target: Target): string | null => (target.kind === 'letter' ? target.id : target.kind === 'file' && 'letter' in target.in ? target.in.letter : null);
/** What everybody can read can fold. A letter has one reader, and a profile is one page. */
export const folds = (target: Target): boolean => target.kind !== 'profile' && letterOf(target) === null;
export const targetOf = (row: CaseRow): Target => JSON.parse(row.target) as Target;
export const filesOf = (row: CaseRow): Stored[] => JSON.parse(row.files) as Stored[];

/** The operator who took the copy for the police can take it again for so long, because a download can break. Each try is a line of the log. */
export const AGAIN = 3_600_000;

/** Nobody confuses a letter and a figure in it: no 0, 1, I, L, O or U. */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const newNumber = (): string => `R-${Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => LETTERS[n % LETTERS.length]).join('')}`;

/** Letters that are no plain letter with a mark, as another keyboard types them. */
const SPELT: Readonly<Record<string, string>> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };
/** Each letter apart from its accents. A Korean syllable stays whole. */
const apart = (text: string): string => text.replace(/[^\p{Script=Hangul}]+/gu, (run) => run.normalize('NFD'));
/** These alphabets leave no space between a name and what follows it. */
const CLOSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const MARKS = '[\\u0300-\\u036f\\p{Cf}]*', ANOTHER = '[\\p{L}\\p{N}\\u0300-\\u036f]';
/** The pattern of one name: with or without its accents and its capitals, with any space or a new line between two words. « Ann » is not in « Anna ». */
function typed(name: string): string {
  const letters = [...apart(name).replace(/[\u0300-\u036f]/g, '').replace(/\s+/gu, ' ')].map((c) => {
    const low = c.toLowerCase(), plain = SPELT[low], one = c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    return c === ' ' ? '[\\s\\p{Cf}]+' : /['’]/.test(c) ? "['’]" : c === '-' ? '[-\\u2010\\u2011]' : `${plain ? `(?:${low}|${plain})` : one}${MARKS}`;
  }).join('');
  return CLOSE.test(name) ? letters : `(?<!${ANOTHER})${letters}(?!${ANOTHER})`;
}
/** Puts another word in place of each of these names, however they were typed. All in one look, the longest first, so what stands there already is not read again. */
export function covering(names: readonly string[], other: string): (text: string) => string {
  const all = [...new Set(names.map((one) => one.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!all.length) return (text) => text;
  const pattern = new RegExp([other, ...all.map(typed)].join('|'), 'giu'), same = other.toLowerCase();
  return (text) => {
    const flat = apart(text), said = flat.replace(pattern, (found) => (found.toLowerCase() === same ? found : other));
    return said === flat ? text : said.normalize('NFC');
  };
}
export const without = (text: string, name: string, other: string): string => covering([name], other)(text);
/** The parts of a name that say who it is, in a line about this person. */
export const partsOf = (name: string): readonly string[] => name.split(/[^\p{L}\p{M}\p{N}]+/u).filter((part) => [...part].length > 2);
/** What an operator typed, as the log keeps it for good: the name of a member becomes their number, which the log reads as the name of that day, and an address is covered. */
export const nameless = (text: string, people: readonly { readonly num: string | null; readonly name: string }[]): string =>
  veil(people.reduce((said, { num, name }) => (num ? without(said, name, num) : said), text));
/** The reason of a decision, once the names of its case leave: a name that it held becomes a number. */
export const numbered = (row: CaseRow): string | null => row.why && nameless(row.why, peopleOf(row));
/** The number of a member, wherever it stands in a reason. */
export const PERSON = /p_[a-z0-9]{32}/g;
/** Whether this decision shows again an item that is folded or removed. */
export const opens = ({ wanted }: CaseRow, verdict: Verdict): boolean => (verdict === 'nothing' || verdict === 'restore') && (wanted === 'fold' || wanted === 'remove');
/** The two people of a case, with the names that it has. */
export const peopleOf = (row: CaseRow) => [{ num: row.by_num, name: row.by_name }, { num: row.about_num, name: row.about_name }];

const refOf = (num: string | null, name: string): { id: Num | null; name: string } => ({ id: num, name: num === null ? FORMER : name });
/** `whole` says whether the words may leave: for the operator who opens this case. A list and an answer to a decision never give them. */
export function viewOf(row: CaseRow, count: number, whole: boolean): Case {
  const target = targetOf(row), shown = row.item && whole ? (JSON.parse(row.item) as Shown) : null;
  const files = row.state === 'sealed' ? [] : filesOf(row).map(({ id, name }) => ({ name, path: `/files/cases/${row.id}/${id}` }));
  return {
    id: row.id, number: row.number, target, reason: row.reason, note: row.note, by: refOf(row.by_num, row.by_name), about: refOf(row.about_num, row.about_name), at: row.at, count, state: row.state,
    item: shown && row.state !== 'sealed' ? { ...shown, around: [], files } : null,
    ...(row.wanted === 'fold' && { folded: true as const }), ...(row.wanted === 'remove' && { removed: true as const }), ...(withheld(row) && { withheld: true as const }),
    ...(row.aged !== null && { aged: true as const }),
    ...(row.verdict && row.judged !== null && { decided: { verdict: row.verdict, why: row.why ?? '', at: row.judged, who: row.judge ?? '' } }),
    ...(row.state === 'sealed' && { sealed: {
      ...(row.wanted === 'hold' && { held: true as const }), noticed: row.noticed, ends: row.ends,
      given: row.given !== null && row.print !== null ? { at: row.given, print: row.print, again: row.given + AGAIN } : null,
      files: filesOf(row).map(({ type, size, print }) => ({ type, size, print })),
    } }),
  };
}
/** What the member who reported reads. An item that was sealed with another case is closed, and nobody left it in place. A name that became a number in the reason is « a member » to them. */
export function saidOf(row: CaseRow, lang: Lang): string {
  const left = opens(row, row.verdict!); // the decision shows it, and it is closed still: its words had left, so nothing came back
  const said = left ? 'left' : withheld(row) && row.verdict === 'nothing' ? 'seal' : row.verdict!;
  return answerOf(said, (row.why ?? '').replace(PERSON, { en: 'a member', fr: 'un membre', ko: '회원' }[lang]), lang);
}
export function slipOf({ id, at, reason }: ReportRow, row: CaseRow): ReportSlip {
  const answered = row.state === 'open' || row.verdict === null ? null : (row.judged as At | null);
  return { id, number: row.number, at, reason, state: answered === null ? 'open' : 'closed', answer: answered === null ? null : saidOf(row, 'en'), answered };
}
/** What stays in clear of the files of a sealed case: what they are, and where they are held. No name. */
export const bare = (files: readonly Stored[]): Stored[] => files.map(({ id, key, size, type, print }) => ({ id, key, name: '', size, type, print }));
export const shownOf = ({ title, text }: Item): Shown => ({ title, text });
