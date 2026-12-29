// follows: release, undo, proof
// The gate's own file. It runs on the computer that ships, and no Worker imports it.
import type { Row } from '#hub-core/release/back';
import type { Config } from '#hub-core/release/practice';

export interface Change {
  /** The settings of each Worker that the change touches, as the deploy tool's own reader gives them. */
  readonly workers: readonly Config[];
  /** What the settings cannot show: a page that calls a service by its address. `{ site: ['api'] }` */
  readonly asks?: Readonly<Record<string, readonly string[]>>;
  /** For Workers that ask each other: the feature of open-by-rule that keeps the new calls closed until all of them are live. */
  readonly behind?: string;
}

type Fields = Record<string, unknown>;
const isFields = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x);
const fieldsOf = (x: unknown): Fields => (isFields(x) ? x : {});
const list = (x: unknown): Fields[] => (Array.isArray(x) ? x.filter(isFields) : []);
const nameOf = (c: Config): string => String(c.name);

/** The Workers of the change that this one needs: those it calls, those that hold its objects, those that read what it writes in a queue. */
function asksOf(config: Config, { workers, asks = {} }: Change): Set<string> {
  const { producers, consumers } = fieldsOf(config.queues), objects = list(fieldsOf(config.durable_objects).bindings);
  const queues = new Set([...list(producers).map((q) => q.queue), ...list(consumers).map((q) => q.dead_letter_queue)].filter(Boolean));
  const named = new Set<unknown>([
    ...[...list(config.services), ...list(config.tail_consumers), ...list(config.dispatch_namespaces).map((d) => fieldsOf(d.outbound))].map((s) => s.service),
    ...[...objects, ...list(config.workflows)].map((o) => o.script_name),
    ...workers.filter((w) => list(fieldsOf(w.queues).consumers).some((q) => queues.has(q.queue))).map(nameOf),
    ...(asks[nameOf(config)] ?? []),
  ]);
  return new Set(workers.map(nameOf).filter((name) => name !== nameOf(config) && named.has(name)));
}

/** The order of a change: each Worker after all those it asks. It throws when two ask each other and nothing keeps the new calls closed. */
export function orderOf(change: Change): string[] {
  const needs = new Map(change.workers.map((w) => [nameOf(w), asksOf(w, change)])), order: string[] = [];
  if (!needs.size || change.workers.some((w) => !w.name)) throw new Error('a change names one Worker or more, and each settings file has its « name »');
  if (needs.size < change.workers.length) throw new Error('two settings have the same name');
  for (const name of [...Object.keys(change.asks ?? {}), ...Object.values(change.asks ?? {}).flat()]) if (!needs.has(name)) throw new Error(`« ${name} » is in asks and not in the change`);
  const reach = (from: string, seen = new Set<string>()): Set<string> => {
    for (const to of needs.get(from) ?? []) if (needs.has(to) && !seen.has(to)) reach(to, seen.add(to));
    return seen;
  };
  while (needs.size) {
    const left = [...needs.keys()], free = left.find((name) => !reach(name).size);
    // Nobody is free: a circle that asks nobody outside itself goes whole, and the Workers that only call it come after.
    const first = free ?? left.find((name) => [...reach(name)].every((other) => reach(other).has(name)))!, next = free ? [free] : left.filter((name) => reach(first).has(name));
    if (!free && !change.behind) throw new Error(`« ${next.join(' » and « ')} » ask each other: ship the new calls closed, and name their feature in « behind »`);
    for (const name of next) needs.delete(name);
    order.push(...next);
  }
  return order;
}

/** For how many seconds the objects of a Worker may still run the code before this one. 0 when it has no class of its own.
 * A holder often binds none of its classes: the list « exports », or the older « migrations », then says that it has some. */
export function restOf(config: Config): number {
  const objects = fieldsOf(config.durable_objects), { mode, max_delay: delay } = fieldsOf(objects.code_update_strategy);
  const own = list(objects.bindings).some((b) => !b.script_name || b.script_name === config.name) || list(config.migrations).length > 0 || Object.values(fieldsOf(config.exports)).some((e) => fieldsOf(e).type === 'durable-object');
  return !own || mode === 'immediate' ? 0 : (typeof delay === 'number' ? delay : 300) + 30;
}

/** What the gate lends to the list. */
export interface Gate {
  /** When this change went live for this Worker, in milliseconds: the log has its passed row, and that version is still the live one. Otherwise null. */
  passed(worker: string): Promise<number | null>;
  /** The whole gate for one Worker: the check, the deploy, the live check and the row in the log. */
  ship(worker: string): Promise<{ readonly state: string; readonly why: readonly string[] }>;
  wait(ms: number): Promise<unknown>;
  now(): number;
}
/** One Worker of the change: its own gate, `gateOf(facts, m)`, and `vendorOf(m).serving`. `commit` is the one that ships its side. */
export interface Desk {
  readonly commit: string;
  readonly client?: string;
  readonly gate: { rows(worker: string, place?: string): readonly Row[]; ship(order: { commit: string; client?: string; go: true }): Promise<{ readonly state: string; readonly why: readonly string[] }> };
  serving(worker: string): Promise<{ readonly id: string } | null>;
}
/** A row is dated before its deploy. Three minutes more, and the objects are never thought older than they are. */
const DEPLOY = 180_000;
/** The gate of the list, made of the gate of each Worker. A row counts when its check passed, on this commit, and its version is still the live one. */
export function gateWith(desks: Readonly<Record<string, Desk>>, clock: Pick<Gate, 'wait' | 'now'>): Gate {
  const of = (worker: string): Desk => { const desk = desks[worker]; if (!desk) throw new Error(`« ${worker} » has no desk`); return desk; };
  return {
    wait: (ms) => clock.wait(ms), now: () => clock.now(),
    async passed(worker) {
      const { gate, commit, client, serving } = of(worker), live = await serving(worker);
      const row = gate.rows(worker, client ?? 'live').filter((r) => live && r.version === live.id && r.commit === commit && (r.state === 'live' || r.state === 'older')).at(-1);
      return row ? Date.parse(row.at) + DEPLOY : null;
    },
    ship(worker) { const { gate, commit, client } = of(worker); return gate.ship({ commit, ...(client ? { client } : {}), go: true }); },
  };
}

/** `live` is in the order of the release. A return takes it from the last to the first. */
export interface Shipped { readonly live: readonly string[]; readonly stopped: { readonly worker: string; readonly why: readonly string[]; readonly left: readonly string[] } | null }

/**
 * Ships the Workers of one change, one at a time. The first one that is not live stops the list. What is live only added, so it stays.
 * Run again, it goes on from there: a Worker with its passed row is not shipped twice.
 */
export async function shipList(change: Change, gate: Gate): Promise<Shipped> {
  const order = orderOf(change), live: string[] = [], of = (name: string) => change.workers.find((w) => nameOf(w) === name)!;
  for (const [i, worker] of order.entries()) {
    const left = order.slice(i + 1);
    let at = await gate.passed(worker);
    if (at === null) {
      const { state, why } = await gate.ship(worker);
      if (state !== 'live' && state !== 'older') return { live, stopped: { worker, why, left } };
      if ((await gate.passed(worker)) === null) throw new Error(`the gate shipped « ${worker} » and its log has no passed row`);
      at = gate.now(); // the check is over, so the whole delay counts from here
    }
    live.push(worker);
    // One object that says the new version proves nothing for the others, so a caller waits the whole delay.
    const rest = left.some((name) => asksOf(of(name), change).has(worker)) ? at + restOf(of(worker)) * 1000 - gate.now() : 0;
    if (rest > 0) await gate.wait(rest);
  }
  return { live, stopped: null };
}

/** A method, a field or a route that a later release replaced. Dates are in milliseconds. */
export interface Old {
  /** When the last caller of ours went live without it. */
  readonly since: number;
  /** Its last call in the log, or null, and how many days of the log were read. */
  readonly last: number | null;
  readonly read: number;
  /** The days of one full turn of the slowest schedule that can call it. */
  readonly turn: number;
  /** The files of our other Workers that still name it. */
  readonly named: readonly string[];
  /** For what people outside use: where the owner's yes is written, or null while there is none. Left out when nobody outside can call it. */
  readonly yes?: string | null;
}

/** Why the old way cannot leave yet. An empty list: it can, in a release of its own. */
export function keeps(old: Old, now: number): string[] {
  const days = Math.max(7, old.turn), quiet = (now - Math.max(old.since, old.last ?? 0)) / 86_400_000;
  return [
    ...(quiet >= days ? [] : [`${Math.floor(quiet)} quiet days, and it needs ${days}`]),
    ...(old.read >= days ? [] : [`${old.read} days of the log were read, and it needs ${days}`]),
    ...old.named.map((file) => `${file} still names it`),
    ...(old.yes === undefined || old.yes ? [] : ['people outside use it, and the owner has not ended it']),
  ];
}
