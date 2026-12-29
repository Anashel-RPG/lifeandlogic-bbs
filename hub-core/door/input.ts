// follows: door, quiet, shape
import { Refused } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import { failed, log } from '#hub-core/log';
import { Closed } from '#hub-core/vault/ring';

/** What was changed in a person's text, by the name of its field. The answer repeats it, and the page says it. */
export interface Repair { readonly field: string; readonly why: string }

/** Reads a body as it comes, and stops at the ceiling. `whole` is false when something was left unread. */
async function upTo(body: ReadableStream<Uint8Array> | null, most: number): Promise<{ bytes: Uint8Array<ArrayBuffer>; whole: boolean }> {
  if (!(most > 0)) throw new Closed('the ceiling of a body is missing');
  const pieces: Uint8Array[] = [], reader = body?.getReader();
  let size = 0;
  for (let next = await reader?.read(); next && !next.done && size <= most; next = size > most ? undefined : await reader?.read()) {
    pieces.push(next.value);
    size += next.value.length;
  }
  if (size > most) await reader?.cancel().catch(() => undefined);
  return { bytes: new Uint8Array(await new Blob(pieces).slice(0, most).arrayBuffer()), whole: size <= most };
}

/** The whole value fits the pattern, whatever its author forgot at its two ends. */
const fits = (value: unknown, pattern: RegExp): value is string =>
  typeof value === 'string' && new RegExp(`^(?:${pattern.source})$`, pattern.flags.replace(/[gmy]/g, '')).test(value);

// What no screen shows, and the marks that make a line read backwards. The joiners that build an emoji stay.
const UNSEEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;

/**
 * What a caller gave, read one named field at a time. What nobody names is never seen.
 * A text is repaired. A value that decides (an amount, a recipient, a role, a date) is right, or the answer is BAD_REQUEST with the name of its field.
 */
export class Fields {
  readonly #given: object;
  readonly #at: string;
  readonly repairs: Repair[];

  constructor(given: unknown, at = '', repairs: Repair[] = []) {
    if (typeof given !== 'object' || given === null || (Array.isArray(given) && !at)) throw new Refused('BAD_REQUEST', at.slice(-41, -1) || 'body');
    this.#given = given;
    this.#at = at;
    this.repairs = repairs;
  }

  #of(name: string): unknown { return Object.hasOwn(this.#given, name) ? (this.#given as Record<string, unknown>)[name] ?? undefined : undefined; }
  /** « title », or « lines.amount » for a field of any line of a list. */
  #path(name: string): string { return Array.isArray(this.#given) ? this.#at.slice(0, -1) : this.#at + name; }
  /** A key of a refusal has 40 characters. The end of a long path is what names the field. */
  #wrong(name: string): Refused { return new Refused('BAD_REQUEST', this.#path(name).slice(-40)); }

  /** Whether a field that may be absent is there. An empty box of a form is absent. */
  given(name: string): boolean {
    const value = this.#of(name);
    return value !== undefined && value !== '';
  }

  /** Says that something was changed or left out: once for the answer, and once in our log, without the words of the person. */
  left(name: string, why: string): void {
    const field = this.#path(name);
    if (this.repairs.some((r) => r.field === field && r.why === why)) return;
    this.repairs.push({ field, why });
    log('repaired', { kind: field, why });
  }

  /** What a person wrote, repaired: cleaned of what no screen shows, and shortened. It never refuses, and a missing text is ''. */
  text(name: string, most: number): string {
    const value = this.#of(name);
    if (value === undefined) return '';
    if (typeof value === 'object') { this.left(name, 'not_text'); return ''; }
    const came = String(value).replace(/\r\n?/g, '\n').trim(), clean = came.toWellFormed().replace(UNSEEN, '').trim();
    if (clean !== came) this.left(name, 'cleaned');
    if (clean.length <= most) return clean;
    this.left(name, 'shortened');
    return clean.slice(0, most).replace(/[\ud800-\udbff]$/, ''); // never half of an emoji
  }

  /** A whole number between two bounds. Money is in cents. The figures of a query are read too: « 12 », and never « 12.5 », « 1e3 » or « twelve ». */
  whole(name: string, least: number, most: number): number {
    const value = this.#of(name), n = fits(value, /0|-?[1-9]\d{0,14}/) ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || !(n >= least && n <= most)) throw this.#wrong(name);
    return n;
  }

  /** One value of a closed list. This is how a caller chooses a sort, a column, a tool or a file. */
  oneOf<const T extends string | number | boolean>(name: string, list: readonly T[]): T {
    const value = this.#of(name), known = list.find((one) => one === value);
    if (known === undefined) throw this.#wrong(name);
    return known;
  }

  /** A text that fits its pattern from end to end. */
  match(name: string, pattern: RegExp): string {
    const value = this.#of(name);
    if (!fits(value, pattern)) throw this.#wrong(name);
    return value;
  }

  /** A day that exists, as « 2026-12-24 ». */
  day(name: string): string {
    const value = this.match(name, /\d{4}-\d{2}-\d{2}/), at = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== value) throw this.#wrong(name);
    return value;
  }

  /** The fields of an object inside this one. */
  inside(name: string): Fields {
    const value = this.#of(name);
    if (typeof value !== 'object' || Array.isArray(value)) throw this.#wrong(name);
    return new Fields(value, `${this.#path(name)}.`, this.repairs);
  }

  /** A list, one line at a time: `f.each('tags', (tags, at) => tags.text(at, 40))`. A missing list is empty, and the ceiling of the body bounds its length. */
  each<T>(name: string, read: (list: Fields, at: string) => T): T[] {
    const value = this.#of(name);
    if (value === undefined) return [];
    if (!Array.isArray(value)) throw this.#wrong(name);
    const list = new Fields(value, `${this.#path(name)}.`, this.repairs);
    return value.map((_, at) => read(list, String(at)));
  }
}

/** A body that is a small file, up to a ceiling. A big one goes by `heavy-file`, which never holds it whole. */
export async function readBytes(request: Request, most: number): Promise<Uint8Array<ArrayBuffer>> {
  const { bytes, whole } = await upTo(request.body, most);
  if (!whole) throw new Refused('TOO_LARGE', `most_${most}_bytes`);
  return bytes;
}

/** A body that is one text and nothing else. */
export const readText = async (request: Request, most: number): Promise<string> => new TextDecoder().decode(await readBytes(request, most));

/** The JSON body as it came, for what must change its shape before anybody names its fields (`older-client`). Every other reader uses readSmall. */
export async function readRaw(request: Request, most: number): Promise<unknown> {
  const text = await readText(request, most);
  try { return text ? JSON.parse(text) : {}; } catch { throw new Refused('BAD_REQUEST', 'body'); }
}

/** The fields of a form that a page sends with no script. A name written twice counts once, by its last value. A file in it is no text, so `text` refuses it. */
export async function readForm(request: Request, most: number): Promise<Fields> {
  const same = new Response(await readBytes(request, most), { headers: { 'content-type': request.headers.get('content-type') ?? '' } });
  return new Fields(Object.fromEntries(await same.formData().catch(() => { throw new Refused('BAD_REQUEST', 'body'); })));
}

/** The JSON body of a request, up to a ceiling that only protects the machine. Never in front of a vendor's delivery: that one is stored first. */
export const readSmall = async (request: Request, most: number): Promise<Fields> => new Fields(await readRaw(request, most));

/** The fields of a query. A name written twice counts once, by its last value. */
export const queryOf = (url: URL): Fields => new Fields(Object.fromEntries(url.searchParams));

/** An id from a path. One that cannot exist is answered like one that does not. */
export function id(value: string | undefined, pattern: RegExp): string {
  if (!fits(value, pattern)) throw new Refused('NOT_FOUND');
  return value;
}

/** The only way for a value to enter HTML, in a page or in an email. A script reads it from a data attribute, never from its own text. */
export const inHtml = (value: string): string => value.replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);

const NAME = /([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]/;
const INSIDE = /(^|\.)(localhost|local|localdomain|internal|intranet|private|lan|home|corp|arpa|onion)$/;

/** Whether a host is a public name. An address in figures has none, in whatever way it is written. */
export const isPublic = (host: string): boolean => host.length <= 253 && fits(host, NAME) && !INSIDE.test(host);

export interface Trip {
  /** The rule of the route, asked again for each host on the way. */
  readonly allowed: (host: string) => boolean;
  readonly seconds: number;
  /** How many bytes are read. The rest is left, and `whole` is then false. */
  readonly most: number;
  /** Sent to the first host, and to no other. */
  readonly headers?: Readonly<Record<string, string>>;
}
export interface Outside { readonly status: number; readonly type: string; readonly address: string; readonly bytes: Uint8Array<ArrayBuffer>; readonly whole: boolean }

function stepTo(address: string, trip: Trip, from?: URL): URL {
  let to: URL;
  try { to = new URL(address, from); } catch { throw new Refused('BAD_REQUEST', 'address'); }
  if (to.protocol === 'http:') to.protocol = 'https:';
  if (to.protocol !== 'https:' || to.port || to.username || to.password || !isPublic(to.hostname) || !trip.allowed(to.hostname)) throw new Refused('BAD_REQUEST', 'address');
  return to;
}

/** Reads an address that a caller gave. The host of each step is judged before it is asked, five moves at most. */
export async function fetchOutside(address: string, trip: Trip): Promise<Outside> {
  try {
    return await within(trip.seconds, async (signal) => {
      let at = stepTo(address, trip);
      const { origin } = at;
      for (let moves = 0; moves <= 5; moves++) {
        const answer = await fetch(at, { redirect: 'manual', signal, headers: at.origin === origin ? { ...trip.headers } : {} });
        const to = [301, 302, 303, 307, 308].includes(answer.status) ? answer.headers.get('location') : null;
        if (to === null) return { status: answer.status, type: answer.headers.get('content-type') ?? '', address: at.href, ...(await upTo(answer.body, trip.most)) };
        await answer.body?.cancel();
        at = stepTo(to, trip, at);
      }
      throw new Refused('BAD_REQUEST', 'address');
    });
  } catch (e) {
    if (e instanceof Refused || e instanceof Closed) throw e;
    failed('VENDOR_SILENT', e, { kind: 'outside' });
    throw new Refused('TRY_AGAIN');
  }
}
