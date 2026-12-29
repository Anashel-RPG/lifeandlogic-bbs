// follows: proof, release, undo
// The gate's own file. It runs on the computer that ships, and no Worker imports it.

export interface Address { url: string; headers?: Record<string, string> }

/** One question, asked with GET, several times: it changes nothing. `what` is printed and names it, so each one is different and holds no key. */
export interface Question extends Address {
  what: string;
  status: number;
  /** Reads the answer. When it throws, the answer is wrong. */
  says?: (text: string) => boolean;
}

export interface Live {
  /** Answers JSON with the `version` that runs: /health, or the watch Worker for a Worker with no public address. */
  health: Address;
  /** Reads storage. */
  real: Question & { says: (text: string) => boolean };
  /** Asked with no right at all. */
  refused: Omit<Question, 'headers'> & { status: 401 | 403 | 404; headers?: never };
  more?: Question[];
  /** For a change inside an object: the answer is JSON with the `version` of the object itself. `delay` is the config's max_delay, in seconds. */
  object?: Question & { delay?: number };
  /** An address of ours on another Worker, whole. The watch Worker's /health when a question goes through it. */
  other: string;
}

export interface Net { fetch: (url: string, init: RequestInit) => Promise<Response>; wait: (ms: number) => Promise<unknown>; now: () => number }
const NET: Net = { fetch: (url, init) => fetch(url, init), wait: (ms) => new Promise((go) => setTimeout(go, ms)), now: () => Date.now() };

/** The version that ran before the deploy, and the questions that it already answered wrong. */
export interface Before { was: string; wrong: string[] }

/** live: done. older: it is served, and `why` was wrong before it too. bad: go back. unsure: nothing goes back, a person looks. */
export type Verdict = { state: 'live' | 'older' | 'bad' | 'unsure'; why: string[] };

const IN_A_ROW = 6, EVERY = 1_500, WITHIN = 180_000, MARGIN = 30;

/** Status 0 is no answer at all. */
interface Seen { status: number; text: string }
async function ask(net: Net, { url, headers }: Address): Promise<Seen> {
  try {
    const r = await net.fetch(url, { ...(headers ? { headers } : {}), redirect: 'manual', signal: AbortSignal.timeout(15_000) });
    return { status: r.status, text: await r.text() };
  } catch { return { status: 0, text: '' }; }
}
/** No answer and an error of the server look the same when our network or the vendor is down. */
const lost = (s: Seen) => s.status === 0 || s.status >= 500;
const said = (what: string, s: Seen) => `${what}: ${s.status || 'no answer'}`;

function right(q: Question, s: Seen): boolean {
  try { return s.status === q.status && (q.says?.(s.text) ?? true); } catch { return false; }
}
function versionIn(s: Seen): string {
  try { const v: unknown = JSON.parse(s.text).version; return s.status === 200 && typeof v === 'string' ? v : ''; } catch { return ''; }
}
const questions = (live: Live): Question[] => [live.real, live.refused, ...(live.more ?? []), ...(live.object ? [live.object] : [])];

/** Asked before the deploy. A question is wrong when it was wrong three times in a row. Null: our network or the vendor was down at one of the three, so do not ship. */
export async function askBefore(live: Live, net: Net = NET): Promise<Before | null> {
  const all = questions(live), wrong = new Set(all.map((q) => q.what));
  if (wrong.size < all.length) throw new Error('two questions have the same name');
  let was = '';
  for (let i = 0; i < 3; i++) {
    if (i) await net.wait(EVERY);
    const [other, health] = await Promise.all([ask(net, { url: live.other }), ask(net, live.health), ...all.map(async (q) => { if (wrong.has(q.what) && right(q, await ask(net, q))) wrong.delete(q.what); })]);
    if (lost(other)) return null;
    was = versionIn(health) || was;
  }
  return { was, wrong: [...wrong] };
}

/** older: right, apart from what was wrong before. silent: no answer from this service alone. down: none from our other address either. */
type Look = { state: 'right' | 'older' | 'wrong' | 'old' | 'other' | 'silent' | 'down'; why: string[] };

/** Looks again until the same answer has come `need` times in a row: old and new answer in turn after a deploy, so one answer proves nothing. The end comes `need` looks after `until`, so a computer that slept looks again first. */
async function settle(net: Net, look: () => Promise<Look>, { need, every, until, patient }: { need: number; every: number; until: number; patient: boolean }): Promise<Verdict> {
  let last = '', times = 0, passed = 0, after = 0, doubt: Look = { state: 'old', why: [] }, fault: string[] = [];
  for (;;) {
    const seen = await look(), late = net.now() >= until && ++after >= need, passes = seen.state === 'right' || seen.state === 'older';
    times = seen.state === last ? times + 1 : 1;
    passed = passes ? passed + 1 : 0;
    last = seen.state;
    if (seen.state === 'older') fault = seen.why;
    if (!passes && doubt.state !== 'other') doubt = seen;
    if (times >= need) {
      if (seen.state === 'right') return { state: 'live', why: [] };
      if (seen.state === 'wrong' || (seen.state === 'silent' && !patient)) return { state: 'bad', why: seen.why };
    }
    // An older fault has all the time to heal: a new question stays wrong while old code still answers it.
    if (late && passed >= need) return { state: 'older', why: fault };
    if (late && !passes) return { state: doubt.state === 'other' || doubt.state === 'down' ? 'unsure' : 'bad', why: doubt.why };
    await net.wait(every);
  }
}

/** Asked right after the deploy, with the version id that the deploy printed. */
export async function liveCheck(live: Live, version: string, before: Before, net: Net = NET): Promise<Verdict> {
  if (!version) throw new Error('the deploy gave no version id, so there is nothing to look for');
  const start = net.now(), { object } = live, old = new Set(before.wrong), first = questions(live).filter((q) => q !== object);
  const silence = async (why: string[]): Promise<Look> => ({ state: lost(await ask(net, { url: live.other })) ? 'down' : 'silent', why });
  const notYet = (now: string, why: string): Look => ({ state: !now || now === before.was ? 'old' : 'other', why: [why] });
  const judge = async (all: [Question, Seen][]): Promise<Look> => {
    const bad = all.filter(([q, s]) => !right(q, s)), ours = bad.filter(([q]) => !old.has(q.what)), why = (ours.length ? ours : bad).map(([q, s]) => said(q.what, s));
    if (!ours.length) return { state: bad.length ? 'older' : 'right', why };
    return ours.every(([, s]) => lost(s)) ? silence(why) : { state: 'wrong', why };
  };
  const serve = (until: number) => settle(net, async () => {
    const [h, ...seen] = await Promise.all([live.health, ...first].map((q) => ask(net, q)));
    if (lost(h!)) return silence([said('the version', h!)]);
    const now = versionIn(h!);
    return now === version ? judge(first.map((q, i) => [q, seen[i]!])) : notYet(now, `the version that answers: ${now || 'none'}`);
  }, { need: IN_A_ROW, every: EVERY, until, patient: false });

  const served = await serve(start + WITHIN);
  if (!object || served.state === 'bad' || served.state === 'unsure') return served;

  // An awake object keeps the old code for a while, and the old code may lack the method that is asked: that is late, and no fault yet.
  let named = '';
  const inside = await settle(net, async () => {
    const seen = await ask(net, object), now = versionIn(seen);
    named = now || named;
    if (lost(seen)) return silence([said(object.what, seen)]);
    return now === version ? judge([[object, seen]]) : notYet(now, `${object.what}: still on ${now || 'code that names no version'}`);
  }, { need: 3, every: 15_000, until: start + ((object.delay ?? 300) + MARGIN) * 1000, patient: true });
  // An older fault excuses an object that never named its version. It does not excuse one that stays on old code.
  if (inside.state === 'unsure' || (inside.state === 'bad' && (!old.has(object.what) || (named && named !== version)))) return inside;

  // What was wrong may have waited for the object, so it is asked again.
  const again = served.state === 'older' ? await serve(net.now() + 30_000) : served;
  if (again.state === 'bad' || again.state === 'unsure') return again;
  const why = [...again.why, ...inside.why];
  return { state: why.length ? 'older' : 'live', why };
}
