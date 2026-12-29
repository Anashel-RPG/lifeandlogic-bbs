// follows: rule, need, quiet
// Each batch of completed board runs becomes one sum. lists.json supplies known route and class names. Release tags have their own check.
// The address of a request, its headers and its country are never read here.
import type { Told } from '../../bbs/src/meter';
import lists from './lists.json';

/** What one door did. `steps`: how many of its runs ended in each step of time. */
export interface Cell { n: number; bad: number; readonly steps: Record<string, number> }
/** What one class of objects did. `read` and `wrote` are rows. */
export interface Work { calls: number; read: number; wrote: number }
/** `tags`: the releases that answered. */
export interface Sum { readonly at: number; readonly doors: Record<string, Cell>; readonly objects: Record<string, Work>; readonly tags: string[] }

const CHANNEL = 'll-bbs', DOORS: ReadonlySet<string> = new Set(lists.doors), CLASSES: ReadonlySet<string> = new Set(lists.classes);
/** The place of every word that is not in our list. */
export const OTHER = 'other';
export const classOf = (word: unknown): string => (typeof word === 'string' && CLASSES.has(word) ? word : OTHER);
/** A visitor who leaves before the end of an answer is no error of ours. */
const FINE: ReadonlySet<string> = new Set(['ok', 'canceled', 'responseStreamDisconnected']);
/** The tag of a release is written by our release tool. Anything of another form is left out. */
const TAG = /^[\w.+~-]{1,64}$/;

/** Sixteen steps for each ten times longer, from half a millisecond to more than five minutes. */
const PER = 16, LOW = 0.5, STEPS = 96;
export const stepOf = (ms: number): number => Math.min(STEPS - 1, Math.max(0, Math.floor(PER * Math.log10(Math.max(ms, LOW) / LOW))));
/** Use 0.5 for the median or 0.9 for the start of the slowest tenth. Interior steps span less than 17%. The estimate is null without timings. */
export function under(steps: Readonly<Record<string, number>>, share: number): number | null {
  const all = Object.entries(steps).map(([step, n]) => [Number(step), n] as const).sort(([a], [b]) => a - b), total = all.reduce((sum, [, n]) => sum + n, 0);
  let left = total * share;
  for (const [step, n] of all) {
    // The runs of a step are taken as spread evenly in it. The first step begins at zero.
    if (left <= n) return Math.round((step ? LOW * 10 ** ((step + left / n) / PER) : (LOW * 10 ** (1 / PER) * left) / n) * 10) / 10;
    left -= n;
  }
  return null;
}

/** Adds one cell to another, in place. */
export function join(to: Cell, more: Cell): Cell {
  to.n += more.n;
  to.bad += more.bad;
  for (const [step, n] of Object.entries(more.steps)) to.steps[step] = (to.steps[step] ?? 0) + n;
  return to;
}
export const blank = (): Cell => ({ n: 0, bad: 0, steps: {} });

const toldBy = (run: TraceItem): (Told | null)[] => run.diagnosticsChannelEvents.filter((one) => one.channel === CHANNEL).map((one) => one.message as Told | null);
/** The door that the run said itself. A word that is not in our list is never kept. */
function doorOf(run: TraceItem): string {
  const said = toldBy(run).map((one) => one?.d).find((d) => d !== undefined);
  return said !== undefined && DOORS.has(said) ? said : OTHER;
}

const rows = (n: unknown): number => (Number.isSafeInteger(n) && (n as number) > 0 ? n as number : 0);
/** One run of an object: a call, an alarm, a message on a line or its end. */
function work(sum: Sum, run: TraceItem): void {
  const told = toldBy(run), of = (sum.objects[classOf(run.entrypoint)] ??= { calls: 0, read: 0, wrote: 0 });
  of.calls++;
  for (const one of told) if (Array.isArray(one?.r)) { of.read += rows(one.r[0]); of.wrote += rows(one.r[1]); }
}

/** One run. Only a request to our Worker counts as a request: a call to an object, an alarm or a private call does not. */
function hear(sum: Sum, run: TraceItem): void {
  const tag = run.scriptVersion?.tag;
  if (tag && TAG.test(tag) && !sum.tags.includes(tag)) sum.tags.push(tag);
  if (run.executionModel === 'durableObject') { work(sum, run); return; }
  if (run.executionModel !== 'stateless' || !run.event || !('request' in run.event)) return;
  const status = 'response' in run.event ? run.event.response?.status ?? 0 : 0;
  // A line that stays open for an hour did not take an hour to answer. Its run comes when it closes, with 101 or with no status at all.
  const steps = status === 101 || (!status && FINE.has(run.outcome)) ? {} : { [stepOf(run.wallTime)]: 1 };
  join(sum.doors[doorOf(run)] ??= blank(), { n: 1, bad: !FINE.has(run.outcome) || status >= 500 ? 1 : 0, steps });
}

/** Some runs, as one sum, at the time they were heard, or null when none of them is counted. A run that cannot be read is lost alone. */
export function heard(runs: readonly TraceItem[], at: number): Sum | null {
  const sum: Sum = { at, doors: {}, objects: {}, tags: [] };
  for (const run of runs) try { hear(sum, run); } catch { /* this one is not counted, and the others are */ }
  return Object.keys(sum.doors).length || Object.keys(sum.objects).length || sum.tags.length ? sum : null;
}
