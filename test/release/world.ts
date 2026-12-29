// follows: proof, place
// A vendor, a network, a log and a clock, played in memory: what road.ts asks of a computer. Nothing here reaches the outside.
import type { Row } from '#hub-core/release/back';
import type { Config } from '#hub-core/release/practice';
import type { Changed, Computer, Kept, Ours, Vendor, Where } from '../../tools/release/road';

export const OLD = 'a'.repeat(40), NEW = 'b'.repeat(40), LATER = 'c'.repeat(40);
interface Made { id: string; tag: string }
export interface World {
  /** Every act, in its order: « deploy ll-bbs », « check », « pages … ». */ acts: string[]; rows: Kept[]; serving: Record<string, string>; versions: Record<string, Made[]>;
  secrets: Record<string, string[]>; rules: boolean; domains: { hostname: string; service: string }[]; unsaved: string[]; ancestors: string[]; changed: Changed; checkFails: string[]; time: number;
  /** The commit that is broken: the board answers its page and no conference. */ broken: string; network: boolean; deploy: 'ok' | 'fails' | 'fails late' | 'then silence'; calls: string[];
    message: string; needs: string; gone: string; /** The commit has the listener of the telemetry. Nobody made it at the vendor. */ listens: boolean; /** How many times a name server still says that it does not know the address. */ unknown: number;
}
const NAMES = ['ll-bbs', 'll-bbs-seal', 'll-bbs-next', 'll-bbs-seal-next', 'll-bbs-stand-in-next'], EMPTY = 'made by its first secret';
/** A person gave the secrets already, so each Worker exists and runs nothing of ours. */
export const world = (more: Partial<World> = {}): World => ({
  acts: [], rows: [], serving: Object.fromEntries(NAMES.map((n) => [n, EMPTY])), versions: Object.fromEntries(NAMES.map((n) => [n, [{ id: EMPTY, tag: '' }]])), rules: true, domains: [], unsaved: [],
    ancestors: [OLD, NEW], changed: {}, checkFails: [], time: Date.UTC(2026, 11, 25), broken: '', network: true, deploy: 'ok', calls: [], message: 'A change',
  secrets: Object.fromEntries(['', '-next'].flatMap((end) => [[`ll-bbs${end}`, ['SESSION_SECRET_1', 'OPERATORS']], [`ll-bbs-seal${end}`, ['NAMES_SECRET_1']], [`ll-bbs-stand-in${end}`, ['SEED']]])),
    needs: '', gone: '', listens: false, unknown: 0, ...more,
});

const settings = (where: Where, listens: boolean): Ours[] => {
  const end = where === 'next' ? '-next' : '', host = where === 'next' ? 'bbs-next.example.com' : 'bbs.example.com', common = { compatibility_date: '2026-08-22', triggers: { crons: [] } };
  const one = (folder: string, name: string, config: Config): Ours => ({ folder, name: name + end, problems: [], lines: [], config: { name: name + end, main: 'src/index.ts', ...common, ...config } });
  const all = [
    // Written in the wrong order on purpose: the bindings decide.
    one('bbs', 'll-bbs', {
      routes: [{ pattern: host, custom_domain: true }], secrets: { required: ['SESSION_SECRET_1', 'OPERATORS'] }, services: [{ binding: 'SEAL', service: `ll-bbs-seal${end}` }, ...(listens ? [{ binding: 'TELEMETRY', service: `ll-bbs-telemetry${end}`, entrypoint: 'Desk' }] : [])],
      r2_buckets: [{ binding: 'COPIES', bucket_name: `ll-bbs-copies${end}` }], exports: { Person: { type: 'durable-object', storage: 'sqlite' } },
    }),
    one('seal', 'll-bbs-seal', { secrets: { required: ['NAMES_SECRET_1'] }, ...(end ? { services: [{ binding: 'STAND_IN', service: 'll-bbs-stand-in-next' }] } : {}) }),
  ];
  if (listens) all.push(one('telemetry', 'll-bbs-telemetry', { exports: { Counts: { type: 'durable-object', storage: 'sqlite' } } }));
  return end ? [...all, one('stand-in', 'll-bbs-stand-in', { secrets: { required: ['SEED'] }, exports: { PostOffice: { type: 'durable-object', storage: 'sqlite' } } })] : all;
};

export function computer(w: World, where: Where = 'live', id = NEW): Computer {
  const tick = (): number => { w.time += 1000; return w.time; }, tagOf = (worker: string): string => w.versions[worker]?.find((v) => v.id === w.serving[worker])?.tag ?? '';
  const vendor = {
    serving: async (worker: string) => { if (!w.network) throw new TypeError('network'); return w.serving[worker] ? { id: w.serving[worker], tag: tagOf(worker), by: '', made: '' } : null; },
    seen: async (worker: string, target: Row) => ({ version: Boolean(w.versions[worker]?.some((v) => v.id === target.version)), gone: w.gone ? [w.gone] : [], secrets: [] }),
    classes: async (worker: string) => (!tagOf(worker) || worker.includes('seal') ? {} : { [worker.includes('stand-in') ? 'PostOffice' : worker.includes('telemetry') ? 'Counts' : 'Person']: { storage: 'sqlite' as const } }),
    secrets: async (worker: string) => w.secrets[worker] ?? [], domains: async () => { if (!w.network) throw new TypeError('network'); return w.domains; },
    rules: async (config: Config) => Object.fromEntries(((config.r2_buckets ?? []) as { bucket_name: string }[]).map((b) => [b.bucket_name,
      { rules: w.rules ? [{ enabled: true, deleteObjectsTransition: { condition: { type: 'Age', maxAge: 2_592_000 } } }] : [] }])),
    deploy: async (worker: string, version: string) => { w.acts.push(`return ${worker}`); w.serving[worker] = version; return null; },
  } as unknown as Vendor;
  const close = (row: Kept) => (end: Pick<Row, 'state' | 'version' | 'why'>): Row => { const at = w.rows.findIndex((r) => r.file === row.file); w.rows[at] = { ...w.rows[at]!, ...end };
    return w.rows[at]!; };
  const put = (worker: string): string => { const v = { id: `version-${tick()}`, tag: id.slice(0, 12) }; (w.versions[worker] ??= []).push(v); w.serving[worker] = v.id; return v.id; };
  return {
    where, host: where === 'next' ? 'bbs-next.example.com' : 'bbs.example.com', on: 'this one', vendor, workers: settings(where, w.listens), now: tick, wait: async (ms) => { w.time += ms; },
    named: async (host) => { w.acts.push(`is ${host} known?`); w.unknown -= 1; return w.unknown < 0; },
    fetch: async (url) => {
      if (w.unknown > 0) w.acts.push('asked an address that nobody knows');
      if (!w.network) throw new TypeError('network');
      const { pathname } = new URL(url), board = where === 'next' ? 'll-bbs-next' : 'll-bbs', tag = tagOf(board);
      if (!tag) return new Response(null, { status: 404 });
      if (pathname === '/health') return Response.json({ name: 'll-bbs', version: w.serving[board], tag });
      if (pathname === '/api/mail') return new Response(null, { status: 401 });
      if (pathname === '/api/desk/board') return tag && w.broken.startsWith(tag) ? new Response('{}', { status: 400 }) : Response.json({ conferences: [] });
      return pathname === '/release.json' ? Response.json({ v: 1 }) : new Response('<script src="/first.js">');
    },
    log: {
      rows: (worker, place) => w.rows.filter((r) => r.worker === worker && r.place === place), close,
      open(row) { const kept = { ...row, file: String(w.rows.length) }; w.rows.push(kept); return close(kept); },
    },
    commit: { id, message: w.message, unsaved: async () => w.unsaved, past: async (commit) => w.ancestors.includes(commit) },
    since: async (commit, worker) => ({ changed: commit === id ? {} : w.changed, before: worker.config }),
    check: async () => { w.acts.push('check'); return w.checkFails; },
    pages: async (how) => { w.acts.push('from' in how ? `pages from ${how.from}` : `pages without: ${how.without}`); return 'built'; },
    dry: async (worker) => { w.acts.push(`dry ${worker.name}`); return [...Object.keys((worker.config.exports ?? {}) as object), 'default']; },
    deploy: async (worker, strict) => {
      w.acts.push(`deploy ${worker.name}${strict ? ' strictly' : ''}`);
      if (w.deploy !== 'fails') { const version = put(worker.name); if (w.deploy === 'then silence') w.network = false; if (w.deploy !== 'fails late') return { version, said: [] }; }
      return { version: '', said: ['the tool stopped'] };
    },
    keep: (worker) => `${worker.name}.json`, triggers: async () => [], say: () => undefined, call: (text) => { w.calls.push(text); },
  };
}
