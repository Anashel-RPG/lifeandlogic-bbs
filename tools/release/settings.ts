// follows: setting, place, vault
// The settings of one place: its private file, laid over the settings that the repository holds. Nothing here reads a file or the network.
import { practiceOf, type Config, type Practice } from '#hub-core/release/practice';

export type Name = 'stand-in' | 'seal' | 'telemetry' | 'bbs';
/** The portal runs in the same account. Its settings name the Worker, entry point, display name, consent page and `home` page for accepting new terms.
 * The live board uses `live` to enable the portal. Hosted practice uses the stand-in when a portal entry exists and the board version supports it. */
export interface PortalOf { readonly service: string; readonly entrypoint: string; readonly name: string; readonly page: string; readonly home: string; readonly live: boolean }
/** The private file, BBS_PLACE. It holds addresses and numbers. A secret and a key have no line here. */
export interface PlaceFile {
  /** The number of the account that holds the Workers. */
  readonly account: string;
  /** The address of the board, and the one of its practice place. */
  readonly host: string; readonly practice: string;
  /** Who the letters come from. */
  readonly mail: string;
  /** The vault of the account, and the name of the line that holds the key of the mail service. */
  readonly vault: { readonly store: string; readonly mail: string };
  /** Other values for the variables of the board: BOARD, RUN_BY, CONTACT, OPENING, LOBBIES. */
  readonly vars?: Readonly<Record<string, string | number>>;
  /** The portal whose agents vote from this board. Without it, the folders that show a portal are closed. */
  readonly portal?: PortalOf;
  /** The listener that counts what the board does. `live`: the board that people use has it. Without this line it has none, and its release ships none. The practice place always has it. */
  readonly telemetry?: { readonly live: boolean };
  /** The folder of the log, from the folder of this file. « releases » when it is not said. */
  readonly log?: string;
}

type Fields = Record<string, unknown>;
const isFields = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x);
const NUMBER = /^[0-9a-f]{32}$/, HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
const PARTS = ['account', 'host', 'practice', 'mail', 'vault', 'vars', 'portal', 'telemetry', 'log'], KEY = /\b(re|sk|rk|whsec|cf[a-z]{2})_\w{12,}|\bsk-\w{12,}|PRIVATE KEY/;
const isExample = (text: string): boolean => /(^|[@./_])example[.-](com|org|net|test)\b|\.example\b/.test(text) || /^0+$/.test(text);

/** Why this file cannot serve. `real`: something is about to ship, so an invented value is a fault too. */
export function placeProblems(given: unknown, real: boolean): string[] {
  if (!isFields(given)) return ['the file of the place is one JSON object'];
  const out: string[] = [], text = (name: string, value: unknown, form: RegExp, what: string) => {
    if (typeof value !== 'string' || !form.test(value)) out.push(`${name}: ${what}`);
    else if (real && isExample(value)) out.push(`${name}: it still holds the invented value`);
  };
  // A word that nobody reads is a wish that nobody heard.
  for (const name of Object.keys(given)) if (!PARTS.includes(name)) out.push(`« ${name} » is no line of this file`);
  if (KEY.test(JSON.stringify(given))) out.push('it holds a key: a key lives in the vault, and a secret on its Worker');
  const vault = isFields(given.vault) ? given.vault : {}, { host, practice } = given;
  text('account', given.account, NUMBER, 'the 32 characters of the account');
  text('host', host, HOST, 'the address of the board, as « bbs.example.com »');
  text('practice', practice, HOST, 'the address of the practice place, as « bbs-next.example.com »');
  text('mail', given.mail, /^[^<>\r\n]{1,80} <[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>$/, 'who the letters come from, as « My board <bbs@example.com> »');
  text('vault.store', vault.store, NUMBER, 'the 32 characters of the vault');
  text('vault.mail', vault.mail, /^[\w-]{1,120}$/, 'the name of the line of the vault that holds the key of the mail service');
  if (typeof host === 'string' && typeof practice === 'string' && (host === practice || host.endsWith(`.${practice}`))) out.push('practice: the board stands at this address or under it');
  if (given.vars !== undefined && !isFields(given.vars)) out.push('vars: an object of values');
  for (const [name, value] of Object.entries(isFields(given.vars) ? given.vars : {})) {
    if (!['string', 'number'].includes(typeof value)) out.push(`vars.${name}: a text or a number. A list changes in the repository, with a commit`);
    if (['HOSTS', 'PAGE', 'MAIL_FROM'].includes(name)) out.push(`vars.${name}: it comes from « host » and « mail »`);
    if (['PORTAL_PAGE', 'PORTAL_NAME', 'PORTAL_HOME'].includes(name)) out.push(`vars.${name}: it comes from « portal »`);
  }
  if (given.portal !== undefined) {
    const portal = isFields(given.portal) ? given.portal : {};
    text('portal.service', portal.service, /^[a-z0-9][a-z0-9-]{0,62}$/, 'the name of the Worker of the portal');
    text('portal.entrypoint', portal.entrypoint, /^[A-Z]\w{0,62}$/, 'the name of its way in for a board');
    text('portal.name', portal.name, /^[^<>\r\n]{1,60}$/, 'what people call the portal');
    text('portal.page', portal.page, /^https:\/\/[a-z0-9.-]+\/[\w/-]*$/, 'the address of its page where somebody says yes, with https and no question');
    text('portal.home', portal.home, /^https:\/\/[a-z0-9.-]+\/[\w/-]*$/, 'the address of its page where an agent accepts new terms, with https and no question');
    if (typeof portal.live !== 'boolean') out.push('portal.live: true when the board that people use binds it, or false');
  }
  if (given.telemetry !== undefined && !(isFields(given.telemetry) && typeof given.telemetry.live === 'boolean' && Object.keys(given.telemetry).length === 1))
    out.push('telemetry: « live » alone, true when the board that people use has its listener, or false');
  if (given.log !== undefined && (typeof given.log !== 'string' || !given.log)) out.push('log: the folder of the log');
  return out;
}

const PORTAL = 'PORTAL', TELEMETRY = 'TELEMETRY';
const hostOf = (config: Config): string => String(((config.routes as Fields[] | undefined)?.[0] ?? {}).pattern ?? '');
/** Every text of a value, with one address in the place of another. */
function moved(value: unknown, from: string, to: string): unknown {
  if (typeof value === 'string') return from ? value.split(from).join(to) : value;
  if (Array.isArray(value)) return value.map((one) => moved(one, from, to));
  return isFields(value) ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, moved(one, from, to)])) : value;
}

/** The place as an earlier commit knew it: a value whose variable came after that commit is left out. For the commit that ships, such a value is a mistake, and `liveOf` refuses it. */
export function knownTo(board: Config, place: PlaceFile): PlaceFile {
  const vars = isFields(board.vars) ? board.vars : {};
  return place.vars ? { ...place, vars: Object.fromEntries(Object.entries(place.vars).filter(([key]) => Object.hasOwn(vars, key))) } : place;
}

/** These settings use the sample host from `board`. The `bound` flag requests the portal binding for this board version.
 * The `heard` flag selects whether telemetry receives completed board runs. */
export function liveOf(name: Name, file: Config, board: Config, place: PlaceFile, bound = place.portal?.live === true, heard = place.telemetry?.live === true): Config {
  const out = structuredClone(file) as Fields, from = hostOf(board), vars = isFields(out.vars) ? out.vars : {};
  out.account_id = place.account;
  if (out.routes) out.routes = moved(out.routes, from, place.host);
  if (out.vars) out.vars = moved(vars, from, place.host);
  if (name === 'seal') (out.vars as Fields).MAIL_FROM = place.mail;
  if (name === 'bbs') for (const [key, value] of Object.entries(place.vars ?? {})) {
    if (!Object.hasOwn(vars, key) || typeof vars[key] !== typeof value) throw new Error(`vars.${key}: the board has no variable of this name and of this kind`);
    (out.vars as Fields)[key] = value;
  }
  // A version from before the portal has no line for its page, and gets no binding either.
  if (name === 'bbs' && bound && place.portal && Object.hasOwn(vars, 'PORTAL_PAGE')) {
    const { service, entrypoint, name: called, page, home } = place.portal;
    out.services = [...(Array.isArray(out.services) ? out.services as Fields[] : []), { binding: PORTAL, service, entrypoint, props: { caller: String(out.name) } }];
    Object.assign(out.vars as Fields, { PORTAL_PAGE: page, PORTAL_NAME: called, PORTAL_HOME: home });
  }
  // Said in both cases: a list that is not written would stay as another release left it.
  if (name === 'bbs') {
    const service = `${String(out.name)}-telemetry`;
    out.tail_consumers = heard ? [{ service }] : [];
    if (heard) out.services = [...(Array.isArray(out.services) ? out.services as Fields[] : []), { binding: TELEMETRY, service, entrypoint: 'Desk', props: { caller: String(out.name) } }];
  }
  if (Array.isArray(out.secrets_store_secrets)) out.secrets_store_secrets = (out.secrets_store_secrets as Fields[]).map((one) => ({ ...one, store_id: place.vault.store,
    secret_name: place.vault.mail }));
  // Without a list, the deploy tool leaves the schedules of another release in place.
  out.triggers = { crons: [], ...(isFields(out.triggers) ? out.triggers : {}) };
  return out;
}

/** This applies the practice address to practice.json. When both configurations include the portal, practice uses its real name and terms page with the stand-in. */
export function ownOf(own: Practice, place: PlaceFile): Practice {
  const out = moved(own, own.host, place.practice) as Practice, { portal } = place;
  return portal && out.vars && Object.hasOwn(out.vars, 'PORTAL_NAME') ? { ...out, vars: { ...out.vars, PORTAL_NAME: portal.name, PORTAL_HOME: portal.home } } : out;
}
/** The settings of the practice Worker. They keep our way to write the log: the question part of an address never enters it. */
export const nextOf = (live: Config, own: Practice): Config => ({ ...practiceOf(live, own), ...(live.observability ? { observability: live.observability } : {}) });

/** Where two settings differ, by the path of each value. */
export function differences(a: unknown, b: unknown, at = ''): string[] {
  if ((isFields(a) && isFields(b)) || (Array.isArray(a) && Array.isArray(b)))
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) => differences((a as Fields)[key], (b as Fields)[key], at ? `${at}.${key}` : key));
  return JSON.stringify(a) === JSON.stringify(b) ? [] : [at];
}
const MAY = /^(account_id|triggers|triggers\.crons|routes\.\d+\.pattern|vars\.\w+|secrets_store_secrets\.\d+\.(store_id|secret_name))$/;
/** The settings without the portal and the listener, which the file of the place alone binds. Another listener than ours stays, and is a difference. */
function withoutPlace({ tail_consumers: hears, ...config }: Config): Config {
  const others = (Array.isArray(hears) ? hears as Fields[] : []).filter((one) => one.service !== `${String(config.name)}-telemetry`);
  return { ...config, ...(others.length ? { tail_consumers: others } : {}), ...(Array.isArray(config.services) ? { services: (config.services as Fields[]).filter((one) => one.binding !== PORTAL && !(one.binding === TELEMETRY && one.service === `${String(config.name)}-telemetry`)) } : {}) };
}
/** What the settings of a place change and may not: anything but the account, the addresses, the vault, the portal, the listener and the plain values. */
export function changedToo(file: Config, written: Config): string[] {
  const none = JSON.stringify((written.triggers as Fields | undefined)?.crons) === '[]', may = (path: string): boolean => MAY.test(path) && (none || !path.startsWith('triggers'));
  return differences(withoutPlace(file), withoutPlace(written)).filter((path) => !may(path)).map((path) => `the settings of the place change « ${path} »: this changes in the repository, with a commit`);
}
