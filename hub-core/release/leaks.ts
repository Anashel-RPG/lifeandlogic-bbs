// follows: proof, vault, quiet
// node hub-core/release/leaks.ts <folder that ships> --names <private list> [--from <built folder>] [--accepted <file>] [--bundle <file or folder>] [--config <file>]

// What this file asks of Node, written here so that it runs and type-checks with nothing installed.
interface Entry { name: string; isFile(): boolean; isDirectory(): boolean }
interface NodeParts {
  'node:fs': {
    readdirSync(path: string, how: { withFileTypes: true }): Entry[]; readFileSync(path: string): Uint8Array; existsSync(path: string): boolean;
    statSync(path: string): { size: number; ino: number; dev: number; isDirectory(): boolean }; copyFileSync(from: string, to: string): void;
    writeFileSync(path: string, data: string | Uint8Array): void; mkdirSync(path: string, how: { recursive: true }): void;
    mkdtempSync(start: string): string; rmSync(path: string, how: { recursive: true; force: true }): void;
  };
  'node:path': { join(...parts: string[]): string; dirname(path: string): string; basename(path: string): string; resolve(path: string): string; sep: string };
  'node:os': { tmpdir(): string };
  'node:url': { fileURLToPath(url: string): string };
  'node:zlib': { inflateSync(data: Uint8Array, how: { maxOutputLength: number }): Uint8Array };
}
declare const process: { argv: string[]; exitCode?: number; getBuiltinModule<K extends keyof NodeParts>(name: K): NodeParts[K] };
const fs = process.getBuiltinModule('node:fs'), path = process.getBuiltinModule('node:path');

/** « unread » is a file that nobody can vouch for: an unknown type, a broken one, one too large. */
export type Kind = 'name' | 'path' | 'key' | 'address' | 'note' | 'comment' | 'map' | 'file' | 'unread' | 'setting' | 'list';
export interface Hit { file: string; line: number; column: number; kind: Kind; say: string; times: number; word?: string }
/** One leak that a person has read and lets through. A name may say « any ». A key, a map and a file that must not be there are never accepted. */
export interface Accepted { file: string; kind: Kind; word?: string; count: number | 'any'; why: string; on: string }
export interface Order { folder: string; names: string; from?: string; accepted?: string; bundle?: string; config?: string }

const NEVER: readonly Kind[] = ['key', 'map', 'file', 'list'];
const LARGEST = 32 * 2 ** 20;

// ── What a leak looks like ──
const MIXED = '(?=[\\w-]{0,64}[A-Z0-9])';
// The first line of a private key alone is ordinary code that reads one. With its body, it is a key.
const KEY = new RegExp([
  '-----BEGIN [A-Z ]*PRIVATE KEY-----(?:\\\\[nr]|[\\s"\'`+]){0,40}[\\w+/=-]{40}', `\\b(?:sk|rk|xi|xai|glpat|xkeysib|xsmtpsib)[-_]${MIXED}[\\w-]{20,}`, '\\b(?:AKIA|ASIA)[0-9A-Z]{16}\\b', '\\bAIza[\\w-]{30,}',
  '\\b(?:gh[pousr]|github_pat|npm(?=_\\w{0,64}\\d)|shp(?:at|ca|pa|ss)|whsec|cf(?:ut|at|k))_\\w{20,}', '\\b(?:re|r8|hf)_(?=\\w{0,64}\\d)(?=\\w{0,64}[A-Z])\\w{20,}', '\\bxox[a-z]-[\\w-]{10,}',
  '\\bAQ\\.[\\w-]{30,}', '\\bGOCSPX-[\\w-]{20,}', '\\bfc-[0-9a-f]{32}\\b', '\\b(?:pplx-|(?:msy|rpa|ntn|gsk|lin_api)_)[A-Za-z0-9]{30,}',
  '\\bSG\\.[\\w-]{16,}\\.[\\w-]{16,}', '\\beyJ[\\w-]{10,}\\.eyJ[\\w-]{10,}', '\\b[a-z][a-z0-9]{1,15}_[A-Za-z0-9-]{4,40}_(?=[\\w-]{0,42}\\d)(?=[\\w-]{0,64}[A-Z])(?!(?:[A-Za-z0-9-]{0,64}_){4})[\\w-]{43,}',
  '\\b[Bb]earer +(?=[^\\s"\']{0,64}\\d)[\\w.~+/-]{24,}', '://[^\\s/:@"\'`<>${}]{1,64}:[^\\s/:@"\'`<>${}]{3,99}@[\\w.-]',
].join('|'), 'g');
const KEY_GIVEN = /(?:api[_-]?key|secret|token|passw(?:or)?d)["']?\s*[:=]\s*["'`](?=(?:[^"'`]{0,40}?\d){3})(?=[^"'`]{0,64}[a-z])[\w.~+/=-]{20,}["'`]/gi;
const PATH = /\/Users\/\w|(?<![\w.-])\/home\/[\w.-]+\/|\/var\/folders\/|\/Volumes\/\w|(?<![A-Za-z])[A-Z]:\\{1,2}[\w .-]+\\|(?<![A-Za-z])[C-Z]:\/[\w .-]+\/|file:\/\/\/\w|(?<![\w/])~\/[\w.-]+\//g;
const ADDRESS = /(?<![\w.+-])[\w.+-]{1,64}@(?!\d+x\.|example\.|company\.com)(?:[\w-]{1,63}\.){1,5}[A-Za-z]{2,}\b|\blocalhost:\d{2,5}|\/\/[\w.-]+\.(?:local|internal|lan|workers\.dev)\b|(?:\/\/|["'`@])(?:10\.\d|127\.0|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}\b/g;
const NOTE = /\b(?:TODO|FIXME)\b\s*[:(]/g;
const AUTHOR = /<dc:creator|\bexif:GPS|\/Author\s*(?:\((?!\))|<(?!>))|com\.apple\.quicktime\.location|©xyz/g;
const MAP = /[#@]\s*sourceMappingURL=/g;
const FORBIDDEN = /(?:^|\/)(?:\.env[^/]*|\.dev\.vars[^/]*|\.npmrc|\.netrc|\.git|\.wrangler|node_modules|\.ds_store|id_(?:rsa|ed25519)[^/]*|credentials(?:\.json)?|wrangler\.[^/]*|(?:claude|agents)\.md)(?:\/|$)|\.(?:pem|key|p8|p12|pfx|crt|cer|jks|keystore|bak|old|orig|log|sql|sqlite3?|db)$|~$/i;
const TEXT = /\.(?:html?|svg|xml|[cm]?js|css|json|webmanifest|txt|vtt|srt|csv|md|glsl|wgsl|vert|frag)$|(?:^|[/.])LICENSE$|(?:^|\/)(?:_headers|_redirects|\.assetsignore|apple-app-site-association)$/i;
const SWEPT = /\.(?:gif|ico|avif|woff2?|ttf|otf|mp3|m4a|ogg|wav|mp4|webm|glb|wasm|pdf)$/i;
const SECRET_NAME = /secret|token|passw|credential|private|pepper|api_?key|_key$|^key$/i, NOT_SECRET = /^secret_name$|public|publishable|site_?key/i;

// ── The private list of names ──
interface Word { group: string; word: string }
type Finder = (folded: string) => { at: number; found: Word }[];
export interface Names { words: readonly Word[]; all: Finder; long: Finder; clients: Finder }
const GROUPS = ['person', 'client', 'supplier', 'word'];

const fold = (t: string) => (/^[\x00-\x7f]*$/.test(t) ? t.toLowerCase() : t.normalize('NFKD').replace(/[\p{M}\u00ad\u200b-\u200d\u2060\ufeff]/gu, '').toLowerCase()
  .replace(/[œæøßł]/g, (c) => ({ œ: 'oe', æ: 'ae', ø: 'o', ß: 'ss', ł: 'l' })[c] ?? c));
const letters = (t: string) => t.replace(/[^\p{L}\p{N}]/gu, '');

function finder(words: readonly Word[]): Finder {
  if (!words.length) return () => [];
  const known = new Map(words.map((w) => [letters(fold(w.word)), w]));
  const shape = (w: Word) => (fold(w.word).match(/[\p{L}\p{N}]+/gu) ?? []).join('[^\\p{L}\\p{N}]{0,8}');
  // Korean, Chinese and Japanese put no space around a name.
  const [joined, apart] = [true, false].map((asian) => words.filter((w) => /[\p{sc=Hangul}\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u.test(w.word) === asian).map(shape).sort((a, b) => b.length - a.length).join('|'));
  const re = new RegExp([apart && `(?<!\\p{L})(?:${apart})(?!\\p{L})`, joined && `(?:${joined})`].filter(Boolean).join('|'), 'gu');
  return (folded) => [...folded.matchAll(re)].flatMap((m) => { const found = known.get(letters(m[0])); return found ? [{ at: m.index, found }] : []; });
}

/** One line for each name, « client: Acme ». Without a person, a client and a supplier in it, the list is taken for a wrong file. */
export function namesFrom(text: string): Names {
  const words = text.split(/\r?\n/).flatMap((line, i) => {
    if (!line.trim() || line.trim().startsWith('#')) return [];
    const [, group = '', word = ''] = /^\s*(\w+)\s*:\s*(.+?)\s*$/.exec(line) ?? [];
    if (!GROUPS.includes(group) || letters(fold(word)).length < 3) throw new Error(`the list of names, line ${i + 1}: write « ${GROUPS.join(' | ')}: a name of three letters or more »`);
    return [{ group, word }];
  });
  for (const g of GROUPS.slice(0, 3)) if (!words.some((w) => w.group === g)) throw new Error(`the list of names holds no ${g}: it is empty or it is the wrong file`);
  return { words, all: finder(words), long: finder(words.filter((w) => letters(fold(w.word)).length > 5)), clients: finder(words.filter((w) => w.group === 'client')) };
}

// ── Comments: one reader finds them, the cleaning cuts them, the check refuses what is left ──
/** `put` takes the comment's place. Null: a script may look for this very text, so a person takes it out. */
interface Cut { from: number; to: number; put: string | null }
const LICENCE = /^(?:\/\*!|\/\/!|<!--!)|@license|@preserve/;
const cutsOf = (re: RegExp, t: string, at: number, put: string | null): Cut[] => [...t.matchAll(re)].filter((m) => /^\/[/*]|^<!--(?!v-if-->|teleport (?:start|end)-->|\/?lit-(?:part|node)\b)[^]*\p{L}{2}/u.test(m[0])).map((m) => ({ from: at + m.index, to: at + m.index + m[0].length, put }));
const inStyle = (t: string, at = 0) => cutsOf(/"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|url\(\s*(?!["'\s])[^)]*\)|\/\*[^]*?(?:\*\/|$)/g, t, at, '');
const inShader = (t: string, at = 0) => cutsOf(/\/\*[^]*?(?:\*\/|$)|(?<!:)\/\/(?:(?!\\n)[^\n])*/g, t, at, ' ');
// A shader or a piece of page kept in a string goes out as it is written, comments included.
const inString = (t: string, at: number) => (/\bvoid\s+main\s*\(|@(?:fragment|vertex|compute)\b|\bprecision\s+\w+p\s|\buniform\s+(?:float|int|vec|mat|sampler)|\b(?:float|vec[234])\s+\w+\s*\([^)]*\)\s*\{/.test(t) ? inShader(t, at) : cutsOf(/<!--(?:-?>|[^]*?--!?>)/g, t, at, null));

const BEFORE_REGEX = new Set('return typeof instanceof in of new delete void throw case do else yield await'.split(' ')), HEADS = new Set(['if', 'while', 'for', 'with']);
function inScript(t: string, at = 0): Cut[] {
  const cuts: Cut[] = [], open: string[] = [];
  let i = 0, last = '', closed: string | undefined, value = false; // value: what was just read can be divided, so a « / » after it opens no expression
  const until = (re: RegExp) => { re.lastIndex = i; const m = re.exec(t); return m ? m.index + m[0].length : t.length; };
  // Walked by hand: a string of many megabytes is too long for one expression.
  const walk = (ends: () => boolean) => { while (i < t.length && !ends()) i += t[i] === '\\' ? 2 : 1; i = Math.min(i, t.length); };
  const template = () => { const from = i; walk(() => t[i] === '`' || (t[i] === '$' && t[i + 1] === '{')); cuts.push(...inString(t.slice(from, i), at + from)); if (t[i] === '$') { open.push('${'); i += 2; value = false; } else { i++; value = true; } };
  while (i < t.length) {
    const c = t[i]!, two = t.slice(i, i + 2), from = i;
    if (/\s/.test(c)) { i++; continue; }
    if (two === '//' || two === '/*') {
      i = until(two === '//' ? /[^\n\r\u2028\u2029]*/y : /\/\*[^]*?\*\//y);
      cuts.push({ from: at + from, to: at + i, put: two === '//' ? '' : t.slice(from, i).includes('\n') ? '\n' : ' ' });
      continue;
    }
    const word = /[\p{L}\p{N}_$]/u.test(c) ? t.slice(i, until(/[\p{L}\p{N}_$\u200c\u200d]+/uy)) : '', regex = c === '/' && !value ? /\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/\w*/y : null;
    if (regex) regex.lastIndex = i;
    const literal = regex?.exec(t)?.[0];
    if (word) { i += word.length; value = last === '.' || !BEFORE_REGEX.has(word); }
    else if (literal) { i += literal.length; value = true; }
    else if (c === '"' || c === "'") { i++; walk(() => t[i] === c || t[i] === '\n'); cuts.push(...inString(t.slice(from + 1, i), at + from + 1)); if (t[i] === c) i++; value = true; }
    else if (c === '`') { i++; template(); }
    else if (c === '}' && (closed = open.pop()) === '${') { i++; template(); }
    else if (two === '++' || two === '--') i += 2;
    else {
      if (c === '(') open.push(HEADS.has(last) ? 'head' : c); else if (c === '{') open.push(/^(?:[=(,[?&|+*]|return|typeof)$/.test(last) ? 'object' : c);
      value = c === ')' ? open.pop() !== 'head' : c === '}' ? closed === 'object' : c === ']' || (c === '.' && /^\d+$/.test(last));
      i++;
    }
    last = word || c;
  }
  return cuts;
}
const inMarkup = (t: string): Cut[] => [...t.matchAll(/<!--(?:-?>|[^]*?(?:--!?>|$))|(<script\b[^>]*>)([^]*?)(?:<\/script|$)|(<style\b[^>]*>)([^]*?)(?:<\/style|$)/gi)].flatMap((m) => {
  const head = m[1] ?? m[3], body = m[2] ?? m[4] ?? '', at = m.index + (head?.length ?? 0), type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(head ?? '')?.[1];
  if (!head) return cutsOf(/^[^]+$/g, m[0], m.index, ''); // « <!--[--> » has no word: it is a framework's mark, and it passes
  if (m[3]) return inStyle(body, at);
  return !type || /^module$|javascript$/i.test(type) ? inScript(body, at) : /shader|glsl/i.test(type) ? inShader(body, at) : [];
});
function commentsOf(file: string, t: string): Cut[] {
  return /\.(?:html?|svg|xml|md)$/i.test(file) ? inMarkup(t) : /\.[cm]?js$/i.test(file) ? inScript(t) : /\.css$/i.test(file) ? inStyle(t) : /\.(?:glsl|wgsl|vert|frag)$/i.test(file) ? inShader(t) : [];
}
/** The same text without its comments. A licence stays, and the check then asks for its accepted line. */
export function strip(file: string, text: string): string {
  let out = '', at = 0;
  for (const c of commentsOf(file, text)) if (c.put !== null && !LICENCE.test(text.slice(c.from, c.to))) { out += text.slice(at, c.from) + c.put; at = c.to; }
  return out + text.slice(at);
}

// ── Reading one file ──
type Found = { at: number; kind: Kind; say: string; word?: string };
/** Counts what each view of a text shows. Two views that show the same leak on the same line count it once. */
function counted(file: string, views: readonly { text: string; found: readonly Found[] }[]): Hit[] {
  const best = new Map<string, Hit>();
  for (const { text, found } of views) {
    const mine = new Map<string, Hit>();
    let line = 1, start = 0;
    for (const f of [...found].sort((a, b) => a.at - b.at)) {
      for (let n = text.indexOf('\n', start); n >= 0 && n < f.at; n = text.indexOf('\n', start)) { line++; start = n + 1; }
      const id = `${line} ${f.say}`, hit = mine.get(id);
      if (hit) hit.times++; else mine.set(id, { file, line, column: f.at - start + 1, kind: f.kind, say: f.say, times: 1, ...(f.word ? { word: f.word } : {}) });
    }
    for (const [id, hit] of mine) if (hit.times > (best.get(id)?.times ?? 0)) best.set(id, { ...hit, column: best.get(id)?.column ?? hit.column });
  }
  return [...best.values()];
}
const each = (re: RegExp, text: string, kind: Kind, say: string): Found[] => [...text.matchAll(re)].map((m) => ({ at: m.index, kind, say }));
const named = (find: Finder, folded: string): Found[] => find(folded).map(({ at, found }) => ({ at, kind: 'name', say: `the ${found.group} « ${found.word} »`, word: found.word }));
const keysIn = (t: string) => [...each(KEY, t, 'key', 'a key'), ...each(KEY_GIVEN, t, 'key', 'a key')];
const hide = (t: string) => t.replace(KEY, '[a key]').replace(KEY_GIVEN, '[a key]');
const pathsIn = (t: string) => each(PATH, t, 'path', 'a path of a computer');

const sign = (code: number) => (code < 32 || code > 0x10ffff ? ' ' : String.fromCodePoint(code));
const plain = (t: string) => t
  .replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})|&#x([0-9a-f]{1,6});/gi, (_, a?: string, b?: string, c?: string, d?: string) => sign(parseInt(a ?? b ?? c ?? d ?? '', 16)))
  .replace(/&#(\d{1,7});/g, (_, n: string) => sign(Number(n)))
  .replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m).replace(/[\r\n]/g, ' '); } catch { return m; } })
  .replace(/&([a-z])(?:acute|grave|circ|uml|cedil|tilde|ring|slash|caron);|&([ao]e)lig;/gi, '$1$2').replace(/&(?:nbsp|amp|apos|quot|[lr]squo|[lr]dquo|[nm]dash|shy);|\\[nrt]/g, ' ').replace(/\\(?=[/"'`])/g, '');
const untagged = (t: string) => t.replace(/<\/?[a-z][^<>]*>/gi, (m) => m.replace(/[^\n]+/g, ''));
// A long packed text is shortened by pieces first: one expression over millions of characters runs out of stack.
const noBlobs = (t: string) => t.replace(/[A-Za-z0-9+/]{1,50000}/g, (m) => (m.length < 50000 ? m : 'A'.repeat(200))).replace(/(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{200,}={0,2}/g, '');
/** As it is written, with its escapes read, and without its tags: a name split by a tag is still a name. */
const viewsOf = (t: string) => { const read = plain(t); return [...new Set([t, read, untagged(read)])]; };
const inNames = (find: Finder, view: string) => [view, view.replace(/(\p{Ll})(?=\p{Lu})/gu, '$1 ')].map((v) => { const text = fold(noBlobs(v)); return { text, found: named(find, text) }; });

function textOf(bytes: Uint8Array): string | null {
  try { const t = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes); return t.includes('\0') ? null : t; } catch { return null; }
}
const lone = (file: string, kind: Kind, say: string): Hit => ({ file, line: 0, column: 0, kind, say, times: 1 });

/** Where notes hide in a picture: every part that does not draw. Null when the file is not what its name says. */
function pictureNotes(type: string, b: Uint8Array): string[] | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), told = (part: string) => (/^(?:[tz]TXt|iTXt|tEXt|eXIf|tIME|EXIF|XMP )$/.test(part) ? part.trim() : 'an unknown part'), name = (at: number, n = 4) => String.fromCharCode(...b.subarray(at, at + n)), out: string[] = [];
  try {
    if (type === 'png') {
      if (name(1, 3) !== 'PNG') return null;
      for (let at = 8; ; at += 12 + v.getUint32(at)) {
        const part = name(at + 4), next = at + 12 + v.getUint32(at);
        if (!/^(?:IHDR|PLTE|IDAT|IEND|tRNS|cHRM|gAMA|iCCP|sBIT|sRGB|cICP|mDCV|cLLI|bKGD|hIST|pHYs|sPLT|acTL|fcTL|fdAT)$/.test(part)) out.push(told(part));
        if (part === 'IEND') return next < b.length ? [...out, 'data after its end'] : out;
      }
    }
    if (type === 'webp') {
      if (name(0) !== 'RIFF' || name(8) !== 'WEBP') return null;
      for (let at = 12; at < b.length; at += 8 + v.getUint32(at + 4, true) + (v.getUint32(at + 4, true) % 2)) if (!/^(?:VP8[ LX]|ICCP|ANIM|ANMF|ALPH)$/.test(name(at))) out.push(told(name(at)));
      return out;
    }
    if (v.getUint16(0) !== 0xffd8) return null;
    for (let at = 2; ;) {
      while (!(b[at] === 0xff && b[at + 1] !== 0 && b[at + 1] !== 0xff && !(b[at + 1]! >= 0xd0 && b[at + 1]! <= 0xd7))) if (++at >= b.length) return null;
      const mark = v.getUint8(at + 1);
      if (mark === 0xd9) return at + 2 < b.length ? [...out, 'data after its end'] : out;
      const fine = mark < 0xe0 || mark === 0xe0 || mark === 0xee || (mark === 0xe2 && name(at + 4, 11) === 'ICC_PROFILE');
      if (!fine) out.push(mark === 0xfe ? 'a comment' : `APP${mark - 0xe0}`);
      at += 2 + v.getUint16(at + 2);
    }
  } catch { return null; }
}

/** The words that can be read in a file that is not text. In noise a short name appears by chance, so names under six letters are left out. */
function swept(file: string, bytes: Uint8Array, names: Names): Hit[] {
  const loose = new TextDecoder(), parts = [loose.decode(bytes)];
  if (/\.pdf$/i.test(file)) {
    const flat = new TextDecoder('latin1').decode(bytes), { inflateSync } = process.getBuiltinModule('node:zlib');
    for (const m of flat.matchAll(/stream\r?\n/g)) { if (flat.slice(m.index - 3, m.index) !== 'end') try { parts.push(loose.decode(inflateSync(bytes.subarray(m.index + m[0].length, flat.indexOf('endstream', m.index + 6)), { maxOutputLength: LARGEST }))); } catch { /* not a packed text: a picture or a font */ } }
  }
  const text = parts.map((p) => (p.replaceAll('\0', '').match(/(?:(?!\ufffd)[\p{L}\p{N}\p{P}\p{S} ]){12,}/gu) ?? []).join('\n')).join('\n'), folded = fold(text);
  const views = [{ text, found: [...keysIn(text), ...pathsIn(text), ...each(AUTHOR, text, 'note', 'an author or a place inside')] }, { text: folded, found: named(names.long, folded) }];
  return counted(file, views).map((h) => ({ ...h, line: 0, column: 0 }));
}

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'text/html': 'html', 'text/css': 'css', 'text/javascript': 'js', 'application/json': 'json' };
/** A picture or a page written inside a text is read like a file of its own. */
function inside(file: string, text: string, names: Names): Hit[] {
  return [...text.matchAll(/data:([a-z]+\/[\w.+-]+)((?:;[\w=.-]+)*),([^"'`\s)\\]+)/gi)].flatMap((m) => {
    const type = TYPES[m[1]!.toLowerCase()] ?? 'bin', line = text.slice(0, m.index).split('\n').length;
    let bytes: Uint8Array;
    try { bytes = /;base64/i.test(m[2]!) ? Uint8Array.from(atob(decodeURIComponent(m[3]!)), (c) => c.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(m[3]!)); } catch { return []; }
    const hits = type === 'bin' ? swept(file, bytes, names) : readServed(`inside.${type}`, bytes, names);
    return hits.map((h) => ({ ...h, file, line, column: 1, say: `${h.say}, in a file written inside this one` }));
  });
}

/** Everything a finished file may say that it must not. It never opens a file whose name alone is refused: the caller stops there. */
export function readServed(file: string, bytes: Uint8Array, names: Names): Hit[] {
  const picture = /\.(png|jpe?g|webp)$/i.exec(file)?.[1]?.toLowerCase();
  if (picture) {
    const notes = pictureNotes(picture, bytes);
    if (notes && !notes.length) return [];
    return [...(notes ? notes.map((n) => lone(file, 'note', `notes inside the picture (${n})`)) : [lone(file, 'unread', 'a picture that is broken, or is not what its name says')]), ...swept(file, bytes, names)];
  }
  if (!TEXT.test(file)) return [...(SWEPT.test(file) ? [] : [lone(file, 'unread', 'a type of file that this program does not know')]), ...swept(file, bytes, names)];
  const text = textOf(bytes);
  if (text === null) return [lone(file, 'unread', 'a text that is not UTF-8'), ...swept(file, bytes, names)];
  const comments = commentsOf(file, text).map((c): Found => ({ at: c.from, kind: 'comment', say: LICENCE.test(text.slice(c.from, c.to)) ? 'a licence in a comment' : 'a comment' }));
  const views = viewsOf(text), signs = /\.(?:svg|xml)$/i.test(file) ? AUTHOR : NOTE;
  return [...counted(file, [
    { text, found: [...comments, ...each(MAP, text, 'map', 'the address of a source map')] },
    ...views.map((t) => ({ text: t, found: [...keysIn(t), ...pathsIn(t), ...each(ADDRESS, t, 'address', 'a private address'), ...each(signs, t, 'note', 'an internal note')] })),
    ...views.flatMap((t) => inNames(names.all, t)),
  ]), ...inside(file, text, names)];
}

/** The compiled code of the Worker: nobody is served it, and a key or another client's name has no place there. */
function readBundle(file: string, bytes: Uint8Array, names: Names): Hit[] {
  const views = viewsOf(new TextDecoder().decode(bytes).replaceAll('\0', ''));
  return counted(file, [...views.map((text) => ({ text, found: keysIn(text) })), ...(file.endsWith('.map') ? [] : views.flatMap((t) => inNames(names.clients, t)))]);
}
function readConfig(file: string, bytes: Uint8Array): Hit[] {
  const text = new TextDecoder().decode(bytes), found = keysIn(text);
  for (const m of text.matchAll(/([A-Za-z_][\w-]*)["']?\s*[:=]\s*(?:"[^"\n]{4,}"|'[^'\n]{4,}')/g)) if (SECRET_NAME.test(m[1]!) && !NOT_SECRET.test(m[1]!)) found.push({ at: m.index, kind: 'setting', say: `« ${m[1]} » looks like a secret kept in clear` });
  return counted(file, [{ text, found }]);
}

// ── Reading a folder ──
const refused = (file: string): Hit | null => (/\.map$/i.test(file) ? lone(file, 'map', 'a source map') : FORBIDDEN.test(file) ? lone(file, 'file', 'a file that must never be there') : null);
function walk(folder: string, at = ''): { file: string; plain: boolean }[] {
  return fs.readdirSync(path.join(folder, at), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((d) => {
    const file = at ? `${at}/${d.name}` : d.name;
    return d.isDirectory() && !refused(file) ? walk(folder, file) : [{ file, plain: d.isFile() }];
  });
}
/** Reads each file of a folder, or says why it does not. */
function readAll(folder: string, read: (file: string, bytes: Uint8Array) => Hit[]): { files: number; hits: Hit[] } {
  const list = walk(folder), hits = list.flatMap(({ file, plain: isFile }) => {
    const no = refused(file) ?? (isFile ? null : lone(file, 'file', 'a link: put the file itself'));
    if (no) return [no];
    const full = path.join(folder, file);
    return fs.statSync(full).size > LARGEST ? [lone(file, 'unread', 'a file larger than this program reads')] : read(file, fs.readFileSync(full));
  });
  if (!list.length) throw new Error(`« ${folder} » holds no file: it is the wrong folder, or the build failed`);
  return { files: list.length, hits };
}

/** Copies the built folder to a new one without the comments. The source is never written. What must not leave is not copied, and is a hit. */
function clean(from: string, to: string): Hit[] {
  if (fs.existsSync(to) || (path.resolve(to) + path.sep).startsWith(path.resolve(from) + path.sep)) throw new Error('the clean copy starts in a new folder, outside the built one');
  return walk(from).flatMap(({ file, plain: isFile }) => {
    const no = refused(file) ?? (isFile ? null : lone(file, 'file', 'a link: put the file itself'));
    if (no) return [no];
    const source = path.join(from, file), target = path.join(to, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const text = TEXT.test(file) && fs.statSync(source).size <= LARGEST ? textOf(fs.readFileSync(source)) : null, less = text === null ? null : strip(file, text);
    if (less === null || less === text) fs.copyFileSync(source, target); else fs.writeFileSync(target, less);
    return [];
  });
}

function acceptedFrom(file: string): Accepted[] {
  let list: unknown;
  try { list = JSON.parse(new TextDecoder().decode(fs.readFileSync(file))); } catch { throw new Error('the list of accepted leaks is missing or is not JSON'); } // the parser's own message would quote the file
  const right = (a: Partial<Accepted> | null) => typeof a?.file === 'string' && typeof a.kind === 'string' && !NEVER.includes(a.kind) && (a.kind === 'name') === (typeof a.word === 'string')
    && (a.count === 'any' ? a.kind === 'name' : Number.isInteger(a.count) && a.count! > 0) && typeof a.why === 'string' && a.why.trim().length > 9 && /^\d{4}-\d\d-\d\d$/.test(a.on ?? '');
  if (!Array.isArray(list)) throw new Error('the list of accepted leaks is not a list');
  const wrong = list.findIndex((a: Partial<Accepted> | null) => !right(a));
  if (wrong >= 0) throw new Error(`the list of accepted leaks, entry ${wrong + 1}: file, kind, count, why and on, with the word of a name. A key, a map and a forbidden file are never accepted`);
  return list as Accepted[];
}
/** Takes away what was accepted. A list that allows more than is there stops the release too, or the next leak would use the room. */
function without(hits: readonly Hit[], list: readonly Accepted[]): Hit[] {
  let left = [...hits];
  for (const [i, a] of list.entries()) {
    const file = new RegExp(`^${a.file.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
    const mine = left.filter((h) => h.kind === a.kind && file.test(h.file) && (a.word === undefined || letters(fold(a.word)) === letters(fold(h.word ?? '')))), n = mine.reduce((sum, h) => sum + h.times, 0);
    if (n === a.count || (a.count === 'any' && n)) left = left.filter((h) => !mine.includes(h));
    else if (!n || (a.count !== 'any' && n < a.count)) left.push(lone(a.file, 'list', `entry ${i + 1} accepts ${a.count} and ${n} are there: correct the list`));
  }
  return left;
}

function read(order: Order, names: Names): { files: number; hits: Hit[] } {
  const left = order.from ? clean(order.from, order.folder) : [], served = readAll(order.folder, (f, b) => [...readServed(f, b, names), ...inFileName(f, names)]);
  const hits = [...left, ...served.hits];
  if (order.bundle) {
    const one = !fs.statSync(order.bundle).isDirectory(), files = one ? [{ file: path.basename(order.bundle), plain: true }] : walk(order.bundle);
    if (!files.length) throw new Error('the folder of the compiled code is empty');
    for (const { file } of files) hits.push(...readBundle(`bundle/${file}`, fs.readFileSync(one ? order.bundle : path.join(order.bundle, file)), names));
  }
  if (order.config) hits.push(...readConfig(`config/${path.basename(order.config)}`, fs.readFileSync(order.config)));
  return { files: served.files, hits };
}
const inFileName = (file: string, names: Names) => counted(file, [{ text: file, found: keysIn(file) }, ...inNames(names.all, file)]).map((h) => ({ ...h, line: 0, column: 0, say: `${h.say}, in the file's name` }));

/** A folder with one invented leak of each kind, and what must be found in it. */
export function plant(folder: string, names: Names): Order & { found: readonly string[] } {
  const first = (g: string) => names.words.find((w) => w.group === g)!.word, key = ['sk', 'Invented0For1The2Test3Only4'].join('-'), part = (type: string, size: number) => [0, 0, 0, size, ...new TextEncoder().encode(type), ...Array<number>(size + 4).fill(0)];
  const files: [name: string, kind: Kind, body: string | Uint8Array][] = [
    ['person.html', 'name', `<p>${first('person')}</p>`], ['client.js', 'name', `a("${first('client').toUpperCase()}")`], ['supplier.css', 'name', `a{content:"${first('supplier')}"}`],
    ['path.json', 'path', `["/${'Users'}/nobody/site"]`], ['key.js', 'key', `a("${key}")`], ['address.txt', 'address', 'nobody@nowhere.invalid'], ['note.html', 'note', '<p>TODO: nothing</p>'],
    ['comment.css', 'comment', 'a{}/* one */'], ['shader.js', 'comment', 'a(`void main(){} // one`)'], ['map.js', 'map', `a()\n//# source${'MappingURL'}=map.js.map`], ['map.js.map', 'map', '{}'],
    ['.env', 'file', ''], ['picture.png', 'note', Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...part('tEXt', 3), ...part('IEND', 0)])], ['data.unknown', 'unread', ''],
  ];
  fs.mkdirSync(path.join(folder, 'served'), { recursive: true });
  for (const [name, , body] of files) fs.writeFileSync(path.join(folder, 'served', name), body);
  fs.writeFileSync(path.join(folder, 'worker.js'), `a("${first('client')}","${key}")`);
  fs.writeFileSync(path.join(folder, 'settings.toml'), 'MAIL_TOKEN = "invented"');
  return { folder: path.join(folder, 'served'), names: '', bundle: path.join(folder, 'worker.js'), config: path.join(folder, 'settings.toml'),
    found: [...files.map(([name, kind]) => `${name} ${kind}`), 'bundle/worker.js name', 'bundle/worker.js key', 'config/settings.toml setting'] };
}
function prove(names: Names): void {
  const folder = fs.mkdtempSync(path.join(process.getBuiltinModule('node:os').tmpdir(), 'leaks-'));
  try {
    const planted = plant(folder, names), seen = new Set(read(planted, names).hits.map((h) => `${h.file} ${h.kind}`)), missed = planted.found.filter((f) => !seen.has(f));
    if (missed.length) throw new Error(`the program no longer finds what was planted: ${missed.join(', ')}`);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
}

/** Reads what is about to ship. Any hit stops the release, and so does a throw: a list is missing, a folder is empty, a planted leak was not found. */
export function leaks(order: Order): { files: number; hits: Hit[] } {
  const inFolder = (f: string) => [order.folder, order.from].some((d) => d && (path.resolve(f) + path.sep).startsWith(path.resolve(d) + path.sep));
  for (const f of [order.names, order.accepted]) if (f && inFolder(f)) throw new Error('a private list is inside the folder that ships');
  if (!order.names || !fs.existsSync(order.names)) throw new Error('the list of names is missing');
  const names = namesFrom(new TextDecoder().decode(fs.readFileSync(order.names))), accepted = order.accepted ? acceptedFrom(order.accepted) : [];
  prove(names);
  const { files, hits } = read(order, names);
  return { files, hits: without(hits, accepted) };
}

/** One line for the screen and the log. A key found in a file's name is hidden there too. */
export const say = (h: Hit): string => hide(`${h.file}${h.line ? `:${h.line}:${h.column}` : ''} · ${h.say}${h.times > 1 ? `, ${h.times} times` : ''}`);

function main(args: string[]): number {
  const given: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const option = /^--(names|from|accepted|bundle|config)$/.exec(args[i]!)?.[1], name = option ?? 'folder', value = option ? args[++i] : args[i];
    if (!value || value.startsWith('--') || given[name]) throw new Error('usage: leaks.ts <folder> --names <file> [--from <folder>] [--accepted <file>] [--bundle <file or folder>] [--config <file>]');
    given[name] = value;
  }
  if (!given.folder) throw new Error('name the folder that ships');
  const { files, hits } = leaks({ ...given, folder: given.folder, names: given.names ?? '' });
  for (const h of hits.slice(0, 60)) console.error(say(h));
  if (!hits.length) { console.log(`clean: ${files} files read, and every planted leak was found`); return 0; }
  console.error(`STOP: ${hits.length} places in ${files} files. Nothing ships.`);
  return 1;
}
const idOf = (file: string) => { const s = fs.statSync(file); return `${s.dev} ${s.ino}`; };
if (process.argv[1] && fs.existsSync(process.argv[1]) && idOf(process.argv[1]) === idOf(process.getBuiltinModule('node:url').fileURLToPath((import.meta as { url: string }).url))) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`STOP: ${hide(e instanceof Error ? e.message : String(e))}. Nothing ships.`); process.exitCode = 1; }
}
