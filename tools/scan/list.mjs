// follows: vault, proof, simple
// The private list, and what one text says that it must not. The shapes of a key, of a path and of an address are those of the library.
import { namesFrom, readServed } from '#hub-core/release/leaks';

/** What a person has read and lets through, with the exact number of times in one version of the file. A key and a name of the list are never here. */
export const LET = [{ file: 'hub-core/release/leaks.ts', kind: 'path', count: 1, why: 'the line that describes the shapes of a path, and no path' }];
const GROUPS = ['person', 'client', 'supplier', 'word', 'address', 'ending'];
/** The files that may say the words of others, and how many times. They may say nothing else of the list. */
export const MAY_SAY = { NOTICE: Infinity, 'workers/bbs/src/words/history.ts': 1 };

/** Accents, capitals and signs that nobody sees change nothing. */
export const fold = (t) => t.normalize('NFKD').replace(/[\p{M}\u00ad\u200b-\u200d\u2060\ufeff]/gu, '').toLowerCase();
const safe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Without a line of each kind, the list is taken for a wrong file, and the scan stops. */
export function listFrom(text) {
  const rows = text.split(/\r?\n/).flatMap((line, i) => {
    if (!line.trim() || line.trim().startsWith('#')) return [];
    const [, group = '', word = ''] = /^\s*(\w+)\s*:\s*(.+?)\s*$/.exec(line) ?? [];
    if (!GROUPS.includes(group) || word.length < 3) throw new Error(`the private list, line ${i + 1}: write « ${GROUPS.join(' | ')}: three signs or more »`);
    return [{ group, word }];
  });
  for (const g of GROUPS) if (!rows.some((r) => r.group === g)) throw new Error(`the private list has no ${g}: it is empty or it is the wrong file`);
  return ready(rows);
}
/** The scan without the private list: keys, paths of a computer, emails and notes in pictures. The library asks for three invented names. */
export const openList = () => ready([]);

function ready(rows) {
  const of = (...groups) => rows.filter((r) => groups.includes(r.group)), named = of('person', 'client', 'supplier', 'word'), invented = ['person',
    'client', 'supplier'].map((g) => `${g}: Zzinvented Qqnobody ${g}`);
  // A word of others and an address are looked for inside longer words too. A person's name is, from six letters: under that, it is in ordinary words.
  const inside = rows.filter((r) => r.group !== 'ending' && (r.group === 'word' || r.group === 'address' || r.word.length > 5));
  return {
    names: namesFrom([...named.map((r) => `${r.group}: ${r.word}`), ...invented].join('\n')),
    inside: inside.map((r) => ({ ...r, form: new RegExp(safe(fold(r.word)).replace(/[ _-]+/g, '[^\\p{L}\\p{N}]{0,3}'), 'gu') })),
    endings: of('ending').map((r) => fold(r.word)), words: rows,
  };
}

// Same length as before, so that a line and a column stay true: a server of this computer, an invented address, a sender that nobody reads.
const HARMLESS = [[/localhost(?=:\d)/g, 'localhos_'], [/127\.0\.0\.1/g, '127_0_0_1'],
  [/@(?=@*(?:[\p{L}\d_-]+\.)*(?:example\.(?:com|org|net)|example|test|invalid)(?![\p{L}\d_-]|\.[\p{L}\d]))/giu, '_'],
  [/[A-Z]:(?=\/Program Files\/)/g, '__'], [/@(?=users\.noreply\.github\.com\b)/g, '_'], [/(?<=\bno-?reply)@/gi, '_']];

/** `where` is the path of the file. A key is never repeated: the library says « a key » and nothing of it. */
export function judge(text, where, list, { markup = false } = {}) {
  let calm = text; for (const [form, to] of HARMLESS) calm = calm.replace(form, to);
  // Read as plain text. A file of drawing is read as one, because the author has a tag of its own there.
  const hits = readServed(markup ? 'a.svg' : 'a.txt', new TextEncoder().encode(calm), list.names).filter((h) => h.kind !== 'comment' && (markup || h.kind !== 'note'))
    .map((h) => ({ file: where, line: h.line, kind: groupOf(h, list), say: h.say, word: h.word }));
  const folded = fold(text), starts = [0]; for (let at = folded.indexOf('\n'); at >= 0; at = folded.indexOf('\n', at + 1)) starts.push(at + 1);
  const lineOf = (at) => { let low = 0, high = starts.length; while (high - low > 1) { const mid = (low + high) >> 1; if (starts[mid] <= at) low = mid;
    else high = mid; } return low + 1; };
  for (const { group, word, form } of list.inside) for (const m of folded.matchAll(form)) hits.push({ file: where, line: lineOf(m.index), kind: group,
    say: `the ${group} « ${word} »`, word });
  const seen = new Set();
  const passes = (h) => LET.some((l) => l.file === where && l.kind === h.kind && hits.filter((o) => o.kind === l.kind).length === l.count);
  return hits.filter((h) => !passes(h)).filter((h) => { const id = `${h.line} ${h.say}`; return !seen.has(id) && seen.add(id);
    }).filter((h, _, all) => !(h.kind === 'word' && all.filter((o) => o.kind === 'word').length <= (MAY_SAY[where] ?? 0)));
}
const groupOf = (h, list) => (h.kind === 'name' ? list.words.find((r) => r.word === h.word)?.group ?? 'name' : h.kind);

/** The name of a file is judged like a text, and no file is allowed a word of others in its name. */
export function judgeName(path, list) {
  const hits = judge(path, '', list).map((h) => ({ ...h, file: path, line: 0, say: `${h.say}, in the file's name` }));
  for (const end of list.endings) if (fold(path).endsWith(end)) hits.push({ file: path, line: 0, kind: 'ending', say: `a file name that ends in ${end}` });
  if (/(?:^|\/)(?:\.env(?!\.example$)[^/]*|\.dev\.vars[^/]*|\.npmrc|\.netrc|id_(?:rsa|ed25519)[^/]*|[^/]+\.(?:pem|p8|p12|pfx|keystore|sqlite3?|pyc))$/i.test(path))
    hits.push({ file: path, line: 0, kind: 'file', say: 'a file that must never be there' });
  if (/screen-?shot|capture[^/]*\.(?:png|jpe?g|webp|gif)$|\.(?:psd|bmp|tiff?)$/i.test(path)) hits.push({ file: path, line: 0, kind: 'capture',
    say: 'a capture, or a picture in a working format' });
  return hits;
}
