// follows: undo, release, proof
// The rows of the release log, and the way back that reads them. It runs on the computer that ships, and no Worker imports it.
import type { Verdict } from '#hub-core/release/live';

/** What going back costs. A: nothing. B: things are stored that the older code does not know. C: a class of objects changed. D: data moved. */
export type Undo = 'A' | 'B' | 'C' | 'D';

/** One row of the log: one act on one Worker in one place. It is written open, before the act, and closed once with what was seen. */
export interface Row {
  worker: string;
  /** « live » or « next ». For a client: its name, and its practice place ends in « -next ». */
  place: string;
  at: string;
  /** The computer that wrote it. */
  on: string;
  commit: string;
  /** The version that served before. Empty for a first release. */
  was: string;
  undo: Undo;
  /** What a return leaves behind, in the words of the commit: « Stays: … ». */
  stays: string;
  /** The questions of the live check that the version before already answered wrong. */
  wrong: string[];
  /** The stores that this release is bound to, as storesOf names them. */
  stores: string[];
  /** What the bundle exports, and the print of what was published. */
  names: string[];
  print: string;
  /** What was kept of this release, by its name. */
  copy: string;
  /** For a return: the version that it left, and « bad » when nobody may come back to it. */
  left?: string;
  bad?: boolean;
  /** nothing: the act reached nobody. */
  state: 'shipping' | 'nothing' | Verdict['state'];
  version: string;
  why: string[];
}

const PASSED: readonly Row['state'][] = ['live', 'older'];
const listed = (config: object, path: string): Record<string, unknown>[] => {
  const found = path.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], config);
  return Array.isArray(found) ? found : [];
};
/** The stores that stop a return when they are gone: « bucket:records », « kv:<id> », « queue:pages ». */
export function storesOf(config: object): string[] {
  const of = (kind: string, path: string, field: string) => listed(config, path).flatMap((one) => (typeof one[field] === 'string' ? [`${kind}:${one[field]}`] : []));
  return [...new Set([...of('bucket', 'r2_buckets', 'bucket_name'), ...of('kv', 'kv_namespaces', 'id'), ...of('queue', 'queues.producers', 'queue')])].sort();
}

/** The rows of the acts that reached people, in the order of time. */
const served = (rows: readonly Row[]) => rows.filter((r) => r.version && r.state !== 'nothing').sort((a, b) => a.at.localeCompare(b.at));
/** A version whose check failed, or that a return left as bad. A version whose check nobody finished is no better. */
const spoiled = (rows: readonly Row[]) => new Set(served(rows).flatMap((r) => [...(r.left && r.bad ? [r.left] : []), ...(PASSED.includes(r.state) ? [] : [r.version])]));

/** The last version whose check passed, before the first row of the version that is live. Rows of one Worker, in one place. */
export function goodBefore(rows: readonly Row[], live: string): Row | null {
  const all = served(rows), bad = spoiled(rows), first = all.findIndex((r) => r.version === live);
  return all.slice(0, Math.max(first, 0)).reverse().find((r) => !bad.has(r.version)) ?? null;
}
/** The version that somebody named. It must have passed here, and nobody may have left it as bad. */
export function named(rows: readonly Row[], version: string): Row | null {
  return spoiled(rows).has(version) ? null : served(rows).reverse().find((r) => r.version === version) ?? null;
}
/** The releases that the return takes away: every one that landed after the target. */
export function leaving(rows: readonly Row[], target: Row): Row[] {
  const all = served(rows), at = all.findLastIndex((r) => r.version === target.version && r.commit === target.commit);
  return all.slice(at + 1).filter((r) => r.version !== target.version && !r.left);
}

/** What the vendor says now. `version`: does it still have the target? `gone`: the stores of the target that no longer exist. `secrets`: when a secret took a new value since. */
export interface Seen { version: boolean; gone: readonly string[]; secrets: readonly string[] }
/** Why the vendor would refuse this return, or why it would do harm. Empty: go. */
export function blocks(away: readonly Row[], seen: Seen): string[] {
  return [
    ...away.filter((r) => r.undo === 'C').map((r) => `a class of objects changed on ${r.at.slice(0, 10)}, and no return crosses it`),
    ...away.filter((r) => r.undo === 'D').map((r) => `data moved on ${r.at.slice(0, 10)}, and the older code would read the old home`),
    ...(seen.version ? [] : ['the vendor no longer has that version']),
    ...seen.gone.map((store) => `${store} no longer exists`),
    ...seen.secrets.map((at) => `a secret took a new value on ${at.slice(0, 10)}, and that version holds the older one`),
  ];
}
/** The way back when there is no return: a new release. */
export const repair = (target: Row): string[] => [
  `Take the code of ${target.commit.slice(0, 12)} from Git.`,
  'Keep the settings of today: the classes in « exports », the stores, the list of secrets. A secret keeps its value of today.',
  'Commit, then ship it like any other release.',
];

const ALWAYS = ['every row and every file written since', 'the messages already sent', 'the steps already run in the objects', 'the work already owed or queued: the older code will do it', 'the pages already open, until they load again'];
/** What a return does not undo. */
export const whatStays = (away: readonly Row[]): string[] => [...away.flatMap((r) => (r.stays ? [r.stays] : [])), ...ALWAYS];

/** What the gate gives. Every one of them speaks of one Worker in one place. */
export interface Road {
  rows: readonly Row[];
  /** What a deploy would cut now, in words. No answer is an answer: it says that nobody knows. */
  busy: () => Promise<string[]>;
  seen: (target: Row) => Promise<Seen>;
  /** Writes the open row, and gives the way to close it. */
  open: (row: Row) => (end: Pick<Row, 'state' | 'version' | 'why'>) => Row;
  /** All the traffic to that version, and the objects at once. Never by force: null when it is done, or the reason of the vendor. */
  deploy: (version: string, message: string) => Promise<string | null>;
  /** Sets the routes and the schedules of that release, and says what it could not set. */
  triggers: (target: Row) => Promise<string[]>;
  /** The same check as after a deploy. */
  check: (version: string, left: string, wrong: string[]) => Promise<Verdict>;
  on: string; now: () => string;
}
/** `yes`: the person who is on air agreed. `drill`: the version that is left is a good one. */
export interface Asked { live: string; to?: string; why: string; yes?: boolean; drill?: boolean; go: boolean }
/**
 * back: the older version serves, and its check passed. plan: nothing was done yet. none: there is no good version. blocked: `next` is the repair.
 * waits: a person must agree first. bad: the return did not pass its check either. It stops there.
 */
export interface Return { state: 'back' | 'plan' | 'none' | 'blocked' | 'waits' | 'bad'; to: Row | null; why: string[]; stays: string[]; next: string[] }

/** One return, to one version, once. It never tries a third one. */
export async function back(road: Road, { live, to, why, yes = false, drill = false, go }: Asked): Promise<Return> {
  const target = to ? named(road.rows, to) : goodBefore(road.rows, live);
  const end = (state: Return['state'], reasons: string[], next: string[] = []): Return => ({ state, to: target, why: reasons, stays: away ? whatStays(away) : [], next });
  let away: Row[] | null = null;
  if (!road.rows.some((r) => r.version === live)) return end('none', ['the log has no row for the version that is live, so nobody knows what a return would cross'], ['Write its row with « note », then run it again.']);
  if (!target || target.version === live) return end('none', [to ? 'that version did not pass its check here, or it was left as bad' : 'no version before this one passed its check'], ['Ship a repair.']);
  away = leaving(road.rows, target);
  const stop = blocks(away, await road.seen(target));
  if (stop.length) return end('blocked', stop, repair(target));
  const cut = yes ? [] : await road.busy();
  if (cut.length) return end('waits', cut, ['Ask the person who is on air, then run it again with --yes.']);
  if (!go) return end('plan', []);

  const wrong = [...new Set(away.flatMap((r) => r.wrong))];
  const close = road.open({
    worker: target.worker, place: target.place, at: road.now(), on: road.on, commit: target.commit, was: live, undo: 'A', stays: '', wrong, stores: target.stores,
    names: target.names, print: target.print, copy: target.copy, left: live, bad: !drill, state: 'shipping', version: target.version, why: [why],
  });
  const refused = await road.deploy(target.version, `return: ${why}`);
  if (refused) {
    close({ state: 'nothing', version: '', why: [refused] });
    return end('blocked', [refused], repair(target));
  }
  const unset = await road.triggers(target);
  const seen = await road.check(target.version, live, wrong);
  close({ state: seen.state, version: target.version, why: [why, ...unset, ...seen.why] });
  return PASSED.includes(seen.state) ? end('back', [...unset, ...seen.why]) : end('bad', [...unset, ...seen.why], ['Call a person. Nothing goes back a second time by itself.']);
}
