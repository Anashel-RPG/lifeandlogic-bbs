// follows: door, quiet, owner
import { network, sound, type Count, type Limit, type Tries } from '#hub-core/door/count';
import { ask } from '#hub-core/door/private';
import { failed } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import { nameOf } from '#hub-core/object/name';
import { addOwed, dropOwed, type Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { Closed, sha256, type Ring } from '#hub-core/vault/ring';

// ── At the door that asks for a link ──

const ADDRESS = /^[^\s@"(),:;<>[\]\\]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/** The one form of an address, for its print, its seal and its count. Null when it is not an address. */
export function addressOf(given: unknown): string | null {
  const address = typeof given === 'string' ? given.normalize('NFC').trim().toLowerCase() : '';
  return address.length <= 254 && ADDRESS.test(address) ? address : null;
}
/** The one mailbox behind an address: without its « +tag », and at Gmail without the dots, which Gmail ignores. For a block, and where two voices must be two people. Nobody writes to it. */
export function mailboxOf(address: string): string {
  const [name = '', domain = ''] = address.split('@'), box = name.replace(/(?<=.)\+.*$/, '');
  return /^(gmail|googlemail)\.com$/.test(domain) ? `${box.replaceAll('.', '')}@gmail.com` : `${box}@${domain}`;
}

/**
 * The page to come back to: a path of our own site, or the home page. It is read a second time once the browser's rules have been applied to it.
 * `page` is the page of the link. Coming back there would say « this link is over » to a person who has just signed in.
 */
export function ownPath(given: unknown, page?: string): string {
  if (typeof given !== 'string' || !/^\/[\x21-\x7e]{0,499}$/.test(given) || /^\/\/|\\/.test(given)) return '/';
  const here = 'https://here.invalid', to = new URL(given, here), path = to.pathname + to.search + to.hash;
  if (page && URL.canParse(page) && new URL(page).pathname === to.pathname) return '/';
  return to.origin === here && !path.startsWith('//') ? path : '/';
}

/** The page that the mail opens. It comes from the settings, on a host of ours, and never from the request. */
function pageOf(page: string | undefined, hosts: readonly string[]): string {
  const to = page && URL.canParse(page) ? new URL(page) : null;
  if (!to || to.protocol !== 'https:' || !hosts.includes(to.host) || to.search || to.hash) throw new Closed('the page of the link is missing, or is not on a host of ours');
  return to.href;
}

/** What must be there before anybody is served: the page, the rings, and the project's own needs, such as the mail binding and the access list. */
export interface LinkNeeds { readonly page: string | undefined; readonly hosts: readonly string[]; readonly rings: readonly Ring[]; readonly needs: readonly unknown[] }
/** Asked before the address is read, so what is missing closes the door to everybody alike. The link never leaves by another way than the mail. */
export async function linkReady({ page, hosts, rings, needs }: LinkNeeds): Promise<void> {
  pageOf(page, hosts);
  if (!needs.every(Boolean)) throw new Closed('a setting or a binding of the sign-in is missing');
  await Promise.all(rings.map((ring) => ring.sign('ready', 'yes')));
}

/** `pair`: one network asking for one address. `address`: everybody asking for one address, far above, because it only protects a mailbox. */
export interface AskLimits { readonly pair: Limit; readonly address: Limit }
/**
 * Counts one demand, listed address or not. The count by network alone stands in front, on the line of the door.
 * A stranger fills the pair of their own network, so the owner of the address still receives a link.
 */
export async function mayAskLink(request: Request, address: string, how: { tries: DurableObjectNamespace<Tries> | undefined; limits: AskLimits | undefined; ring: Ring }): Promise<boolean> {
  const { tries, limits, ring } = how, pair = sound(limits?.pair), everybody = sound(limits?.address);
  if (!tries) throw new Closed('nobody counts here');
  const name = nameOf('address', (await ring.print('ask-link', address)).replace('.', '-')), from = await network(request, ring);
  const one = (key: string, limit: Limit, loud: boolean): Promise<Count> => ask<Count>(async () => tries.getByName(name).count(key, limit, loud), 5);
  return (await one(`ask-link/${from}`, pair, false)).ok && (await one('ask-link', everybody, true)).ok;
}

// ── At the door that receives the link ──

/** The network where the mail filters of large companies open every link. Nobody gets a session from there. */
const ROBOTS_NETWORK = 8075, HUMAN = 30;
/** Why this request is a mail robot, or null. Asked before the link is read, so a robot leaves it whole. A request with no score is not a robot. */
export function mailRobot(request: Request): 'robot_network' | 'robot_known' | 'robot_score' | null {
  const { asn, verifiedBotCategory: kind, botManagement } = (request.cf ?? {}) as { asn?: unknown; verifiedBotCategory?: unknown; botManagement?: { score?: unknown; verifiedBot?: unknown } | null };
  const score = Number(botManagement?.score ?? 0);
  if (Number(asn) === ROBOTS_NETWORK) return 'robot_network';
  if (botManagement?.verifiedBot === true || (typeof kind === 'string' && kind)) return 'robot_known';
  return score >= 1 && score < HUMAN ? 'robot_score' : null;
}

const LINK = /^(([\w-]{1,64})\.([0-9a-f]{64}))\.(v\d{1,4}\.[\w-]{43})$/;
/** Whose object to ask, and the print to bring to it. Null when the signature is not ours: a forged link wakes no object. */
export async function readLink(ring: Ring, given: string): Promise<{ readonly person: string; readonly print: string } | null> {
  const [, signed, person, secret, signature] = LINK.exec(given) ?? [];
  return signed && person && secret && signature && (await ring.verify('link', signed, signature)) ? { person, print: await sha256(secret) } : null;
}

// ── In the person's object ──

/** `hours`: the life of a link. `again` and `uses`: how many seconds after its first use, and how many times in all, it still opens. `late`: how old a demand may be when its letter leaves, in seconds. */
export interface LinkLimits { readonly hours: number; readonly again: number; readonly uses: number; readonly late: number }
const MOST: LinkLimits = { hours: 24, again: 300, uses: 5, late: 900 };
/** Reads the limits of the settings. A project may lower them. One that is missing, or above ours, stops the start. */
export function linkLimits(given: Partial<LinkLimits> | undefined): LinkLimits {
  const of = (name: keyof LinkLimits): number => {
    const n = given?.[name];
    if (n === undefined || !Number.isInteger(n) || n < 1 || n > MOST[name]) throw new Closed(`the limit « ${name} » of a link is between 1 and ${MOST[name]}`);
    return n;
  };
  return { hours: of('hours'), again: of('again'), uses: of('uses'), late: of('late') };
}

/** The step that the person's class adds to its own list, beside OWED. A link is kept under the print of its secret. */
export const LINKS: Step = {
  name: 'links',
  sql: 'CREATE TABLE links (print TEXT PRIMARY KEY, what TEXT NOT NULL, until INTEGER NOT NULL, first INTEGER, uses INTEGER NOT NULL) WITHOUT ROWID',
};
interface Row extends Record<string, SqlStorageValue> { what: string; first: number | null; uses: number }

/** `send` opens the sealed address and sends the letter with this link. It throws when the mail did not leave. */
export interface Letter { readonly person: string; readonly page: string | undefined; readonly hosts: readonly string[]; readonly ring: () => Ring; readonly send: (link: string) => Promise<unknown> }
/** The mail service says no for this address, and another try would hear the same. */
const NEVER = ['E_RECIPIENT_SUPPRESSED', 'E_RECIPIENT_NOT_ALLOWED', 'E_RECIPIENT_PLAN_RESTRICTED', 'E_VALIDATION_ERROR'];
const codeOf = (e: unknown): string => (typeof e === 'object' && e && 'code' in e ? String(e.code) : '');

/** The links of one person, in that person's object. `W` is what the project finds again at the click, such as the page to come back to. */
export class Links<W> {
  readonly #storage: DurableObjectStorage;
  readonly #limits: LinkLimits;
  readonly #wake: (job: 'links' | 'outbox', at?: number) => void;
  /** How many times the links were dropped. In memory: a restart also stops the letter that reads it. */
  #drops = 0;

  /** `wake` asks the base of the object for its two jobs: `links`, below, and `outbox`, which holds the letters. */
  constructor(storage: DurableObjectStorage, limits: LinkLimits, wake: (job: 'links' | 'outbox', at?: number) => void) {
    this.#storage = storage;
    this.#limits = limits;
    this.#wake = wake;
  }

  /** Writes that a letter is owed, in the caller's write. No secret exists yet. Each demand has its own row, so an old one that waits never delays a new one. */
  owe(what: W): void {
    this.#wake('outbox');
    addOwed(this.#storage.sql, 'link', crypto.randomUUID(), JSON.stringify(what));
  }

  /** The handler for the outbox. Each try makes a new secret, and the links of the tries before it still open: one of those mails may have left. */
  letters({ person, page, hosts, ring, send }: Letter): Record<'link', Handler> {
    return { link: async ({ ref, since, tries }, signal) => {
      const about = { job: 'outbox', kind: 'link', tries }, { sql } = this.#storage, drops = this.#drops;
      // The person has asked again by now. A letter that comes an hour later frightens more than it helps.
      if (Date.now() - since > this.#limits.late * 1000) return void failed('OWED_LATE', new RangeError('a sign-in letter was too old to leave'), about);
      const secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(''), print = await sha256(secret);
      const signed = `${person}.${secret}`, link = `${pageOf(page, hosts)}#${signed}.${await ring().sign('link', signed)}`, until = Date.now() + this.#limits.hours * 3_600_000;
      signal.throwIfAborted();
      if (drops !== this.#drops) return; // « sign out everywhere » came while the secret was being made
      this.#wake('links', until);
      sql.exec('INSERT INTO links (print, what, until, first, uses) VALUES (?, ?, ?, NULL, 0)', print, ref, until);
      try { await send(link); } catch (e) {
        const why = codeOf(e) || undefined;
        if (!NEVER.includes(why ?? '')) { failed('VENDOR_REFUSED', e, { ...about, why }); throw e; }
        sql.exec('DELETE FROM links WHERE print = ?', print);
        failed('OWED_REFUSED', e, { ...about, why });
      }
    } };
  }

  /**
   * Spends the link, and gives back what was asked with it. Null when it is unknown, too old or used up. Open the session right after, with no wait.
   * After its first use it opens again for a short time, a few times in all: a double click, or a robot that nothing gave away.
   */
  spend(print: string): W | null {
    const now = Date.now(), { sql } = this.#storage, [row] = sql.exec<Row>('SELECT what, first, uses FROM links WHERE print = ? AND until > ?', print, now).toArray();
    if (!row || row.uses >= this.#limits.uses || (row.first !== null && now - row.first > this.#limits.again * 1000)) return null;
    sql.exec('UPDATE links SET first = COALESCE(first, ?), uses = uses + 1 WHERE print = ?', now, print);
    return JSON.parse(row.what) as W;
  }

  /** Ends every link that was sent and every letter that still waits. Called where all the sessions of the person end. */
  dropLinks(): void {
    this.#drops++;
    this.#storage.sql.exec('DELETE FROM links');
    dropOwed(this.#storage.sql, 'link');
  }

  /** The job that the object runs at the nearest end: it erases the links that are over. */
  get job(): Job {
    return { seconds: 5, run: () => {
      this.#storage.sql.exec('DELETE FROM links WHERE until <= ?', Date.now());
      return this.#storage.sql.exec<{ next: number | null }>('SELECT MIN(until) AS next FROM links').one().next;
    } };
  }
}
