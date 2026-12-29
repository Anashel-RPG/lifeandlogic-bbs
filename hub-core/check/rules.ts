// follows: rule, proof, simple
// What the check knows how to refuse. It holds text only: run.mjs gives it the files of a commit. One more rule is a row of lines.ts,
// or one more object at the end of RULES when a search is not enough.
import { bare, hollow } from '#hub-core/check/card';
import { copies } from '#hub-core/check/copies';
import { ROWS, type Row, type Where } from '#hub-core/check/lines';
import { library } from '#hub-core/check/version';

/** Where a rule is broken. `what` names the thing when the line alone does not show it. */
export interface Place { file: string; line: number; what?: string }
export interface Problem extends Place { rule: string; say: string }

export interface Rule {
  name: string;
  /** What to do. It ends the line that the coder reads. */
  says: string;
  /** The files that, put over the sound project below, break this rule and no other. Null takes a file away. */
  sample: Files;
  find(project: Project): Place[];
}

export type Files = Record<string, string | null>;
/** A known problem: how many in this file, why it stays, and the day to look at it again (2027-01-31). */
export interface Accepted { count: number; why: string; until: string }
/** known.json: our own hosts that the configuration does not name, and for each rule that this project has met, what it accepts. */
export interface Known { hosts: string[]; accepted: Record<string, Record<string, Accepted>> }

export interface Project {
  /** Every file of the repository, from the project's folder. A neighbour's starts with « ../ ». */
  paths: ReadonlySet<string>;
  read(path: string): string;
  /** The code that ships: what the entrances of the Worker import, and what that imports in turn, wherever it is. */
  shipped: readonly string[];
  /** Imports that lead to no file of the commit and to no package. */
  lost: readonly Place[];
  configs: readonly string[];
  hosts: readonly string[];
  scripts: Record<string, string>;
  known: Known | null;
}

// ── Reading ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

const CODE = /(?<!\.d)\.[cm]?[jt]sx?$/, CONFIG = /^(?!.*(?:^|\/)(?:tests?|node_modules)\/)(?!\.\.\/).*?wrangler\.(jsonc?|toml)$/;
const LIBRARY = 'hub-core/', LONG = 200, TALL = 600;

const lineAt = (text: string, at: number) => text.slice(0, at).split('\n').length;

function json(text: string): Record<string, unknown> | null {
  try { const x: unknown = JSON.parse(text); return typeof x === 'object' && x && !Array.isArray(x) ? { ...x } : null; } catch { return null; }
}
const words = (x: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(typeof x === 'object' && x ? x : {}).filter((e): e is [string, string] => typeof e[1] === 'string'));

/** A file without its comments, whatever its language. */
const plain = (path: string, text: string): string => (/\.(toml|py|sh)$/.test(path) ? text.replace(/(^|\s)#.*$/gm, '$1') : CODE.test(path) || path.endsWith('.jsonc') ? bare(text) : text);

/** « a/b » and « ../c » give « a/c ». A path that leaves the folder starts with « ../ ». */
function join(folder: string, path: string): string {
  const out: string[] = [];
  for (const part of `${folder}/${path}`.split('/')) {
    if (part === '..' && out.length && out.at(-1) !== '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return out.join('/');
}
const folderOf = (path: string) => path.slice(0, Math.max(path.lastIndexOf('/'), 0));

const IMPORT = /(?:^|;)[ \t]*(?:import|export)\b\s*(?:type\s+)?(?:[\w$*{][^'"`;=()]*?(?<=[\s}*])from\s*)?['"]([^'"\n]+)['"]|\bimport\s*\(\s*(?:['"]([^'"\n]+)['"])?/gm;
/** What package.json asks and the lockfile cannot fix: a folder, an address, a repository. */
const LINKED = /^(file|link|workspace|git|https?|[.~]{0,2}\/|\*)|^[\w-]+\/[\w.-]+/;

/** Follows the imports from `entrances`. Also used by run.mjs, to know which neighbours the tests need. */
export function follow(entrances: readonly string[], paths: ReadonlySet<string>, read: (path: string) => string): { files: string[]; lost: Place[] } {
  const seen = new Set<string>(), lost: Place[] = [], next = [...entrances], pack = json(read('package.json')) ?? {};
  const packages = { ...words(pack.dependencies), ...words(pack.devDependencies), ...words(pack.peerDependencies) };
  const names = Object.entries(words(pack.imports));
  const find = (path: string) => ['', '.ts', '.tsx', '.mts', '.js', '.mjs', '.jsx', '.d.ts', '/index.ts', '/index.js'].map((end) => path + end)
    .concat(path.replace(/\.js$/, '.ts'), path.replace(/\.jsx$/, '.tsx'), path.replace(/\.mjs$/, '.mts')).find((p) => paths.has(p));
  const inside = (name: string) => {
    for (const [key, to] of names) {
      const [start = '', end] = key.split('*');
      const star = name.slice(start.length, name.length - (end ?? '').length);
      if (end === undefined ? name === key : name.startsWith(start) && name.endsWith(end)) return find(join('', to.replace('*', star)));
    }
  };
  for (let file = next.pop(); file !== undefined; file = next.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    if (!CODE.test(file)) continue;
    const text = bare(read(file)), real = hollow(text);
    for (const m of text.matchAll(IMPORT)) {
      if (real[m.index + m[0].search(/import|export/)] === ' ') continue; // written inside a text
      const name = m[1] ?? m[2] ?? '';
      if (/^(node|cloudflare):|\$\{/.test(name)) continue;
      const to = /^\.\.?(\/|$)/.test(name) ? find(join(folderOf(file), name)) : name.startsWith('#') ? inside(name) : undefined;
      const version = packages[name.split('/').slice(0, name.startsWith('@') ? 2 : 1).join('/')];
      if (to) next.push(to);
      else if (/^[.#]/.test(name) || !version || LINKED.test(version))
        lost.push({ file, line: lineAt(text, m.index + m[0].search(/\S/)), what: `« ${name || 'import(…)'} »` });
    }
  }
  return { files: [...seen], lost };
}

/** `paths` are all the files of the repository, from the project's folder. The configuration is read by its words, so both of its forms give the same answer. */
export function readProject(paths: Iterable<string>, text: (path: string) => string | null): Project {
  const all = new Set(paths), cache = new Map<string, string>();
  const read = (path: string) => {
    let t = cache.get(path);
    if (t === undefined) cache.set(path, t = (all.has(path) ? text(path) : null) ?? '');
    return t;
  };
  const configs = [...all].filter((p) => CONFIG.test(p)).sort(), mains: string[] = [], hosts: string[] = [], lost: Place[] = [];
  for (const config of configs) {
    const said = plain(config, read(config));
    for (const m of said.matchAll(/(?<![\w-])["']?main["']?\s*[:=]\s*["']([^"']+)["']/g)) {
      const main = join(folderOf(config), m[1] ?? '');
      if (all.has(main)) mains.push(main); else lost.push({ file: config, line: lineAt(said, m.index), what: `« ${m[1]} »` });
    }
    for (const m of said.matchAll(/(?<![\w-])["']?(?:routes?|pattern|zone_name)["']?\s*[:=]\s*(\[[^\]]*\]|["'][^"']*["'])/g))
      for (const [, host = ''] of (m[1] ?? '').matchAll(/["'](?:https?:\/\/)?(?:\*\.?)?([\w-]+(?:\.[\w-]+)+)[^"']*["']/g)) hosts.push(host);
  }
  const known = json(read('known.json')) as Known | null, graph = follow(mains, all, read);
  return {
    paths: all, read, configs, known, lost: [...lost, ...graph.lost.filter((l) => !l.file.startsWith(LIBRARY))],
    shipped: graph.files.filter((f) => CODE.test(f) && !f.startsWith(LIBRARY)).sort(),
    hosts: [...new Set([...hosts, ...(Array.isArray(known?.hosts) ? known.hosts : [])])], scripts: words(json(read('package.json'))?.scripts),
  };
}

// ── The rules ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Looks at each file that ships, without its comments. `look` gives the places in the text. One line is one problem. */
const inCode = (project: Project, look: (code: string, file: string) => number[]): Place[] => project.shipped.flatMap((file) => {
  const code = bare(project.read(file));
  return [...new Set(look(code, file).map((at) => lineAt(code, at)))].map((line) => ({ file, line }));
});
const places = (code: string, what: RegExp) => [...code.matchAll(what)].map((m) => m.index);

/** From `at`, inside a parenthesis or a block: where it closes, and its first comma. `code` is hollow, so a text closes nothing. */
function closes(code: string, at: number): { end: number; comma: number } {
  let depth = 1, i = at, comma = -1;
  for (; i < code.length; i++) {
    const c = code[i]!;
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c) && --depth === 0) break;
    else if (c === ',' && depth === 1 && comma < 0) comma = i;
  }
  return { end: i, comma: comma < 0 ? i : comma };
}
/** What stands between the parentheses of each call that `what` finds, and its first argument. It may run over several lines. */
function calls(code: string, what: RegExp): { at: number; end: number; first: string }[] {
  const plain = hollow(code);
  return [...plain.matchAll(what)].map((m) => {
    const at = m.index + m[0].length, { end, comma } = closes(plain, at);
    return { at, end, first: code.slice(at, comma) };
  });
}

/** Where an answer holds the text of an exception: written there, or put in a variable of the same block before. A text that is only compared does not leave. */
function errorTexts(code: string): number[] {
  const plain = hollow(code), caught = [...plain.matchAll(/\bcatch\s*\(\s*\(?\s*([\w$]+)/g)].map((m) => m[1]!.replace(/\$/g, '\\$&'));
  const e = `(?:${[...new Set(['e', 'ex', 'err', 'error', 'cause', ...caught])].join('|')})`, read = '(?!\\s*(?:[!=]==|\\??\\.(?:includes|startsWith|endsWith|match)\\b))';
  const its = new RegExp(`(?<!\\.test\\(\\s*)(?:(?<![\\w$])${e}(?:\\s+as\\s+\\w+\\))?[?!]?\\.(?:(?:message|stack)\\b|toString\\(\\))|\\bString\\(${e}\\)|\\$\\{${e}\\})${read}`, 'g');
  const kept = [...plain.matchAll(/\b(?:const|let|var)\s+([\w$]+)[^=;\n]*=\s*(?:[^;\n]|\n\s*[?:.|&+])*/g)]
    .filter((m) => code.slice(m.index, m.index + m[0].length).search(its) >= 0)
    .map((m) => ({ from: m.index, to: closes(plain, m.index).end, name: new RegExp(`(?<![\\w$.])${m[1]!.replace(/\$/g, '\\$&')}(?![\\w$]|\\s*:)${read}`, 'g') }));
  return calls(code, ANSWER).flatMap(({ at, end }) => [
    ...places(code.slice(at, end), its), ...kept.filter((k) => k.from < at && at < k.to).flatMap((k) => places(plain.slice(at, end), k.name))].map((i) => at + i));
}

/** The rules that a file says it follows, on one of its first five lines. */
const follows = (text: string) => /^(?:.*\n){0,4}?\/\/ follows: (.+)/.exec(text)?.[1]?.split(',').map((x) => x.trim()) ?? [];

const TABLE = /\b(?:CREATE\s+(?:UNIQUE\s+|VIRTUAL\s+|TEMP(?:ORARY)?\s+)?(?:TABLE|INDEX|VIEW|TRIGGER)|ALTER\s+TABLE|DROP\s+(?:TABLE|INDEX|VIEW|TRIGGER))\s+["'`[$\w]/gi;
const STEP = /\bsql:\s*(?:`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")/g;
/** `c.text(…)` answers. `job.fail(…)` writes in our own tables. */
const ANSWER = /(?:\bnew Response|\bResponse\.json|(?:\b(?:json|text|html)|(?<![.\w$])(?:reply|answer|fail|refuse))(?:<[^>()]*>)?)\(/g;
/** A function that gives a promise, as its file declares it. */
const LATER = /\basync\s+function\s*\*?\s*([\w$]+)|\b(?:const|let)\s+([\w$]+)\s*(?::[^=\n]+)?=\s*async\b|\bfunction\s+([\w$]+)[^{;]*\)\s*:\s*Promise\b/g;
const laterIn = (code: string) => [...hollow(code).matchAll(LATER)].map((m) => (m[1] ?? m[2] ?? m[3])!);
/** The names of this file whose answer comes later: its own functions, and those that it imports from a file of the commit. */
function waited(p: Project, file: string, code: string): string[] {
  const brought = [...code.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)].flatMap(([, names = '', from = '']) => {
    const path = from.startsWith('#hub-core/') ? LIBRARY + from.slice(10) : join(folderOf(file), from);
    const at = ['', '.ts', '.tsx', '.mts', '.js', '.mjs', '/index.ts'].map((end) => path + end).find((f) => CODE.test(f) && p.paths.has(f)), there = at ? laterIn(bare(p.read(at))) : [];
    return names.split(',').map((n) => n.trim().split(/\s+as\s+/)).flatMap(([name = '', here = name]) => (there.includes(name) ? [here] : []));
  });
  return [...new Set([...laterIn(code), ...brought])];
}
// ── The small rules, one row each ──
const NOT_OURS = /^\.\.\/|^hub-core\/|(?:^|\/)(?:node_modules|dist|build|tests?|\.wrangler)\/|\.(?:test|spec|min)\./;
const FILES: Record<Where, (p: Project) => readonly string[]> = {
  code: (p) => p.shipped,
  scripts: (p) => [...p.paths].filter((f) => /\.(?:[cm]?[jt]s|py|sh)$/.test(f) && !NOT_OURS.test(f) && !p.shipped.includes(f)),
  pages: (p) => [...p.paths].filter((f) => /\.(?:html|[cm]?[jt]sx?)$/.test(f) && !NOT_OURS.test(f)),
  config: (p) => p.configs,
};
const SAMPLE: Record<Where, string> = { code: 'src/index.ts', scripts: 'scripts/one.ts', pages: 'src/page.ts', config: 'wrangler.jsonc' };
const ruleOf = ({ name, says, where, sample, never, texts, must = [], only, unless, home }: Row): Rule => ({
  name, says, sample: { [SAMPLE[where]]: where === 'code' ? `// follows: door\n${sample}` : sample },
  find: (p) => FILES[where](p).flatMap((file) => {
    const text = plain(file, p.read(file));
    if (home?.test(file) || (only && !only.test(text)) || unless?.test(text)) return [];
    const at = never ? places(texts ? text : hollow(text), never) : [];
    return [...must.filter((m) => !m.test(text)).map(() => 1), ...new Set(at.map((i) => lineAt(text, i)))].map((line) => ({ file, line }));
  }),
});

const OUTSIDE = /\bfetch\(|\.storage\b|\benv\.\w|\bDate\.now\(\)|\bnew Date\(\)|\bperformance\.now\(|['"]cloudflare:/g;

const OWES = /(?<![\w$.])(?:addOwed|addSend|settleSend|tryAgain)\(/g, WAKES = /\bwakeFor\(\s*['"`]outbox['"`]|\bwake\(/;
/** The method or the function around a place: the outermost block that is no class. */
function around(plain: string, at: number): [from: number, to: number] {
  const open: number[] = [];
  for (let i = 0; i < at; i++) {
    if (plain[i] === '{') open.push(i);
    else if (plain[i] === '}') open.pop();
  }
  const from = open.find((b) => !/\bclass\b[^{}]*$/.test(plain.slice(Math.max(0, b - 300), b)));
  return from === undefined ? [at, at] : [from, closes(plain, from + 1).end];
}

export const RULES: readonly Rule[] = [
  {
    name: 'tables', says: 'makes or changes a table outside the list of steps. Add a step (numbered-steps).',
    sample: { 'src/index.ts': "// follows: door\nexport const start = (sql: SqlStorage) => sql.exec('CREATE TABLE IF NOT EXISTS notes (id TEXT)');\n" },
    find: (p) => inCode(p, (code) => places(code.replace(STEP, (s) => s.replace(/[^\n]/g, ' ')), TABLE)),
  },
  {
    name: 'error text', says: "sends an exception's text in an answer. Answer one word, and log the reason (quiet-errors).",
    sample: { 'src/index.ts': "// follows: door\nexport const no = (e: Error) => Response.json({\n  error: e.message,\n}, { status: 500 });\n" },
    find: (p) => inCode(p, errorTexts),
  },
  {
    name: 'own address', says: 'calls one of our public addresses. Ask by a private binding (private-door).',
    sample: { 'src/index.ts': "// follows: door\nconst DESK = 'https://desk.example.com';\nexport const ask = (signal: AbortSignal) => fetch(`${DESK}/now`, { signal });\n" },
    find(p) {
      const ours = (host = '') => p.hosts.some((h) => host === h || host.endsWith(`.${h}`)), told = new Set<string>();
      const named = (code: string, exported = false) => [...code.matchAll(/(\bexport )?\bconst ([\w$]+)(?:\s*:\s*\w+)?\s*=\s*(?:new URL\(\s*)?["'`]https?:\/\/([^/"'`$:?]+)/g)]
        .filter((m) => ours(m[3]) && (m[1] || !exported)).map((m) => m[2]!);
      for (const f of p.shipped) for (const n of named(bare(p.read(f)), true)) told.add(n);
      return inCode(p, (code) => {
        const names = new Set([...told, ...named(code)]);
        return calls(code, /(?<![.\w$])(?:globalThis\.|self\.)?fetch\(/g)
          .filter((c) => [...c.first.matchAll(/["'`]https?:\/\/([^/"'`$:?]+)/g)].some((m) => ours(m[1])) || (c.first.match(/[\w$]+/g) ?? []).some((w) => names.has(w))).map((c) => c.at);
      });
    },
  },
  {
    name: 'owed work', says: "writes work owed, and nothing in this method asks for the alarm, so no one serves it. Say this.wakeFor('outbox') beside it (work-owed).",
    sample: { 'src/index.ts': "// follows: owner\nexport class Desk {\n  change(sql: SqlStorage) {\n    addOwed(sql, 'letter', 'a', 'a');\n  }\n}\n" },
    find: (p) => inCode(p, (code) => { const plain = hollow(code); return places(plain, OWES).filter((at) => !WAKES.test(code.slice(...around(plain, at)))); }),
  },
  {
    name: 'pure rule', says: 'says « rule » and uses a store, the network or a clock. Hand it the value.',
    sample: { 'src/index.ts': '// follows: rule\nexport const late = (at: number) => Date.now() > at;\n' },
    find: (p) => inCode(p, (code, file) => (follows(p.read(file)).includes('rule') ? places(code.replace(/(?<=[(,]\s*)now(?:\s*:\s*number)? = Date\.now\(\)/g, (s) => ' '.repeat(s.length)), OUTSIDE) : [])),
  },
  {
    name: 'forgotten await', says: 'puts « ! » before an answer that comes later, so the condition is always false and the door is open. Write « !(await …) ».',
    sample: { 'src/index.ts': "// follows: door\nconst same = async (a: string, b: string) => a === b;\nexport const shut = (given: string) => !same(given, 'x');\n" },
    find: (p) => inCode(p, (code, file) => {
      const names = waited(p, file, code).map((n) => n.replace(/\$/g, '\\$&'));
      return names.length ? places(hollow(code), new RegExp(`(?<!!)!\\s*(?:${names.join('|')})\\s*\\(`, 'g')) : [];
    }),
  },
  {
    name: 'imports', says: 'leads to no file of the commit and to no package, so nobody reads what is behind it. Commit the file, and import shared code by its path.',
    sample: { 'src/index.ts': "// follows: door\nimport { a } from './forgotten';\nexport default { a };\n" },
    find: (p) => [...p.lost],
  },
  {
    name: 'long line', says: `is longer than ${LONG} characters. One thing on a line.`,
    sample: { 'src/index.ts': `// follows: door\nexport const a = '${'a'.repeat(LONG)}';\n` },
    find: (p) => p.shipped.flatMap((file) => p.read(file).split('\n').flatMap((l, i) => (l.length > LONG ? [{ file, line: i + 1 }] : []))),
  },
  {
    name: 'long file', says: `is longer than ${TALL} lines. It counts once for each hundred more. Give one of its jobs a file of its own (one-check).`,
    sample: { 'src/index.ts': `// follows: door\n${'export {};\n'.repeat(TALL)}` },
    find: (p) => p.shipped.flatMap((file) => Array.from({ length: Math.max(0, Math.ceil((p.read(file).split('\n').length - 1 - TALL) / 100)) }, (_, i) => ({ file, line: TALL + 1 + i * 100 }))),
  },
  {
    name: 'no limit of time', says: 'waits for another computer with no limit. Give it a `signal`, or call `fetchOutside` (checked-input).',
    sample: { 'src/index.ts': "// follows: door\nexport const ask = () => fetch('https://tides.example.org');\n" },
    find: (p) => inCode(p, (code) => calls(code, /(?<![.\w$#]|\b(?:function|async|override)\s)(?:globalThis\.|self\.)?fetch\(/g)
      .filter((c) => !/\bsignal\b/.test(code.slice(c.at, c.end)) && !/^\)\s*(?::[^;={]*)?\{/.test(code.slice(c.end))).map((c) => c.at)),
  },
  ...ROWS.map(ruleOf),
  {
    name: 'tests', says: 'no test, or no script « test ». A Worker with nothing to test says why in known.json.',
    sample: { 'test/index.test.ts': null },
    find: (p) => (p.scripts.test && [...p.paths].some((f) => /\.(test|spec)\.\w+$/.test(f) && !/^\.\.\/|^hub-core\//.test(f)) ? [] : [{ file: 'package.json', line: 1 }]),
  },
  {
    name: 'commands', says: '(one-check)',
    sample: { 'package.json': '{ "scripts": { "check": "tsc || true", "types": "tsc --noEmit", "test": "vitest run", "build": "wrangler deploy" } }' },
    find(p) {
      const { check, card = '', types = '', build = '' } = p.scripts;
      // npm also starts « prebuild » and « postbuild » by itself.
      const run = Object.entries(p.scripts).filter(([name]) => /^(pre|post)?(check|card|types|test|build)$/.test(name)).map(([, s]) => s);
      const wrong = [
        [!p.configs.length, 'no configuration of a Worker, wrangler.jsonc'],
        [!p.paths.has('package-lock.json'), 'no package-lock.json'],
        [check !== 'node hub-core/check/run.mjs', 'the script is not "check": "node hub-core/check/run.mjs"'],
        [!/^node hub-core\/check\/cards\.mjs\b/.test(card), 'no script "card": "node hub-core/check/cards.mjs", with the folder of each Worker when there are several'],
        [!/\btsc\b/.test(types), 'no script like "types": "tsc --noEmit"'],
        [!/--dry-run/.test(build), 'no script like "build": "wrangler deploy --dry-run --outdir dist"'],
        [run.some((s) => /[|;]|passWithNoTests/.test(s)), 'a script that hides a failure, by « | », « ; » or « --passWithNoTests »'],
        [run.some((s) => s.split(/&&|;/).some((one) => /\bdeploy\b/.test(one) && !/--dry-run/.test(one))), 'a script that ships'],
      ] as const;
      return wrong.flatMap(([bad, what]) => (bad ? [{ file: 'package.json', line: 1, what }] : []));
    },
  },
  library,
  copies,
];

// ── The proof of the check itself ────────────────────────────────────────────────────────────────────────────────────────

/** A sound project, the smallest one. A rule finds nothing here, and finds its own sample once that is put over it. */
export const SOUND: Files = {
  'package.json': '{ "scripts": { "check": "node hub-core/check/run.mjs", "card": "node hub-core/check/cards.mjs", "types": "tsc --noEmit", "test": "vitest run", "build": "wrangler deploy --dry-run --outdir dist" } }',
  'package-lock.json': '{}',
  'wrangler.jsonc': '{ "main": "src/index.ts", "routes": [{ "pattern": "notes.example.com", "custom_domain": true }], "workers_dev": false, "preview_urls": false, "version_metadata": { "binding": "VERSION" } }',
  'known.json': '{ "hosts": ["example.com"], "accepted": {} }',
  'src/index.ts': "// follows: door\nexport default { fetch: () => new Response('ok') };\n",
  'test/index.test.ts': '',
};
export const projectOf = (files: Files): Project => readProject(Object.keys(files).filter((f) => files[f] !== null), (f) => files[f] ?? null);

/** The rules that no longer see their own sample, or that see a fault where there is none. */
export const blind = (rules: readonly Rule[] = RULES): string[] =>
  rules.filter((r) => r.find(projectOf(SOUND)).length || !r.find(projectOf({ ...SOUND, ...r.sample })).length).map((r) => r.name);

// ── The answer ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const isFigure = (a: Accepted | null) => Number.isInteger(a?.count) && a!.count > 0;
/** A figure that does not read counts for nothing here, and runRules names it. */
const total = (places?: Record<string, Accepted> | null) => Object.values(places ?? {}).reduce((n, a) => n + (isFigure(a) ? a.count : 0), 0);

/**
 * The lowest figure that each rule ever had in this project. `versions` are the known.json of the past, the oldest first. `back` says that a commit went
 * back to the exact contents of an earlier one, when that many versions had been written: the floor is then what it was that day.
 */
export function floorOf(versions: readonly { known: Known | null; back?: number | undefined }[]): Record<string, number> {
  const days: Record<string, number>[] = [{}];
  for (const { known, back } of versions) {
    const floor = { ...days[back ?? days.length - 1] };
    if (back === undefined) for (const [rule, places] of Object.entries(known?.accepted ?? {})) if (places && Object.values(places).every(isFigure)) floor[rule] = Math.min(floor[rule] ?? Infinity, total(places));
    days.push(floor);
  }
  return days.at(-1) ?? {};
}

/** Every problem of a project. What known.json accepts is left out, as long as its figure is exact, explained, and no higher than it ever was. */
export function runRules(project: Project, floor: Record<string, number>, rules: readonly Rule[] = RULES): Problem[] {
  const out: Problem[] = [], { known } = project;
  const about = (rule: string, say: string) => out.push({ file: 'known.json', line: 1, rule, say });
  if (!known?.accepted) about('known.json', project.paths.has('known.json') ? 'does not read. Repair it, or put back the one of the last commit.' : 'is missing. Run once: npm run check -- --learn');
  if (!project.hosts.length) about('own address', 'names none of our hosts, so this rule cannot run. Fill « hosts ».');
  for (const rule of rules) {
    const found = rule.find(project), accepted = known?.accepted?.[rule.name];
    if (known?.accepted && !accepted) about(rule.name, 'does not know this rule yet. Run: npm run check -- --learn');
    if (accepted && total(accepted) > (floor[rule.name] ?? Infinity))
      about(rule.name, `accepts ${total(accepted)}, and an earlier commit had ${floor[rule.name]}. A figure only goes down.`);
    for (const file of new Set([...found.map((f) => f.file), ...Object.keys(accepted ?? {})])) {
      const here = found.filter((f) => f.file === file), a = accepted?.[file], more = a ? ` (${here.length} here, ${a.count} known)` : '';
      if (here.length > (a?.count ?? 0)) out.push(...here.map((f) => ({ ...f, rule: rule.name, say: `${f.what ? `${f.what} ` : ''}${rule.says}${more}` })));
      else if (a && here.length < a.count) about(rule.name, `accepts ${a.count} in ${file}, and ${here.length} remain. Run: npm run check -- --learn`);
      if (a && !(isFigure(a) && a.why?.trim() && /^\d{4}-\d\d-\d\d$/.test(a.until))) about(rule.name, `gives no figure, no reason or no date (2027-01-31) for ${file}.`);
    }
  }
  return out;
}

/**
 * known.json after this reading. A rule that it never met takes its figures as they are. For any other, the sum can only go down: a problem that moved with
 * its code to another file is found there again, without its reason, and one that is new stays a problem. « copies (25) » follows « copies (19) »: its list
 * grew, so it is a rule never met, and the reasons already written stay.
 */
export function learn(project: Project, rules: readonly Rule[] = RULES): Known {
  const accepted: Known['accepted'] = {}, before = project.known?.accepted ?? {}, family = (name: string) => name.replace(/ \(\d+\)$/, '');
  for (const rule of rules) {
    const was = before[rule.name], older = was ?? Object.entries(before).find(([name]) => family(name) === family(rule.name))?.[1], now: Record<string, Accepted> = {};
    for (const { file } of rule.find(project)) (now[file] ??= { count: 0, why: older?.[file]?.why ?? '', until: older?.[file]?.until ?? '' }).count++;
    const free = !was || Object.values(now).reduce((n, a) => n + a.count, 0) <= total(was);
    accepted[rule.name] = Object.fromEntries(Object.entries(now).filter(([f]) => free || was[f]).map(([f, a]) => [f, free ? a : { ...a, count: Math.min(a.count, was[f]!.count) }]));
  }
  return { hosts: project.known?.hosts ?? [], accepted };
}

/** The accepted places whose date has passed. Only the night's reading asks, so that one commit gets the same answer on any day. */
export const late = (known: Known | null, today: string): string[] =>
  Object.entries(known?.accepted ?? {}).flatMap(([rule, places]) => Object.entries(places).filter(([, a]) => a.until < today).map(([file, a]) => `${file} · ${rule}: accepted until ${a.until}. ${a.why}`));
