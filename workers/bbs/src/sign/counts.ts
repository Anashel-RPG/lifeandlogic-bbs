// follows: door, ceiling, setting
// What is counted around the sign-in. A count makes people wait and calls the operator. It never says whether an address is known.
import { network, type Count } from '#hub-core/door/count';
import { ask } from '#hub-core/door/private';
import { failed } from '#hub-core/log';
import { nameOf } from '#hub-core/object/name';
import { Closed } from '#hub-core/vault/ring';
import { patient } from '../ask';
import { ringOf } from '../gates';
import { callOperator } from './call';

type Env = Cloudflare.Env;
const HOUR = 3600, DAY = 24 * HOUR;
/** After the first letter, the second, the third and the next ones, in seconds: one network asking for one address. The steps are forgotten in an hour. */
export const WAITS = [60, 120, 300, 900] as const;
/** Everybody asking for one address, in an hour. It protects a mail box from many networks. */
export const MAILBOX = 30;
/** New accounts from one network, in a day. */
export const NEWCOMERS = 30;
/** Links that leave for one address in a day, whoever asks. A link lasts a day, so those that are there already open the account. */
export const LINKS_EACH = 20;
/** Links that each operator receives in a day outside the letters of the board, so that nobody can shut the operator out by using them up. */
export const OPERATOR_LINKS = 10;
/** The addresses share this many counters. An address that asked before and one that never did then find the same object, in the same time. */
const SHARED = 64;
const sharedOf = (print: string): string => String([...print].reduce((n, sign) => (n * 31 + sign.charCodeAt(0)) % SHARED, 0));

const at = (env: Env, name: string) => {
  const one = env.TRIES.getByName(name);
  return {
    count: (key: string, most: number, seconds: number, loud = false): Promise<Count> => ask<Count>(async () => one.count(key, { most, seconds }, loud), patient(5), 'tries'),
    giveBack: (key: string, id: number): Promise<unknown> => ask(async () => { await one.giveBack(key, id); return true; }, patient(5), 'tries'),
  };
};

/** Counts one request, whoever has the address. `again`: when the next one may leave a letter. */
export async function mayAsk(request: Request, env: Env, address: string): Promise<{ readonly may: boolean; readonly again: number }> {
  const ring = ringOf(env), place = await network(request, ring), print = await ring.print('ask-link', address), box = at(env, nameOf('addresses', sharedOf(print)));
  const wait = `wait/${print}/${place}`, first = await box.count(wait, 1, WAITS[0]);
  if (!first.ok) return { may: false, again: first.opens };
  const all = await box.count(`ask-link/${print}`, MAILBOX, HOUR, true);
  if (!all.ok) return { may: false, again: Math.max(all.opens, first.id) };
  let step = 0;
  while (step < WAITS.length - 1 && !(await box.count(`asked/${print}/${place}`, step + 1, HOUR)).ok) step++;
  if (!step) return { may: true, again: first.id };
  // The longer wait is there before the short one leaves, so nothing passes between them.
  const longer = await box.count(wait, 2, WAITS[step]!);
  if (!longer.ok) return { may: false, again: longer.opens };
  await box.giveBack(wait, first.id);
  return { may: true, again: longer.id };
}

/** The router slows a place down at its limit, and only what it lets through comes here. The request that takes the last place calls the operator, once in the time of the limit. */
export async function watchPlace(request: Request, env: Env): Promise<void> {
  const limit = env.LIMITS.doors['ask-link']?.stranger, place = await network(request, ringOf(env)), here = at(env, nameOf('network', place));
  if (!limit || (await here.count('ask-link/near', Math.max(1, limit.most - 1), limit.seconds)).ok) return;
  await callOperator(env, 'PLACE_SLOWED', 'sign-in', limit.most);
}

export const placeOf = (request: Request, env: Env): Promise<string> => network(request, ringOf(env));
/** One more new account from this network today, counted when the name is chosen. At the request of a link, it would say which addresses are known. */
export async function mayStart(env: Env, place: string): Promise<Place> {
  const here = at(env, nameOf('network', place)), one = await here.count('new-account', NEWCOMERS, DAY, true);
  return one.ok ? { ok: true, back: async () => { await here.giveBack('new-account', one.id); } } : { ok: false };
}

// ── The letters of the day ──

export const lettersOf = (at = Date.now()): string => `letters-${new Date(at).toISOString().slice(0, 10)}`;
/** One counter of the library counts to a thousand. A larger number is spread over several, one more for each thousand, and they fill in order. */
const EACH = 1000, MOST = 100_000;
/** The letters of a day, from the settings. Anything else than a whole number from 1 to 100,000 closes the door and is named in our log: a board that cannot send says so. */
export function lettersMost(env: Env): number {
  const most: unknown = env.LIMITS?.letters;
  if (typeof most === 'number' && Number.isInteger(most) && most >= 1 && most <= MOST) return most;
  failed('SETTING_MISSING', null, { kind: 'LIMITS.letters', why: 'a_whole_number_from_1_to_100000' });
  throw new Closed('LIMITS.letters is a whole number from 1 to 100,000');
}
/** Newcomers stop before the end of the day's letters, so that members keep some. */
export const forNewcomers = (most: number): number => Math.max(1, Math.floor(most * 3 / 4));

export type Place = { readonly ok: true; back(): Promise<void> } | { readonly ok: false };
type Day = ReturnType<typeof at>;
/** The first counter keeps the plain name. */
const partOf = (key: string, part: number): string => (part ? `${key}/${part}` : key);
/** Takes one place in the first counter that has one, found by halves. A place that was held on the way is given back. */
async function take(day: Day, key: string, most: number): Promise<{ readonly part: number; readonly id: number } | null> {
  let low = 0, high = Math.ceil(most / EACH) - 1, held: { part: number; id: number } | null = null;
  while (low <= high) {
    const part = Math.floor((low + high) / 2), one = await day.count(partOf(key, part), Math.min(EACH, most - part * EACH), 2 * DAY);
    if (!one.ok) { low = part + 1; continue; }
    if (held) await day.giveBack(partOf(key, held.part), held.id);
    held = { part, id: one.id };
    high = part - 1;
  }
  return held;
}
/** Takes one letter of today. `back` gives it back when it did not leave. `operator`: a link for this operator, who has a count of their own first. */
export async function takeLetter(env: Env, newcomer: boolean, operator: string | null = null): Promise<Place> {
  const most = lettersMost(env), day = at(env, lettersOf()), own = operator && `operator/${operator}`, first = own ? await day.count(own, OPERATOR_LINKS, 2 * DAY) : null;
  if (own && first?.ok) return { ok: true, back: async () => { await day.giveBack(own, first.id); } };
  const mine = newcomer ? await take(day, 'new', forNewcomers(most)) : null;
  if (newcomer && !mine) return await usedUp(env, day), { ok: false };
  const back = async (): Promise<void> => { if (mine) await day.giveBack(partOf('new', mine.part), mine.id); }, all = await take(day, 'all', most);
  if (!all) return await back(), await usedUp(env, day), { ok: false };
  return { ok: true, back: async () => { await day.giveBack(partOf('all', all.part), all.id); await back(); } };
}
async function usedUp(env: Env, day: Day): Promise<void> {
  if ((await day.count('called', 1, 2 * DAY)).ok) await callOperator(env, 'LETTERS_USED_UP', 'letters', env.LIMITS.letters);
}

/** How many letters of the board's number left today, for the operator's desk. A count that passes is given back at once, so asking changes nothing. */
export async function lettersToday(env: Env): Promise<number> {
  const most = lettersMost(env), day = at(env, lettersOf()), free = await take(day, 'all', most);
  if (!free) return most;
  const key = partOf('all', free.part), before = free.part * EACH;
  await day.giveBack(key, free.id);
  let low = 0, high = Math.min(EACH, most - before) - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2), one = await day.count(key, middle, 2 * DAY);
    if (one.ok) { await day.giveBack(key, one.id); high = middle - 1; } else low = middle;
  }
  return before + low;
}
