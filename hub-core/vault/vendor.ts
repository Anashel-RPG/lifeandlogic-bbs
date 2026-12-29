// follows: vault, quiet, ceiling
import { within } from '#hub-core/limit';
import { failed } from '#hub-core/log';
import { Closed } from '#hub-core/vault/ring';

/** One vendor, in one file of the project: the only place that names its host, its header and its binding. */
export interface Vendor {
  readonly name: string;
  /** Written in the code, never read from an answer or an address. */
  readonly host: string;
  readonly key: SecretsStoreSecret | undefined;
  readonly header: (key: string) => readonly [name: string, value: string];
  readonly seconds: number;
  /** For a vendor that says in the body of a failure what its status does not: the word it means, or nothing for the usual one. The body goes no further. */
  readonly meant?: (status: number, body: string) => VendorWord | undefined;
}

/**
 * What a vendor's answer means for us. The vendor's own text stays with the vendor.
 * KEY: the key or the account is refused, a person must act. BUSY and DOWN: later. REFUSED: this request will never pass. MOVED: it points to another address.
 * SILENT: no answer that we could read. After SILENT and after DOWN, the vendor may have done the work.
 */
export type VendorWord = 'KEY' | 'BUSY' | 'DOWN' | 'REFUSED' | 'SILENT' | 'MOVED';
export class VendorSaid extends Error {
  override readonly name = 'VendorSaid';
  readonly word: VendorWord;
  readonly status: number;
  /** The seconds that the vendor asks us to wait, or 0 when it says nothing. */
  readonly after: number;
  constructor(word: VendorWord, status = 0, after = 0) {
    super(`${word} ${status}`);
    this.word = word;
    this.status = status;
    this.after = after;
  }
}

/** Reads a key from the vault, just before the call. Keep it in no variable of the module. Nothing there, or a vault that does not answer, means closed. */
export async function vendorKey(binding: SecretsStoreSecret | undefined): Promise<string> {
  const value = await within(5, async () => binding?.get()).catch(() => undefined), key = typeof value === 'string' ? value.trim() : '';
  if (!/^[\x21-\x7e]+$/.test(key)) throw new Closed('a vendor key is missing from the vault or from the settings');
  return key;
}

// 409: the vendor is still at work on our first try. The next one, with the same act, gets its answer.
const WORD: Readonly<Record<number, VendorWord>> = { 401: 'KEY', 402: 'KEY', 403: 'KEY', 408: 'DOWN', 409: 'DOWN', 425: 'DOWN', 429: 'BUSY' };
const wordOf = (status: number): VendorWord | undefined =>
  status < 300 ? undefined : status < 400 ? 'MOVED' : WORD[status] ?? (status >= 500 ? 'DOWN' : 'REFUSED');

// An id that is « .. » climbs out of its place in the address, and asks the vendor another question with our key. The runtime drops spaces and line ends first.
const climbs = (path: string): boolean => /(^|[/\\])(\.|%2e){1,2}($|[/\\])/i.test(path.replace(/[\0- ]/g, '').split(/[?#]/, 1)[0]!);

type Read<T> = (answer: Response) => Promise<T>;

/** One request. The key is added when the host is the vendor's, and for no other. A redirect is given back as an address and never followed here. */
async function one<T>(vendor: Vendor, key: string | undefined, url: URL, init: RequestInit, signal: AbortSignal, read: Read<T>): Promise<{ got: T } | { to: URL; status: number }> {
  if (url.protocol !== 'https:') throw new VendorSaid('MOVED');
  const headers = new Headers(init.headers);
  if (key && url.host === vendor.host) headers.set(...(vendor.header(key) as [string, string]));
  const answer = await fetch(url, { ...init, headers, signal, redirect: 'manual' }), word = wordOf(answer.status);
  if (!word) return { got: await read(answer) };
  const to = word === 'MOVED' ? answer.headers.get('location') : null, meant = word === 'MOVED' ? undefined : vendor.meant?.(answer.status, await answer.text());
  if (!answer.bodyUsed) await answer.body?.cancel();
  if (!to) throw new VendorSaid(meant ?? word, answer.status, Math.max(0, Number(answer.headers.get('retry-after')) || 0));
  return { to: new URL(to, url), status: answer.status };
}

/** Reads the key, then starts the vendor's clock: a slow vault is « closed », and nothing has left. One line in our log, and one word for the caller. */
async function told<T>(vendor: Vendor, above: AbortSignal | null | undefined, work: (signal: AbortSignal, key: string) => Promise<T>): Promise<T> {
  try {
    if (!(vendor.seconds > 0)) throw new Closed('the settings give no time limit for this vendor');
    const key = await vendorKey(vendor.key);
    return await within(vendor.seconds, (signal) => work(signal, key), above ?? undefined);
  } catch (e) {
    if (e instanceof Closed) {
      failed(vendor.seconds > 0 ? 'SECRET_MISSING' : 'SETTING_MISSING', e, { vendor: vendor.name });
      throw e;
    }
    const said = e instanceof VendorSaid ? e : new VendorSaid('SILENT');
    failed(said.word === 'KEY' ? 'VENDOR_KEY_REFUSED' : said.word === 'SILENT' ? 'VENDOR_SILENT' : 'VENDOR_REFUSED', e, { vendor: vendor.name, status: said.status });
    throw said;
  }
}

/**
 * One call to a vendor, and the reading of its answer, inside one time limit. The key goes to the vendor's host only, never through a redirect.
 * Put an id in the path with encodeURIComponent. A path that leads out of the one written is refused.
 * Any answer but a good one is thrown as one word: `callVendor(MAIL, '/emails', { method: 'POST', body }, (answer) => answer.json())`.
 * `read` only reads, and reads to the end. Judge what it gives after the call: what it throws is told as SILENT.
 */
export function callVendor<T>(vendor: Vendor, path: string, init: RequestInit, read: Read<T>): Promise<T> {
  return told(vendor, init.signal, async (signal, key) => {
    const url = new URL(path, `https://${vendor.host}`);
    if (url.host !== vendor.host || climbs(path)) throw new VendorSaid('MOVED');
    const end = await one(vendor, key, url, init, signal, read);
    if ('to' in end) throw new VendorSaid('MOVED', end.status);
    return end.got;
  });
}

/**
 * Reads a file at an address that the vendor's answer gave. The vendor's host receives the key, and any other host, redirects included, receives nothing of ours.
 * For a file that takes longer than a call, give the vendor with other seconds.
 */
export function vendorFile<T>(vendor: Vendor, address: string, read: Read<T>, above?: AbortSignal): Promise<T> {
  return told(vendor, above, async (signal, key) => {
    let url = new URL(address, `https://${vendor.host}`), mine: string | undefined = key;
    for (let hop = 0; hop < 5; hop++) {
      if (url.host !== vendor.host) mine = undefined; // once outside, the address is no longer the vendor's word, even when it leads back
      const end = await one(vendor, mine, url, {}, signal, read);
      if ('got' in end) return end.got;
      url = end.to;
    }
    throw new VendorSaid('MOVED');
  });
}
