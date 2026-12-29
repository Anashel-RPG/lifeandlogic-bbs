// follows: shared, proof, rule
// Finds a function that is written twice, whatever its name, and compares what two versions of it answer. It holds text only.
import { scan } from '#hub-core/check/card';
import type { Place, Project, Rule } from '#hub-core/check/rules';
import { printOf } from '#hub-core/check/version';

/** A function found in a text. `shape` is the print of what it does: its own name, the names inside it, the types, the spaces, the braces and the comments do not count. */
export interface Piece { name: string; line: number; shape: string; open: boolean }
/** A function that the library offers. `shapes` are the texts of the copies it replaced. `alone` refuses its name too, once the last copy has left. */
export interface Shared { name: string; module: string; shapes: readonly string[]; alone?: true }
export interface Copy extends Place { name: string; of: Shared; by: 'text' | 'name' }

/** What was joined, one line for each function. A shape never leaves this list, and a change of `plain` makes them all again. */
export const JOINED: readonly Shared[] = [
  { name: 'same', module: 'vault/ring', shapes: [
    '882126d2ddd0', '625b31465969', 'fd652c5d4940', '90efcbe0d719', '44e77f496774', 'e8a44b038dd8', 'bef7a4e58ebb', 'de21ccabd006', 'e652e656d2d5',
    '03142c4a8532', 'b28f58fc0a55', '8ff0e8147275', 'ae95c8d2b00c', '2cee56347ace', 'f9a26ea94daa', 'd00a6d824508', 'a6c910d3cd94', 'fd7d33bbba33',
    'e376620a4969',
  ] },
];

// ── Reading a function ───────────────────────────────────────────────────────────────────────────────────────────────────

// A name, then « ( » or the « < » of its types. `HELD` also reads the second function of « const a = …, b = … ».
const NAMED = /(?:async\s+)?function\b\s*\*?\s*([\w$]+)\s*(?=[(<])/;
const MADE = /=\s*(?:async\b\s*)?(?:function\b\s*\*?\s*[\w$]*\s*)?(?=[(<]|[\w$]+\s*=>)/;
const HELD = new RegExp(`(?:const|let|var)\\s+([\\w$]+)\\s*(?::(?:[^=;\\n]|=>)+)?${MADE.source}`);
const START = new RegExp(`(?<![\\w$.])(export\\s+(?:default\\s+)?)?(?:${NAMED.source}|${HELD.source})|,\\s*([\\w$]+)\\s*${MADE.source}`, 'g');
/** Under this many characters, two functions are alike by chance. */
const LEAST = 40;

/** The place after the bracket that closes the one at `at`. `text` has no comment and no string left. */
function after(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    if ('([{'.includes(text[i]!)) depth++;
    else if (')]}'.includes(text[i]!) && --depth === 0) return i + 1;
  }
  return text.length;
}
/** The place after the « > » that closes the types opened at `at`, spaces included. The « > » of an arrow closes nothing. */
function pastTypes(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    const c = text[i]!;
    if (c === '<') depth++;
    else if (c === '>' && text[i - 1] !== '=' && --depth === 0) return i + 1 + text.slice(i + 1).search(/\S|$/);
    else if ('([{'.includes(c)) i = after(text, i) - 1;
  }
  return text.length;
}
/** The last characters that stand before a place, spaces left out. */
const before = (text: string, at: number) => text.slice(Math.max(0, at - 80), at).trimEnd().slice(-7);

/** Where the body starts, past the type of the answer, or -1 when there is no body. */
function bodyAt(text: string, from: number, arrow: boolean): number {
  for (let i = from; i < text.length; i++) {
    const c = text[i]!;
    if (arrow && text.startsWith('=>', i)) return i + 2 + text.slice(i + 2).search(/\S|$/);
    if (c === ';' || (arrow && i === from + text.slice(from).search(/\S/) && c !== ':')) return -1;
    if (c === '{' && !arrow && !/[:|&<,?]$|=>$|extends$/.test(before(text, i))) return i;
    if ('([{'.includes(c)) i = after(text, i) - 1;
  }
  return -1;
}
/** Where an arrow's expression ends: a « ; », a bracket that closes around it, or a line that does not go on. */
function endOf(text: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    const c = text[i]!;
    if (';,)]}'.includes(c)) return i;
    if (c === '\n' && !/[=>?:&|+\-*/(,]$/.test(before(text, i)) && !/^\s*[.?:&|+\-*/=<>,)\]}]/.test(text.slice(i))) return i;
    if ('([{'.includes(c)) i = after(text, i) - 1;
  }
  return text.length;
}

const TYPE = String.raw`[\w$.]+(?:<[\w\s,.|[\]]*>)?(?:\[\])*`, CAST = String.raw`(?:(?:const|unknown|any|string|number|boolean|bigint|symbol|object|never|null|undefined)\b|[A-Z][\w.]*(?:<[\w\s,.|]*>)?)(?:\[\])*`;
/** What TypeScript adds inside a body: the type of a variable, a cast, a « ! », the types of an inner arrow and of its answer. */
const TYPES = [
  /(?<=\b(?:const|let|var)\s+[\w$]+)\s*:\s*[^=;\n]+?(?=\s*=[^=>])/g, new RegExp(String.raw`\s+(?:as|satisfies)\s+${CAST}(?:\s*\|\s*${CAST})*`, 'g'),
  /(?<=[\w$\])])!(?=\s*(?:[.,;:)}\][^|&+*/%<>?-]|\n|$))/g,
  new RegExp(String.raw`(?<=[(,]\s*[\w$]+)\??\s*:\s*${TYPE}(?:\s*\|\s*${TYPE})*(?=[^()]*\)\s*(?::[^=()]*)?=>)`, 'g'),
  new RegExp(String.raw`(?<=\([^()]*\))\s*:\s*${TYPE}(?=\s*=>)`, 'g'),
];
const DECLARED = /\b(?:const|let|var)\s+(?:([\w$]+)|[[{]([^=]*?)[\]}]\s*=)|(?<![\w$.])([\w$]+)\s*=>|(?<![\w$.])\(([\w$\s,]*)\)\s*=>/g;
const TOKEN = /['"`/}]|(?<![\w$]|(?<!\.\.)\.)[A-Za-z_$][\w$]*|[\s;{]+/g;
/** A text, a piece of a template up to its next « ${ », or a regular expression. */
const LITERAL = /(['"])((?:\\[\s\S]|(?!\1)[^\\])*)\1|[`}](?:\\[\s\S]|\$(?!\{)|[^`\\$])*(?:`|\$\{)|\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/y;

/** A piece of a file, and the same piece with its texts made of spaces. */
interface Twin { code: string; hollow: string }
const part = (t: Twin, from: number, to?: number): Twin => ({ code: t.code.slice(from, to), hollow: t.hollow.slice(from, to) });
const joined = (list: readonly Twin[], by = ''): Twin => ({ code: list.map((t) => t.code).join(by), hollow: list.map((t) => t.hollow).join(by) });
/** Takes out what `what` finds in the code. The same words inside a text stay. */
function without(t: Twin, what: RegExp): Twin {
  const kept: Twin[] = [];
  let at = 0;
  for (const m of t.code.matchAll(what)) {
    if (t.hollow[m.index + m[0].search(/\S/)] === ' ') continue;
    kept.push(part(t, at, m.index));
    at = m.index + m[0].length;
  }
  return joined([...kept, part(t, at)]);
}
/** The parameters without their types. */
function paramsOf(params: Twin): Twin[] {
  const out: Twin[] = [];
  let from = 0;
  for (let i = 0; i <= params.hollow.length; i++) {
    if (i < params.hollow.length && params.hollow[i] !== ',') { if ('([{'.includes(params.hollow[i]!)) i = after(params.hollow, i) - 1; continue; }
    const one = part(params, from, i), start = one.hollow.search(/[\w$[{]/);
    from = i + 1;
    if (start < 0) continue;
    const end = '[{'.includes(one.hollow[start]!) ? after(one.hollow, start) : start + one.hollow.slice(start).search(/[^\w$]|$/);
    const type = /^\??\s*:.*?(?==(?![>=])|$)/s.exec(one.hollow.slice(end))?.[0].length ?? 0;
    out.push(joined([part(one, 0, end), part(one, end + type)]));
  }
  return out;
}

/** The text of what a function does, with its own names replaced by numbers, and without the braces and line ends that are a matter of taste.
 * The key of an object is no name of its own: « { id } » is read as « { id: id } », and only the second one becomes a number. */
function plain(name: string, params: Twin, body: Twin): string {
  const given = paramsOf(params), inside = TYPES.reduce(without, body);
  const { code, hollow } = joined([{ code: '(', hollow: '(' }, joined(given, ','), { code: ')', hollow: ')' }, inside]);
  const own = new Set([name, ...given.flatMap((g) => /^\s*(?:\.\.\.)?([\w$]+)/.exec(g.hollow)?.[1] ?? [])]), numbers = new Map<string, string>();
  for (const m of hollow.matchAll(DECLARED)) for (const n of m.slice(1).join().match(/[A-Za-z_$][\w$]*/g) ?? []) own.add(n);
  const open: string[] = [];
  let out = '', at = 0, seen = 0;
  for (;;) {
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(code);
    if (!m) return out + code.slice(at);
    const [t] = m, end = m.index + t.length;
    out += code.slice(at, m.index);
    at = end;
    if (/['"`/}]/.test(t)) {
      LITERAL.lastIndex = m.index;
      const text = hollow[m.index] === ' ' ? LITERAL.exec(code) : null;
      out += text ? (text[1] ? `'${text[2]}'` : text[0]) : t === '}' ? '' : t;
      if (text) at = LITERAL.lastIndex;
    } else if (!own.has(t)) out += t.replace(/[\s;{}]+/, '');
    else {
      for (; seen < m.index; seen++) if ('([{'.includes(hollow[seen]!)) open.push(hollow[seen]!); else if (')]}'.includes(hollow[seen]!)) open.pop();
      const next = hollow.slice(end, end + 80).trimStart()[0] ?? '', key = open.at(-1) === '{' && /[{,]$/.test(before(hollow, m.index)) && ':,}'.includes(next);
      if (!numbers.has(t)) numbers.set(t, `$${numbers.size}`);
      out += key ? (next === ':' ? t : `${t}:${numbers.get(t)}`) : numbers.get(t);
    }
  }
}

/** Every function that has a name in a text: `function f() {}` and `const f = () => …`. A method of a class or of an object is not read. */
export function piecesOf(source: string): Piece[] {
  const file = scan(source), { code, hollow } = file, out: Piece[] = [];
  let line = 1, counted = 0;
  for (const m of hollow.matchAll(START)) {
    const name = m[2] ?? m[3] ?? m[4]!, arrow = !/\bfunction\b/.test(m[0]);
    let from = m.index + m[0].length;
    if (hollow[from] === '<') from = pastTypes(hollow, from);
    const bracket = hollow[from] === '(', to = bracket ? after(hollow, from) : from + hollow.slice(from, from + 200).search(/[^\w$]|$/), at = bodyAt(hollow, to, arrow);
    if (at < 0) continue;
    const body = part(file, at, hollow[at] === '{' ? after(hollow, at) : endOf(hollow, at));
    const text = plain(name, part(file, from + Number(bracket), to - Number(bracket)), body), shape = text.length < LEAST ? '' : printOf(text).slice(0, 12);
    for (; counted < m.index; counted++) if (code[counted] === '\n') line++;
    out.push({ name, line, shape, open: Boolean(m[1]) });
  }
  return out;
}

// ── Finding the copies ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Each function of `files` that the library already has, by its text or, when the library says so, by its name alone. */
export function findCopies(files: Readonly<Record<string, string>>, known: readonly Shared[]): Copy[] {
  return Object.entries(files).flatMap(([file, text]) => piecesOf(text).flatMap(({ name, line, shape }): Copy[] => {
    const twin = shape && known.find((k) => k.shapes.includes(shape)), of = twin || known.find((k) => k.alone && k.name === name);
    return of ? [{ file, line, name, of, by: twin ? 'text' : 'name' }] : [];
  }));
}

export interface Found { file: string; line: number; name: string; worker: string | undefined }
/** The functions whose name holds the word (« equal|compare » for two), and every other one with the text of one of these. One group for each text, the largest first. */
export function everyPlace(files: Readonly<Record<string, string>>, word: string): { shape: string; places: Found[] }[] {
  const workers = Object.entries(files).flatMap(([f, t]) => {
    const name = /(?:^|\/)wrangler\.(?:jsonc?|toml)$/.test(f) && /^\s*["']?name["']?\s*[:=]\s*["']([^"']+)/m.exec(t)?.[1];
    return name ? [{ folder: f.slice(0, f.lastIndexOf('/') + 1), name }] : [];
  }).sort((a, b) => b.folder.length - a.folder.length);
  const all = Object.entries(files).filter(([f]) => CODE.test(f))
    .flatMap(([file, text]) => piecesOf(text).map((p) => ({ ...p, file, worker: workers.find((w) => file.startsWith(w.folder))?.name })));
  const words = word.toLowerCase().split('|').filter(Boolean);
  const named = all.filter((p) => words.some((w) => p.name.toLowerCase().includes(w))), shapes = new Set(named.map((p) => p.shape).filter(Boolean));
  const places = all.filter((p) => shapes.has(p.shape) || named.includes(p)), groups = Map.groupBy(places, (p) => p.shape || 'too short to compare');
  return [...groups].map(([shape, list]) => ({ shape, places: list.map(({ file, line, name, worker }) => ({ file, line, name, worker })) }))
    .sort((a, b) => b.places.length - a.places.length);
}

// ── A copy that cannot import ────────────────────────────────────────────────────────────────────────────────────────────

const CODE = /(?<!\.d)\.(ts|tsx|mts|js|mjs|jsx)$/, TEXT = /(?<!\.d)\.(tsx?|mts|m?js|jsx|css|html|py|rs|swift|sh|sql)$/;
const PASSED = /(^|\/)(hub-core|tests?|node_modules|dist)\/|\.(test|spec)\./;
const STAMP = /^(?:\/\/|#|\/\*|<!--|--) Copied from (\S+)(?: (\w{12}) (\w{12}))?.*$/m;
const top = (text: string) => text.split('\n').slice(0, 5).join('\n');

/** « Copied from src/left.ts 0123456789ab ba9876543210 »: the source, its print on the day of the copy, and the print of this file without this line. */
function stamped(project: Project, file: string): Place[] {
  const text = project.read(file), m = STAMP.exec(top(text));
  if (!m) return [];
  const [, path = '', was, own] = m, source = project.read(path), line = text.slice(0, m.index).split('\n').length;
  if (!source) return [{ file, line, what: `names « ${path} » as its source, and no such file is in the commit.` }];
  const now = printOf(source).slice(0, 12), here = printOf(text.replace(m[0], '')).slice(0, 12);
  if (was === now && own === here) return [];
  const moved = [was && was !== now && 'its source has moved', own && own !== here && 'it was edited here'].filter(Boolean).join(' and ') || 'it has no prints yet';
  return [{ file, line, what: `is a copy, and ${moved}. Give both sides the same repair, then write « Copied from ${path} ${now} ${here} ».` }];
}

/**
 * The rule of the check. The library's functions are those of the project's own hub-core/, with the shapes of the copies that were joined. Its name holds the
 * length of the list: when a version of the library brings more, each project takes its figures again and nobody waits for a join to take a repair.
 */
export const copies: Rule = {
  name: `copies (${JOINED.reduce((n, j) => n + j.shapes.length + Number(j.alone ?? false), 0)})`, says: '(copies-to-one)',
  sample: { 'src/index.ts': `// follows: door
export const equal = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
` },
  find(project): Place[] {
    const library = [...project.paths].filter((p) => p.startsWith('hub-core/') && CODE.test(p));
    const known = [...JOINED, ...library.flatMap((p) => piecesOf(project.read(p)).filter((f) => f.open && f.shape)
      .map((f): Shared => ({ name: f.name, module: p.slice(9).replace(CODE, ''), shapes: [f.shape] })))];
    const own = [...project.paths].filter((p) => TEXT.test(p) && !p.startsWith('../') && !PASSED.test(p));
    const signed = new Set(own.filter((p) => STAMP.test(top(project.read(p)))));
    const read = [...new Set([...project.shipped, ...own.filter((p) => CODE.test(p))])].filter((f) => !signed.has(f) || project.shipped.includes(f));
    // What the Worker ships can import, so a line at the top of the file excuses nothing there.
    const twice = findCopies(Object.fromEntries(read.map((f) => [f, project.read(f)])), known);
    return [
      ...twice.map(({ file, line, name, of }) => ({
        file, line, what: `« ${name} » is « ${of.name} » written again. Import it from #hub-core/${of.module}, and take this one out.`,
      })),
      ...[...signed].flatMap((f) => stamped(project, f)),
    ];
  },
};

// ── The same answers ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** An answer as text, to the byte. The order of the fields counts, because what is signed or stored has one. */
function told(x: unknown): string {
  if (typeof x === 'string') return JSON.stringify(x);
  if (Object.is(x, -0)) return '-0';
  if (typeof x === 'function' || typeof x === 'symbol') throw new TypeError(`an answer that is a ${typeof x} cannot be compared`);
  if (typeof x !== 'object' || x === null) return `${String(x)}${typeof x === 'bigint' ? 'n' : ''}`;
  const bytes = x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : null;
  if (bytes) return `bytes ${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  if (x instanceof Date) return `date ${x.getTime()}`;
  if (Array.isArray(x)) return `[${Array.from(x, told).join()}]`;
  if (x instanceof Map || x instanceof Set) return `${x instanceof Map ? 'map' : 'set'} ${told([...x])}`;
  const kind = Object.getPrototypeOf(x) as object | null;
  if (kind !== null && kind !== Object.prototype) throw new TypeError(`an answer that is a ${x.constructor.name} cannot be compared: compare what is inside`);
  return `{${Object.entries(x).map(([k, v]) => `${JSON.stringify(k)}:${told(v)}`).join()}}`;
}

export interface Other<A> { input: A; old: string; now: string }
/** Gives the same inputs to two versions of a function, and returns each input where they answer something else. An error counts as an answer, by its name.
 * A promise is waited for, so this does not say that a call now needs « await ». */
export async function otherAnswers<A extends readonly unknown[]>(old: (...input: A) => unknown, now: (...input: A) => unknown, inputs: readonly A[]): Promise<Other<A>[]> {
  if (!inputs.length) throw new RangeError('no input, so nothing was compared');
  const ask = async (f: (...input: A) => unknown, input: A): Promise<string> => {
    // Outside the « try »: an input that cannot be copied would make both versions « throw » alike, and prove nothing.
    const own = structuredClone(input);
    let answer: unknown;
    try { answer = await f(...own); } catch (e) { return `throws ${e instanceof Error ? e.name : String(e)}`; }
    return told(answer);
  };
  const out: Other<A>[] = [];
  for (const input of inputs) {
    const one = { input, old: await ask(old, input), now: await ask(now, input) };
    if (one.old !== one.now) out.push(one);
  }
  return out;
}
