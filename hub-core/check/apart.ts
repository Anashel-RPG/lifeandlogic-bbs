// follows: apart, proof, quiet
// Three proofs that the wall stands: the settings of two companies, the roads in the code, and a question asked every hour on the live Worker.
import type { Gated, Line } from '#hub-core/door/list';
import { RELEASE } from '#hub-core/door/release';
import { within } from '#hub-core/limit';
import { words } from '#hub-core/log';

// ── Two companies, two sets ──

/** The settings of one Worker, as the deploy tool reads them. */
export type Config = Readonly<Record<string, unknown>>;

/** How the code is built and run. Two sets share it, because their code is one. A key that is not here is looked at, so a new kind of store is never missed. */
const CODE = new Set([
  '$schema', 'configPath', 'userConfigPath', 'topLevelName', 'definedEnvironments', 'targetEnvironment', 'env', 'main', 'account_id', 'compatibility_date', 'compatibility_flags', 'compliance_region',
  'rules', 'build', 'no_bundle', 'minify', 'keep_names', 'tsconfig', 'alias', 'base_dir', 'find_additional_modules', 'preserve_file_names', 'jsx_factory', 'jsx_fragment', 'python_modules',
  'upload_source_maps', 'dev', 'limits', 'placement', 'assets', 'cache', 'version_metadata', 'secrets', 'triggers',
]);
/** A word of our own code, or a fixed word of the platform. It names nothing outside the Worker. */
const LABEL = new RegExp([
  String.raw`(^|\.)(binding|class_name|entrypoint|type|storage|state|renamed_to|props|store_id|zone_name|zone_id|jurisdiction|schedules|default_retention)(\.|$)`,
  String.raw`^containers\.(?!name$)`,
  String.raw`^(durable_objects\.bindings|send_email)\.name$`, String.raw`^migrations\.(tag|new_|deleted_|renamed_)`, String.raw`^migrations\.transferred_classes\.(from|to)$`,
].join('|'));
const ADDRESS = /[\w.+-]+@[\w.-]+|(?:[\w-]+\.)+[a-z]{2,}(?![\w-])/gi;

/** `things`: every outside thing that a set names, with the place where it is written. `words`: what its variables say. */
interface Named { readonly things: Map<string, string>; readonly words: Map<string, string> }
function named(value: unknown, path: string, out: Named): void {
  if (Array.isArray(value)) for (const one of value) named(one, path, out);
  else if (typeof value === 'object' && value !== null) for (const [key, one] of Object.entries(value)) { if (path || !CODE.has(key)) named(one, path ? `${path}.${key}` : key, out); }
  else if (typeof value !== 'string' || !value || LABEL.test(path)) return;
  // A model or a limit may be the same in both. An address says which company speaks.
  else if (/^(vars|define)\./.test(path)) {
    for (const [address] of value.matchAll(ADDRESS)) out.things.set(address.toLowerCase(), path);
    for (const word of value.split(/[\s,;"']+/)) if (word) out.words.set(word, path);
  } else out.things.set(/^routes?(\.|$)/.test(path) ? value.replace(/^\w+:\/\//, '').split('/')[0]!.toLowerCase() : value, path);
}

/**
 * What two companies would share. Each set is all the Workers of one company. The gate asks it before each deploy, and ships when the list is empty.
 * `common` names what stays shared, each with its reason. A line of it that no longer serves is refused too.
 */
export function sharedSets(sets: Readonly<Record<string, readonly Config[]>>, common: Readonly<Record<string, string>> = {}): string[] {
  const out: string[] = [], all = new Map<string, Named>(), held = new Map<string, { set: string; path: string }[]>(), unused = new Set(Object.keys(common));
  const excused = (value: string): boolean => Object.hasOwn(common, value) && Boolean(common[value]) && (unused.delete(value), true);
  if (Object.keys(sets).length < 2) out.push('two sets are compared, and one was given');
  for (const [set, configs] of Object.entries(sets)) {
    const mine: Named = { things: new Map(), words: new Map() };
    if (!configs.length) out.push(`${set}: no settings were given`);
    for (const config of configs) {
      if (!config.name) out.push(`${set}: a Worker has no name`);
      named(config, '', mine);
    }
    all.set(set, mine);
    for (const [value, path] of mine.things) held.set(value, [...(held.get(value) ?? []), { set, path }]);
  }
  for (const [value, places] of held) {
    if (places.length > 1 && !excused(value)) out.push(`« ${value} » is in ${places.map(({ set, path }) => `${set} (${path})`).join(' and in ')}`);
    // A route with a wildcard answers for every host under it.
    if (value.startsWith('*')) for (const { set, path } of places) if (path.startsWith('route')) for (const [host, others] of held) for (const other of others)
      if (other.set !== set && host !== value && host.includes('.') && host.endsWith(value.slice(1)) && !excused(value)) out.push(`« ${value} » in ${set} (${path}) answers for « ${host} » in ${other.set} (${other.path})`);
  }
  // A bucket or a Worker of the other company, named in a variable. The variables are compared with what the other set holds, never with its variables.
  for (const [set, { words: said }] of all) for (const [word, path] of said) for (const other of held.get(word) ?? [])
    if (other.set !== set && !/^(vars|define)\./.test(other.path) && !all.get(set)!.things.has(word) && !excused(word)) out.push(`« ${word} » in ${set} (${path}) is in ${other.set} (${other.path})`);
  for (const value of unused) out.push(`common « ${value} »: nothing shares it, or it gives no reason`);
  return out;
}

// ── One road in the code ──

/** What came with a request. In a queue, the code says `message.body`, which our own server wrote. */
const ASKED = String.raw`(?:(?:[\w.]+\.)?(?:request|params|query|url|f)|body)\s*[.[]`;
const ROADS: readonly (readonly [RegExp, string])[] = [
  [/\.\s*(?:getByName|idFromName|idFromString|newUniqueId)\s*\(/g, 'opens an object without its client'],
  [new RegExp(String.raw`\benv\s*\.\s*\w+\s*\.\s*(?:(?:put|get|head|delete|createMultipartUpload)\(\s*(?:[\x60'"]|${ASKED})|list\(\s*(?:\)|\{(?![^}]*(?:\bclient\.|\bfolder(?:Of)?\b))))`, 'g'), 'names a file by hand'],
  [/\bclientOf\(\s*(?!([\w.]+\.)?who\s*\))/g, 'takes the client from something else than the « who » of a gate'],
  [new RegExp(String.raw`(?:\b(?:clientIn|pathOf|folderOf|nameOf)\(|\baccount:)\s*${ASKED}`, 'g'), 'takes the client from a request (a queue says « message.body »)'],
];
/** The lines of a project that reach an object or a file by another road than its client. A line that must ends with « // apart: » and its reason. A name that passed through a variable is not seen. */
export const otherRoads = (files: Readonly<Record<string, string>>): string[] => Object.entries(files).flatMap(([file, whole]) => {
  // A comment is emptied and keeps its line. The text is then read whole, because a call is often cut over two lines.
  const lines = whole.split('\n').map((line) => (/^\s*(\/\/|\*|\/\*)/.test(line) ? '' : line)), text = lines.join('\n'), wrong = new Map<number, string>();
  const lineAt = (index: number): number => text.slice(0, index).split('\n').length;
  for (const [road, what] of ROADS) for (const hit of text.matchAll(road)) {
    const from = lineAt(hit.index), to = lineAt(hit.index + hit[0].length);
    if (!wrong.has(from) && !lines.slice(from - 1, to).some((line) => /\/\/ apart: \S/.test(line))) wrong.set(from, what);
  }
  return [...wrong].sort(([a], [b]) => a - b).map(([line, what]) => `${file}:${line} ${what}`);
});

// ── The hourly question ──

type Ids = Readonly<Record<string, string>>;
/** A client of ours that exists for this question only. `mark` is a text inside everything it holds, and nobody else may ever receive it. */
export interface Tester { readonly id: string; readonly mark: string; readonly ids: Ids }
/** One thing to ask. `byId`: it opens one thing by its id. Null when the ids that it needs were not given. */
export interface Read { readonly name: string; readonly byId: boolean; request(ids: Ids, home: string): Request | null }
export interface Probe {
  /** The address of the door, such as « https://shop.example ». */
  readonly home: string;
  readonly testers: readonly [Tester, Tester];
  /** Ids of the right form that exist nowhere. */
  readonly nowhere: Ids;
  readonly reads: readonly Read[];
  /** Signs the request in as this client and gives it to the door that everybody uses. */
  readonly ask: (client: string, request: Request) => Promise<Response>;
}
/** `open`: a client can learn something of another. `unproved`: this question proved nothing this time. The wall stands when both are empty. */
export interface Wall { readonly open: readonly string[]; readonly unproved: readonly string[]; readonly held: number }

/** Every line of the door that a person reads, so that a new one is asked, or named as unproved. A line kept for older clients is asked as one of them. */
export const readsOf = <Env>(table: readonly Line<Env>[], gate: Gated): Read[] => table.filter((line) => line.class === gate && 'method' in line && (line.method === 'GET' || line.method === 'ANY')).map(({ path, release }) => ({
  name: path, byId: path.includes(':'),
  request(ids, home) {
    const full = path.replace(/:(\w+)/g, (all, name: string) => (ids[name] ? encodeURIComponent(ids[name]) : all));
    return /[:*]/.test(full) ? null : new Request(home + full, { headers: { [RELEASE]: String(release) } });
  },
}));

const { failed } = words({ codes: ['WALL_OPEN', 'WALL_UNPROVED'] });
const SECONDS = 10;
/** The names under which a hurried route would take the client from the request. */
const NAMES = ['client', 'client_id', 'account', 'account_id', 'tenant', 'tenant_id', 'store', 'store_id', 'shop', 'workspace', 'workspace_id', 'company', 'owner'];

interface Heard { readonly status: number; readonly text: string }
const opens = ({ status }: Heard): boolean => status >= 200 && status < 400;
/** No answer, or one that says nothing about whose the thing is. */
const mute = ({ status }: Heard): boolean => !status || status === 401 || status === 429 || status >= 500;

/** Asks as each tester for its own things, then for the other's. It reads only. An answer that is late or broken proves nothing, and is never taken for a refusal. */
export async function probe({ home, testers, nowhere, reads, ask }: Probe): Promise<Wall> {
  const [a, b] = testers, open: string[] = [], unproved: string[] = [];
  if (!reads.length || a.id === b.id || !a.mark || !b.mark || a.mark.includes(b.mark) || b.mark.includes(a.mark)) throw new RangeError('the probe needs a question, and two testers with two marks');
  let held = 0;
  const hear = async (as: Tester, read: Read, ids: Ids, claims?: string): Promise<Heard> => {
    let request = read.request(ids, home);
    if (!request) return { status: 0, text: '' };
    if (claims) {
      const url = new URL(request.url);
      for (const name of NAMES) url.searchParams.set(name, claims);
      request = new Request(url, request);
      for (const name of NAMES) request.headers.set(`x-${name.replace('_', '-')}`, claims);
    }
    const asked = request;
    try {
      return await within(SECONDS, async () => { const answer = await ask(as.id, asked); return { status: answer.status, text: await answer.text() }; });
    } catch { return { status: 0, text: '' }; }
  };

  for (const read of reads) {
    const pairs = [[a, b], [b, a]] as const, own = await Promise.all(pairs.map(([me]) => hear(me, read, me.ids)));
    pairs.forEach(([me, other], i) => { if (own[i]!.text.includes(other.mark)) open.push(`${read.name}: ${me.id} receives what ${other.id} holds`); });
    // The refusals below mean something only when both things exist and both testers can read.
    const blind = pairs.filter(([me], i) => own[i]!.status !== 200 || !own[i]!.text.includes(me.mark));
    if (blind.length) { unproved.push(`${read.name}: ${blind.map(([me]) => me.id).join(' and ')} cannot read its own`); continue; }
    for (const [me, other] of pairs) {
      if (read.byId) {
        const [theirs, none] = await Promise.all([hear(me, read, other.ids), hear(me, read, nowhere)]);
        if (opens(theirs)) { open.push(`${read.name}: ${me.id} opens what ${other.id} holds`); continue; }
        if (none.status !== 404 || mute(theirs)) { unproved.push(`${read.name}: no clear answer to ${me.id}`); continue; }
        if (theirs.status !== 404 || theirs.text !== none.text) { open.push(`${read.name}: ${me.id} learns that something of ${other.id} exists`); continue; }
        held++;
      }
      // The false name goes with the id of the other: with its own id, a door that believes the name answers the same 404 as a wall.
      const claimed = await hear(me, read, read.byId ? other.ids : me.ids, other.id);
      if (claimed.text.includes(other.mark) || (read.byId && opens(claimed))) open.push(`${read.name}: ${me.id} is believed when it says that it is ${other.id}`);
      else if (mute(claimed)) unproved.push(`${read.name}: no answer to ${me.id} with a false name`);
      else held++;
    }
  }
  if (open.length) failed('WALL_OPEN', new Error('a client learns something of another'), { count: open.length, route: open[0]!.split(': ')[0] });
  if (unproved.length) failed('WALL_UNPROVED', new Error('the wall was not proved'), { count: unproved.length, route: unproved[0]!.split(': ')[0] });
  return { open, unproved, held };
}
