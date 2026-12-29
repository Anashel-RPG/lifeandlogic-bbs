// follows: quiet, vault, shared
/// <reference path="./node.d.ts" />
import { AsyncLocalStorage } from 'node:async_hooks';

// The library's own words. A project adds its own with words(). Nothing else is ever written.
const EVENTS = ['request', 'job', 'message', 'line', 'repaired', 'failed'] as const;
const CODES = [
  'UNEXPECTED', 'JOB_FAILED', 'STEP_FAILED', 'OWED_LATE', 'OWED_REFUSED', 'SECRET_MISSING', 'SETTING_MISSING', 'STORE_FAILED',
  'VENDOR_KEY_REFUSED', 'VENDOR_REFUSED', 'VENDOR_SILENT', 'NEIGHBOUR_SILENT', 'COUNT_REACHED',
] as const;
const FIELDS = [
  'route', 'method', 'status', 'ms', 'owner', 'caller', 'release', 'word', 'why', 'code', 'class', 'place', 'object', 'job', 'kind', 'tries', 'count', 'size', 'vendor', 'source',
] as const;
type Event = (typeof EVENTS)[number];
type Code = (typeof CODES)[number];
type Field = (typeof FIELDS)[number];
const events = new Set<string>(EVENTS), codes = new Set<string>(CODES), fields = new Set<string>(FIELDS);

export type Value = string | number | boolean | null | undefined;
export type Fields<F extends string = Field> = { readonly [K in F]?: Value };

/** `about` is in every line of a request, `more` in its last line only. */
interface Trace { readonly number: string; readonly about: Fields; more: Fields }
const here = new AsyncLocalStorage<Trace>();
const fresh = (): string => crypto.randomUUID().replaceAll('-', '').slice(0, 12);

/** The number of this request or of this job. It is in every line, and in the answer when something failed. */
export const number = (): string => here.getStore()?.number ?? fresh();

// A short code, an id, a route or a date. A sentence, an address with an « @ » and a web address do not pass.
const PLAIN = /^(?!.*\/\/)[\w.:/*+~-]{1,120}$/;
// Plain in shape, and still a person: a phone with or without its marks, a network address.
const PERSON = /^\+[\d.-]+$|^(1[.-]?)?\d{3}[.-]?\d{3}[.-]?\d{4}$|\d+(\.\d+){3}|::|^([\da-f]{1,4}:){7}/i;
// Plain in shape, and still a key: a run of more than 40 characters, or the first letters that the vendors give to theirs.
const KEY = /[\w-]{41}|(?<![a-z\d])((sk|rk|re|r8|hf|npm|whsec|gh[a-z]|shp[a-z]{2}|xox[a-z]|cf[a-z]{2})[_-][\w-]{20}|(akia|aiza|eyj)\w{12})/i;
function safe(value: unknown): Value {
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  return typeof value === 'string' && PLAIN.test(value) && !PERSON.test(value) && !KEY.test(value) ? value : 'bad_value';
}

function write(how: 'log' | 'error', event: string, given: Fields<string>, n: string): void {
  const line: Record<string, Value> = { event: events.has(event) ? event : 'bad_event', number: n };
  for (const [name, value] of Object.entries({ ...here.getStore()?.about, ...given })) {
    if (value === undefined) continue;
    if (!fields.has(name)) line.bad_field = true;
    else line[name] = name === 'code' && !codes.has(String(value)) ? 'bad_code' : safe(value);
  }
  console[how](line);
}

/** The file and the line where an error was made. Its message is cut off first: it can repeat what a person wrote, or a key. */
function placeOf(error: unknown): string | undefined {
  // A vendor's answer copied on an error can make a list of its message, which cannot be cut off. Then no place is written.
  if (!(error instanceof Error) || typeof error.stack !== 'string' || typeof error.message !== 'string') return undefined;
  const at = error.stack.indexOf(error.message);
  if (at < 0) return undefined; // the message was changed after somebody read the stack, which still holds the first one
  return error.stack.slice(at + error.message.length).split('\n').map((l) => /^\s+at .*?([\w.-]+\.(?:ts|js|mjs):\d+):\d+\)?$/.exec(l)?.[1]).find(Boolean);
}
const classOf = (error: unknown): string | undefined => (error instanceof Error ? error.name : error == null ? undefined : typeof error);

function writeFailed(code: string, error: unknown, given: Fields<string>): string {
  const n = number();
  write('error', 'failed', { ...given, code, class: classOf(error), place: placeOf(error) }, n);
  return n;
}

/** One line for something that happened. */
export function log(event: Event, given: Fields = {}): void { write('log', event, given, number()); }

/** One line for something that failed. Returns the number that the answer repeats. */
export function failed(code: Code, error: unknown, given: Fields = {}): string { return writeFailed(code, error, given); }

/** Adds to the last line of this request what is learned on the way: the owner's number, the kind of caller, a size. */
export function note(given: Fields): void {
  const trace = here.getStore();
  if (trace) trace.more = { ...trace.more, ...Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined)) };
}

/** What `note` has added so far. The private door puts it in the line of its call. */
export const noted = (): Fields => here.getStore()?.more ?? {};

/** Opens the trace of a request and writes its one line at the end. The route is the pattern that matched, never the address. */
export function trace(request: Request, route: string, work: () => Promise<Response>): Promise<Response> {
  const mine: Trace = { number: fresh(), about: { route }, more: {} }, from = Date.now();
  return here.run(mine, async () => {
    let status = 0;
    try {
      const answer = await work();
      status = answer.status;
      return answer;
    } finally {
      log('request', { ...mine.more, method: request.method, status, ms: Date.now() - from });
    }
  });
}

/** An object, a message or another Worker goes on under the number it was given, because the trace does not cross the call. Without a good one, a new number. */
export const follow = <T>(given: unknown, work: () => T): T =>
  here.run({ number: typeof given === 'string' && /^[0-9a-f]{12}$/.test(given) ? given : fresh(), about: {}, more: {} }, work);

/** Adds the project's own words, once, when its file loads. The types then refuse any other. */
export function words<const E extends string = never, const C extends string = never, const F extends string = never>(
  own: { events?: readonly E[]; codes?: readonly C[]; fields?: readonly F[] },
) {
  for (const e of own.events ?? []) events.add(e);
  for (const c of own.codes ?? []) codes.add(c);
  for (const f of own.fields ?? []) {
    if (f === 'event' || f === 'number') throw new RangeError(`« ${f} » is written by the log itself`); // it would replace the number that joins the lines
    fields.add(f);
  }
  type Known = Fields<F | Field>;
  return {
    log: (event: E | Event, given: Known = {}): void => write('log', event, given, number()),
    failed: (code: C | Code, error: unknown, given: Known = {}): string => writeFailed(code, error, given),
  };
}
