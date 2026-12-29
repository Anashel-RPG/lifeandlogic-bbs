// follows: simple, proof
// An invented board for the sign-in screens: who is here, the letters, the link, the sessions. A script changes `answers.now`, then loads the page again.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ME, NOW, PEOPLE, hello, tree } from '../../tools/stage/world.mjs';

const HOUR = 3_600_000, DAY = 24 * HOUR, PAGE = join(import.meta.dirname, '../../workers/bbs/public/index.html');
const refused = (status, error, more = {}) => ({ status, body: { error, ...more } });
export const LINK = 'invented-secret-of-the-letter';
/** As the true ones: the person before the first dot. */
const linkOf = (id) => `${id}.${'0'.repeat(64)}.v1.${'x'.repeat(43)}`;
export const OWN = linkOf(ME), OTHER = linkOf(PEOPLE.mara.id);
const row = (id, device, days, here = false) => ({ id, device, signedIn: NOW - days * DAY, seen: NOW - (here ? 0 : days * HOUR), ends: NOW + (90 - days) * DAY, here });
/** `who`: visitor, new, member, suspended. `other`: Mara is here. `called`: another name for Anna. `ask`, `use`, `name`, `enter`: the word of a refusal, or a function. */
export const start = () => ({
  who: 'visitor', signUps: true, until: NOW + 14 * DAY, wait: 45_000, clock: 0, ask: null, use: null, name: null, enter: null, letters: [], used: 0, joined: null, outs: 0,
  rows: [row('s-here', 'A computer', 0, true), row('s-phone', 'A phone', 6), row('s-old', 'A tablet', 41)],
});
const at = { now: start() };
const meOf = ({ who, until, other, called, lang = 'en' }) => (who === 'visitor' ? null : {
  ...hello().me, lang, operator: false, standing: who === 'suspended' ? 'suspended' : who, name: who === 'new' ? '' : called ?? 'Anna Wells',
  ...(other ? PEOPLE.mara : {}),
  ...(who === 'suspended' ? { suspended: { why: 'Three posts sold a service in Harbour Watch after two warnings.', until } } : {}),
});

function answers(method, path, input) {
  const s = at.now, door = `${method} ${path}`;
  if (door === 'GET /sign-in') return { status: 200, type: 'text/html; charset=utf-8', body: readFileSync(PAGE) };
  if (door === 'GET /api/hello') return { ...hello(), board: { ...hello().board, signUps: s.signUps }, now: NOW + s.clock, me: meOf(s) };
  if (door === 'POST /sign-in/ask') {
    if (s.ask) return s.ask(input);
    s.letters.push(input);
    return { sent: true, again: NOW + s.clock + s.wait, now: NOW + s.clock };
  }
  if (door === 'POST /sign-in') {
    s.used += 1;
    if (s.use) return s.use(input);
    if (![LINK, OWN, OTHER].includes(input.link)) return refused(401, 'SIGN_IN');
    s.other = input.link === OTHER;
    s.who = s.who === 'visitor' ? s.becomes ?? 'member' : s.who;
    return { next: s.letters.at(-1)?.next ?? '', fresh: s.who === 'new' };
  }
  if (door === 'POST /api/join') {
    if (s.enter) return s.enter(input);
    const why = s.name?.(input.name) ?? (/^operator$/i.test(input.name) ? 'kept' : null);
    if (why) return refused(409, 'CHANGED', { why });
    Object.assign(s, { who: 'member', joined: input });
    return { id: hello().me.id, name: input.name };
  }
  if (door === 'PUT /api/desk/settings') { s.settings = input; return s.who === 'visitor' ? refused(401, 'SIGN_IN') : input; }
  // As the real door: a session that is over answers « sign in ».
  if (door === 'POST /api/sign-out') { const had = s.who !== 'visitor'; Object.assign(s, { who: 'visitor', outs: s.outs + 1 }); return had ? { ok: true } : refused(401, 'SIGN_IN'); }
  if (door === 'GET /api/conferences/c-harbour/posts/41') {
    return { n: 41, from: { id: 'p_marachen000000000000000000000000', name: 'Mara Chen' }, subject: 'Red buoy', at: NOW - HOUR, size: 1_024, files: 0, state: 'live',
      thread: 41, parent: null, depth: 0, body: 'It moved.', attached: [] };
  }
  const status = () => ({ rows: s.rows, mail: { unread: 2, waiting: 1 }, storage: { used: 3_250_000, most: 524_288_000 } });
  if (door === 'GET /api/sessions') return s.who === 'visitor' ? refused(401, 'SIGN_IN') : status();
  if (door === 'POST /api/sessions/end') { s.rows = s.rows.filter((r) => r.here || (input.id !== 'others' && r.id !== input.id)); return status(); }
  if (door === 'GET /api/desk/board') return tree();
  return undefined;
}
export default Object.assign(answers, { at, start, refused, LINK, OWN, OTHER, NOW, ME });
