// follows: view, ceiling, quiet
// Once a night, after the copies: how many objects, rows and files the board has. It walks the two buckets a short page at a time, keeps sums and its place, and tells the listener.
// Watch counts its own rows and asks Access directly. Other row counts come from the newest copy, so a closed account can count for up to 17 days.
import { ask } from '#hub-core/door/private';
import { failed, number } from '#hub-core/log';
import { CopiedObject, type CopyList } from '#hub-core/object/copy';
import { quoted, tablesIn } from '#hub-core/object/tables';
import { accessAt, BOARD, from, patient } from '../ask';
import { typeOf } from '../files/kinds';
import type { TelemetryNight } from '../shapes/ops';
import { folderOf, heldFor, purposeOf, shelfOf, type Kind, type Purpose } from './piles';

type Env = Cloudflare.Env;
const HOUR = 3_600_000, DAY = 24 * HOUR;
/** The copies are made in the hour that follows `NIGHT`, and one that failed is tried again. Two hours later, the night is over. */
const OVER = (CopiedObject.NIGHT + 2) * HOUR;
/** A copy is made again every fourteen days even when nothing changes, so an object that lives has one in the last seventeen. */
const LIVES = 17 * DAY;
/** `AT_ONCE`: reads in flight, as in the copies. `PAGES`: a run may make ten thousand calls, and a page makes fifteen hundred at most. `SOON`: the wait between two runs of one walk. */
const AT_ONCE = 6, PAGES = 6, SOON = 10_000;
/** Names of one page. Each file is opened, so a page of files is short. `HEAD`: the first bytes, which say its type. */
const NAMES = 1000, FILES = 200, HEAD = 4096;
/** After every key of a folder. */
const END = '~';

/** The newest copy seen of the object that the walk is at. */
interface Newest { readonly folder: string; readonly kind: string; readonly at: number; readonly key: string }
interface Walk { readonly night: string; readonly began: number; at: 'copies' | 'files' | 'tell'; after: string; newest: Newest | null; readonly sums: Record<string, [n: number, held: number]> }
/** The one entry `census` of the watch: the last night that was told, and the walk that is under way. */
interface Place { readonly told?: string; readonly walk?: Walk }

/** The night that is over, by its morning. */
const nightOf = (now: number): string => new Date(now - OVER).toISOString().slice(0, 10);

/** The library's own entry and SQLite's own table say nothing of how much an object holds. */
const OWN = ['steps', 'sqlite_sequence'];
/** Every row and every entry of an object that has no copy, counted as its copy would count them. */
export function rowsIn({ sql, kv }: DurableObjectStorage): number {
  const tables = tablesIn(sql).filter((t) => t.kind === 'table').reduce((sum, { name }) => sum + sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quoted(name)}`).one().n, 0);
  return tables + [...kv.list()].filter(([key]) => !OWN.includes(key)).length;
}

function add({ sums }: Walk, list: TelemetryNight['list'], place: string, kind: string, n: number, held: number): void {
  const sum = (sums[`${list} ${place} ${kind}`] ??= [0, 0]);
  sum[0] += n;
  sum[1] += held;
}
async function each<T>(all: readonly T[], signal: AbortSignal, work: (one: T) => Promise<void>): Promise<void> {
  const left = [...all];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let one = left.shift(); one !== undefined; one = left.shift()) { signal.throwIfAborted(); await work(one); } }));
}

/** The rows that a copy says. A search index has no count (-1), and what the class leaves out of its copy was counted there. */
async function rowsOf(copies: R2Bucket, { key, kind }: Newest): Promise<number> {
  const text = await (await copies.get(key))?.text();
  try {
    const list = JSON.parse(text ?? '') as CopyList;
    return [list.entries, ...list.tables.filter((t) => !OWN.includes(t.name)).map((t) => t.rows), ...Object.values(list.leftOut)].reduce((sum, n) => sum + Math.max(n, 0), 0);
  } catch (e) {
    failed('STORE_FAILED', e, { job: 'census', kind }); // the object is counted all the same, or one bad paper would hide every other
    return 0;
  }
}
async function copiesPage(env: Env, walk: Walk, signal: AbortSignal): Promise<void> {
  const page = await env.COPIES.list({ limit: NAMES, ...(walk.after && { startAfter: walk.after }) }), done: Newest[] = [];
  for (const { key, size } of page.objects) {
    const { shelf, kind } = shelfOf(key);
    add(walk, 'copies', shelf, kind, 1, size);
    // Every file counts toward storage. Only copies with a list count toward the object total. The last list in key order is the newest in its folder.
    if (shelf !== 'copies' || !key.endsWith('/list.json')) continue;
    const parts = key.split('/'), folder = parts.slice(0, -2).join('/');
    if (walk.newest && walk.newest.folder !== folder) done.push(walk.newest);
    walk.newest = { folder, kind, at: Date.parse(parts.at(-2)!), key };
  }
  walk.after = page.objects.at(-1)?.key ?? walk.after;
  if (!page.truncated) {
    if (walk.newest) done.push(walk.newest);
    [walk.newest, walk.at, walk.after] = [null, 'files', ''];
  }
  await each(done.filter(({ at }) => at > walk.began - LIVES), signal, async (one) => add(walk, 'objects', 'copies', one.kind, 1, await rowsOf(env.COPIES, one)));
}

/** Why each of these files is kept. The marks are in the same order as the files, so both are walked together. */
async function purposesOf(files: R2Bucket, keys: readonly string[], signal: AbortSignal): Promise<ReadonlyMap<string, Purpose>> {
  const prefix = 'holds/', held = new Map(keys.map((key) => [key, [] as Purpose[]])), last = keys.at(-1)!;
  for (let after = `${prefix}${keys[0]!}/`; ;) {
    signal.throwIfAborted();
    const { objects, truncated } = await files.list({ prefix, startAfter: after, limit: NAMES });
    let file = '';
    for (const { key } of objects) {
      const cut = key.lastIndexOf('/');
      file = key.slice(prefix.length, cut);
      held.get(file)?.push(heldFor(key.slice(cut + 1)));
    }
    if (!truncated || file > last) return new Map(Array.from(held, ([key, holders]) => [key, purposeOf(holders)]));
    // A letter to everybody has a mark for each member. The marks of the conferences come first, so once a letter is seen the others say nothing new.
    const seen = held.get(file) ?? [];
    after = seen.includes('posts') || seen.includes('letters') ? `${prefix}${file}/${END}` : objects.at(-1)!.key;
  }
}
async function typeAt(files: R2Bucket, { key, size }: R2Object): Promise<Kind> {
  if (!size) return 'other';
  for (let i = 0; i < 2; i++) try {
    const head = await files.get(key, { range: { offset: 0, length: Math.min(HEAD, size) } });
    return head ? typeOf(new Uint8Array(await head.arrayBuffer()), size <= HEAD) ?? 'other' : 'unread';
  } catch { /* once more, then the night says that nobody could read it */ }
  return 'unread';
}
async function filesPage(env: Env, walk: Walk, signal: AbortSignal): Promise<void> {
  const page = await env.FILES.list({ limit: walk.after > `files/${END}` ? NAMES : FILES, ...(walk.after && { startAfter: walk.after }) });
  const sent = page.objects.filter(({ key }) => key.startsWith('files/')), why = sent.length ? await purposesOf(env.FILES, sent.map(({ key }) => key), signal) : null;
  await each(sent, signal, async (one) => add(walk, 'files', why!.get(one.key)!, await typeAt(env.FILES, one), 1, one.size));
  for (const { key, size } of page.objects) if (!key.startsWith('files/')) add(walk, 'files', folderOf(key), 'none', 1, size);
  walk.after = page.objects.at(-1)?.key ?? walk.after;
  // From here the sums are enough, and the last name goes.
  if (!page.truncated) [walk.at, walk.after] = ['tell', ''];
}

/** The totals leave, and nothing else. The same night twice is one night. */
async function tell(env: Env, storage: DurableObjectStorage, { night, sums }: Walk): Promise<void> {
  const rows = Object.entries(sums).map(([name, [n, held]]) => { const [list, place, kind] = name.split(' ') as [TelemetryNight['list'], string, string]; return { list, place, kind, n, held }; });
  // These two have no copy, and there is one of each.
  const access = await from(() => accessAt(env).rows(BOARD));
  for (const [kind, held] of [['Access', access], ['Watch', rowsIn(storage)]] as const) rows.push({ list: 'objects', place: 'asked', kind, n: 1, held });
  await ask(async () => env.TELEMETRY!.night(night, rows, number()), patient(10), 'telemetry');
}

/**
 * One run of the walk, inside the job `look` of the watch. It answers with the time to come back, or null when nothing is left for this night.
 * Each page saves progress for the next run. Once a day passes from the start of the walk, the job discards that progress even if a page just finished.
 */
export async function census(env: Env, storage: DurableObjectStorage, signal: AbortSignal, until: number): Promise<number | null> {
  const now = Date.now(), night = nightOf(now), had = storage.kv.get<Place>('census') ?? {}, going = had.walk && had.walk.began > now - DAY ? had.walk : null;
  if (!env.TELEMETRY) {
    // Nobody listens any more. The place of a walk may name a member, so it does not stay.
    if (had.walk) storage.kv.put('census', (had.told === undefined ? {} : { told: had.told }) satisfies Place);
    return null;
  }
  if (!going && had.told === night) return null;
  const walk: Walk = going ?? { night, began: now, at: 'copies', after: '', newest: null, sums: {} };
  for (let i = 0; i < PAGES && (!i || Date.now() < until); i++) { // one page at least, or a slow look would hold it for ever
    if (walk.at === 'tell') {
      await tell(env, storage, walk);
      signal.throwIfAborted();
      storage.kv.put('census', { told: walk.night } satisfies Place);
      return null;
    }
    await (walk.at === 'copies' ? copiesPage : filesPage)(env, walk, signal);
    signal.throwIfAborted(); // the time of this run is over, and another one may have begun
    storage.kv.put('census', { ...had, walk } satisfies Place);
  }
  return Date.now() + SOON;
}
