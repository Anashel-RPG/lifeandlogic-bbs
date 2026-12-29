// follows: rule, simple
// What a name may be, and when two names are the same one. No store and no clock.
import { refuse, type Refusal } from '#hub-core/door/refusal';

export const NAME = 32, LOCATION = 56, ABOUT = 300;
const FROM = 'ßæœøłđðþı', INTO = ['ss', 'ae', 'oe', 'o', 'l', 'd', 'd', 'th', 'i'];

/** The alphabets a name may be written in. One that nobody writes a name in today has no table below, so it could pass for ours. */
const ALPHABETS = [
  'Latin', 'Cyrillic', 'Greek', 'Armenian', 'Lisu', 'Cherokee', 'Canadian_Aboriginal', 'Tifinagh', 'Georgian', 'Hebrew', 'Arabic', 'Syriac', 'Thaana', 'Nko', 'Adlam', 'Devanagari', 'Bengali',
  'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Ol_Chiki', 'Thai', 'Lao', 'Tibetan', 'Myanmar', 'Khmer', 'Mongolian', 'Ethiopic', 'Yi', 'Javanese',
  'Balinese', 'Han', 'Hiragana', 'Katakana', 'Bopomofo', 'Hangul',
].map((name) => ({ name, has: new RegExp(`\\p{Script=${name}}`, 'u') }));
/** Those that share letters with ours to the eye. A name has one of them at most. */
const LIKE = new Set(['Latin', 'Cyrillic', 'Greek', 'Armenian', 'Lisu', 'Cherokee', 'Canadian_Aboriginal', 'Tifinagh']);
/** One word of Chinese, Japanese or Korean mixes these every day. */
const EAST = new Set(['Han', 'Hiragana', 'Katakana', 'Bopomofo', 'Hangul']);
const KNOWN = new RegExp(`^[\\p{Script=Common}\\p{Script=Inherited}${ALPHABETS.map(({ name }) => `\\p{Script=${name}}`).join('')}]*$`, 'u');

const LETTERS = /^[\p{L}\p{Mn}\p{Mc}\p{Nd} .'’-]+$/u, UNSEEN = /\p{Default_Ignorable_Code_Point}/u, SEEN = /[\p{L}\p{Nd}]/u, APART = /[^\p{L}\p{M}\p{N}]+/u;

/** Letters that a reader takes for ours. Only the key of a name reads them so, never the search. A capital that looks so is given by its small letter. */
const LOOKS: ReadonlyMap<string, string> = new Map(([
  // Ours: small capitals, the script a and g, and the letters that are one stroke.
  ['ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢɑɡɩǀ', 'abcdefghijkimnoprstuvwyzagii'],
  ['ȷħŧɨƚɫɭƀƶ', 'jhtiiiibz'],
  // Cyrillic, Greek, Armenian.
  ['аеорсухіјѕкмтвнгпԁԛԝһӏүѵѡь', 'aeopcyxijskmtbhrndqwhiyvwb'],
  ['αορνικτυβγηχωϳ', 'aopviktubynxwj'],
  ['օոսհյցզլտ', 'onuhjgqis'],
  // Lisu, Cherokee, Canadian syllabics, Tifinagh.
  ['ꓐꓑꓓꓔꓖꓗꓙꓚꓜꓝꓟꓠꓡꓢꓣꓦꓧꓪꓫꓬꓮꓰꓲꓳꓴ', 'bpdtgkjczfmnisrvhwxyaeiou'],
  ['ᎠᎡᎢᎥᎩᎪᎫᎬᎳᎷᎻᎽᏀᏂᏃᏏᏒᏙᏚᏞᏟᏢᏦᏴ', 'drtiyajewmhyghzbrvsicpkb'],
  ['ᗅᗷᑕᗞᖴᕼᒍᑭᒪᗰᖇᑌᐯᗯ᙭ᔕᘔ', 'abcdfhjpimruvwxsz'],
  ['ⵔⵏⵝⴸⴹ', 'oixve'],
  // Japanese: signs of its three alphabets that are drawn the same.
  ['口工力夕二八卜一へ', 'ロエカタニハトーヘ'],
  // Capital I, small l and 1 are one stroke. Capital I and small i are one letter, so the four are one. So are O and 0.
  ['l10', 'iio'],
] as const).flatMap(([from, to]) => [...from].map((c, n) => [c.toLowerCase(), to[n]!] as const)));
/** The Greek capitals that look like ours are other letters than their small ones: Ν is N to the eye, and ν is v. */
const GREEK = /\p{Script=Greek}/u, CAPITALS = 'ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ', AS = 'abezhikmnoptyx';
/** What stands beside a letter and says nothing: marks of accent, raised commas, the stroke that only makes a word longer. */
const BESIDE = /(?![\u3099\u309a])[\p{Script=Inherited}&&\p{M}]|[\u02b0-\u02ff\u0374\u0640\ua4f8-\ua4ff\ua788\ua78b\ua78c\ua78f]/gv;

/** For lookup, folded ignores case and common accents. For storage, tidy keeps the spelling and leaves one space between words. */
export const folded = (text: string): string =>
  text.normalize('NFKD').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[ßæœøłđðþı]/g, (c) => INTO[FROM.indexOf(c)]!);
/** A name as it is kept: one space between two words. */
export const tidy = (name: string): string => [...name.normalize('NFC').replace(/\s+/gu, ' ').trim()].slice(0, NAME).join('').trim();
/** The letters and the figures alone, for a list in alphabetical order. */
export const plainOf = (name: string): string => folded(name).replace(/[^\p{L}\p{M}\p{N}]/gu, '');
/** Two names with the same key are one name, whatever their capitals, accents, spaces, hyphens and letters that look the same. « rn » and « m » stay two things. */
export const keyOf = (name: string): string => [...plainOf(name).replace(BESIDE, '')].map((c) => LOOKS.get(c) ?? c).join('');

/** A Greek name of which every letter looks like one of ours, as it is drawn. */
function drawn(name: string): string | null {
  if (!GREEK.test(name)) return null;
  const all = [...name.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '')].map((c) => (CAPITALS.includes(c) ? AS[CAPITALS.indexOf(c)]! : keyOf(c)));
  return all.some((c) => GREEK.test(c)) ? null : all.join('');
}
const lookOf = (name: string): string => drawn(name) ?? keyOf(name);
/** The key under which a name is claimed. `greek`: the same Greek name with other capitals has another look, and it is one name for those who write Greek. */
export const claimOf = (name: string): { readonly key: string; readonly greek: readonly string[] } =>
  ({ key: lookOf(name), greek: GREEK.test(name) ? [...new Set([keyOf(name), lookOf(name.toUpperCase())])] : [] });
export const isGreek = (name: string): boolean => GREEK.test(name);

/** The words under which a name is found. « O'Brien » is found by « brien » and by « obrien ». */
export const wordsOf = (name: string): string[] => {
  const runs = folded(name).split(/\s+/u);
  return [...new Set(runs.flatMap((run) => [run.replace(/[^\p{L}\p{M}\p{N}]/gu, ''), ...run.split(/[^\p{L}\p{M}\p{N}]+/u)]))].filter(Boolean);
};
/** The parts of words that somebody typed, in any order. */
export const partsOf = (q: string): string[] => [...new Set(folded(q).split(/[^\p{L}\p{M}\p{N}]+/u))].filter(Boolean).slice(0, 8);

/** Kept as a word anywhere in a name: « The Operator », « Night Desk Operator ». */
const KEPT = [
  'Life and Logic', 'BBS', 'Operator', 'Operators', 'System operator', 'Sysop', 'Sysops', 'Former member', 'Member', 'Visitor', 'Admin', 'Admins', 'Sysadmin', 'Administrator', 'Administrators',
  'Administration', 'Moderator', 'Moderators', 'Controller', 'System', 'Support', 'Security', 'Staff', 'Team', 'Help', 'Help desk', 'Board', 'The board', 'News', 'Notice', 'MailBox', 'Postmaster',
  'Webmaster', 'Mailer daemon', 'Everybody', 'Everyone', 'Nobody', 'Anonymous', 'Unknown', 'Opérateur', 'Opérateurs', 'Opératrice', 'Opératrices', 'Ancien membre', 'Administrateur',
  'Administrateurs', 'Administratrice', 'Modérateur', 'Modérateurs', 'Modératrice', 'Tout le monde',
];
/** Kept as a whole name only: people have these as a family name or a first name. */
const ALONE = ['Guest', 'All', 'Me', 'You', 'Personne'];
/** Figures that stand for a letter are read as the letter: « 0perator », « 5ysop ». */
const FIGURES: Readonly<Record<string, string>> = { 3: 'e', 4: 'a', 5: 's', 7: 't' };
const bare = (words: string): string => lookOf(words).replace(/[3457]/g, (c) => FIGURES[c]!);
/** « Operator2 » and « 1Operator » are « Operator » too. */
const readings = (words: string): string[] => { const end = words.replace(/\p{Nd}+$/u, ''); return [words, end, words.replace(/^\p{Nd}+/u, ''), end.replace(/^\p{Nd}+/u, '')].map(bare); };
const ANYWHERE = new Set(KEPT.map(bare)), WHOLE = new Set(ALONE.map(bare)), BOARD = bare('Life and Logic');
/** `board` is the name of this board, from the settings. Words that follow each other are read together too, « Oper ator », from seven letters: « Ann Tea M. » is a name. */
export function isKept(name: string, board: string): boolean {
  const words = name.normalize('NFKC').split(APART).filter(Boolean), whole = words.join(''), own = bare(board);
  if (bare(whole).includes(BOARD) || readings(whole).some((one) => WHOLE.has(one))) return true;
  const kept = (text: string, one: boolean): boolean => (one || text.length >= 7) && readings(text).some((key) => ANYWHERE.has(key) || key === own);
  return kept(whole, true) || words.some((_, from) => words.slice(from).some((_word, n) => kept(words.slice(from, from + n + 1).join(''), n === 0)));
}

/** Every letter is seen, each word has one alphabet, and the name has one of those that look alike. */
function readable(name: string): boolean {
  if (!LETTERS.test(name) || UNSEEN.test(name)) return false;
  const plain = name.normalize('NFKC'), used = (text: string): string[] => ALPHABETS.filter(({ has }) => has.test(text)).map((one) => one.name);
  if (!KNOWN.test(plain)) return false;
  const like = used(plain).filter((one) => LIKE.has(one));
  // A figure of another alphabet can look like a letter of ours: « A١ex ».
  if (like.length > 1 || (like.length && /(?![0-9])\p{Nd}/u.test(plain))) return false;
  return plain.split(APART).every((word) => { const all = used(word); return all.length < 2 || all.every((one) => EAST.has(one)); });
}

/**
 * Why this name cannot be taken, or nothing. Whether somebody has it already is asked of the Directory.
 * `operator`: an operator of the board may carry a word that the board keeps.
 */
export function wrongWith(name: string, board: string, operator = false): Refusal | undefined {
  if (!name) return refuse('BAD_REQUEST', 'empty');
  if (!readable(name)) return refuse('BAD_REQUEST', 'letters');
  if (!SEEN.test(name) || [...keyOf(name)].length < 2) return refuse('BAD_REQUEST', 'short');
  return !operator && isKept(name, board) ? refuse('CHANGED', 'kept') : undefined;
}
