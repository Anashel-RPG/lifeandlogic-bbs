// follows: proof
// Invented answers for the reports and the operator's windows. They change as the real board would, so an act shows its result.
import { hello, NOW, PEOPLE } from '../../tools/stage/world.mjs';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR, { anna, mara, jon, gone } = PEOPLE;
const at = (ago) => NOW - ago, print = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const one = (id, number, reason, target, about, ago, more = {}) => ({ id, number, target, reason, note: '',
  by: jon, about, at: at(ago), count: 1, state: 'open', item: { title: '', text: '', around: [], files: [] }, ...more });
let cases = [
  one('k-1', 'R-1042', 'harass', { kind: 'post', conference: 'c-harbour', n: 40 }, mara, 12 * MIN, {
    note: 'This is the third message like this one today.', count: 3, folded: true,
    item: { title: 'Re: The red buoy', text: 'You never check anything before you write.\nStay out of this harbour, or somebody will make you.',
      around: [{ who: 'Jon Bell', text: 'The red buoy is missing since Monday. I called the coast guard.' },
        { who: 'Anna Wells', text: 'Please stay polite, everybody.', after: true }], files: [{ name: 'harbour-map.png', path: '/files/c/c-harbour/40/f-1' }] },
  }),
  one('k-2', 'R-1041', 'spam', { kind: 'letter', id: 'l-9' }, mara, 3 * HOUR, { item: null }),
  one('k-3', 'R-1040', 'child', { kind: 'file', file: 'f-9', in: { conference: 'c-files', n: 12 } }, { id: 'p_unknown0000000000000000000000000', name: 'Sam Reed' }, DAY, {
    state: 'sealed', item: null, note: 'I did not open it. The title was enough.', sealed: { held: true, noticed: null, ends: null, given: null, files: [{ type: 'jpeg', size: 482_113, print }] },
  }),
  one('k-4', 'R-1039', 'other', { kind: 'line', room: 'r-public', n: 88 }, gone, 2 * DAY, {
    item: { title: '', text: 'Anybody selling a boat?', around: [{ who: 'Jon Bell', text: 'Good evening.' }], files: [] } }),
  one('k-5', 'R-1031', 'copyright', { kind: 'profile', person: mara.id }, mara, 9 * DAY, { state: 'closed', item: { title: 'Mara Chen', text: 'Night watch at the north pier.', around: [], files: [] },
    decided: { verdict: 'nothing', why: 'The text is her own.', at: at(8 * DAY), who: 'Anna Wells' } }),
  one('k-6', 'R-0312', 'spam', { kind: 'post', conference: 'c-harbour', n: 3 }, mara, 201 * DAY, { state: 'closed', item: null, aged: true, removed: true,
    decided: { verdict: 'remove', why: 'The same advertisement in five conferences.', at: at(200 * DAY), who: 'Anna Wells' } }),
  one('k-7', 'R-1020', 'illegal', { kind: 'post', conference: 'c-harbour', n: 21 }, mara, 12 * DAY, { item: { title: 'Fireworks', text: 'I sell what the shops do not.', around: [], files: [] } }),
  // Not in the list: a report for the law that was a mistake.
  one('k-8', 'R-1019', 'child', { kind: 'post', conference: 'c-harbour', n: 22 }, mara, 13 * DAY, { state: 'sealed', item: null, sealed: { held: true, noticed: null, ends: null, given: null, files: [] } }),
];
const OLD = { id: 's-0', number: 'R-0954', at: at(40 * DAY), reason: 'spam', state: 'closed', answer: 'We read this item and left it as it is.', answered: at(39 * DAY) };
/** What the board says of the things that somebody reports. */
const post = { n: 40, from: mara, subject: 'Re: The red buoy', at: at(HOUR), size: 90, files: 0, state: 'live', thread: 38, parent: 38, depth: 1, body: 'Stay out.', attached: [] },
  line = { n: 88, id: 'line-88', who: jon, text: 'Anybody selling a boat?', at: at(HOUR), kind: 'said' };
let sign = null;
const letter = { title: 'Cheap ropes', text: 'Buy ten ropes and pay for nine. https://ropes.example.com', around: [], files: [] };
let slips = [
  { id: 's-2', number: 'R-1038', at: at(DAY), reason: 'spam', state: 'open', answer: null, answered: null },
  { id: 's-1', number: 'R-1012', at: at(12 * DAY), reason: 'harass', state: 'closed', answer: 'The message is removed and its author has read the reason.', answered: at(11 * DAY) },
];
let members = [[mara, 'member', 3], [jon, 'member', 0], [{ id: 'p_leeward0000000000000000000000000', name: 'Lee Ward' }, 'suspended', 5], [anna, 'member', 0],
  [{ id: 'p_norapike0000000000000000000000000', name: 'Nora Pike' }, 'member', 0], [{ id: 'p_omarquinn000000000000000000000000', name: 'Omar Quinn' }, 'member', 1]]
  .map(([who, standing, reports], i) => ({ ...who, joined: at((i + 3) * 30 * DAY), seen: at((i + 1) * 47 * MIN), standing, reports }))
  .sort((a, b) => (a.name < b.name ? -1 : 1));
let settings = { signUps: true, holdNew: false };
let log = [
  { at: at(HOUR), who: 'Anna Wells', act: 'read a reported letter', on: 'R-1041', why: 'Opened from the console.' },
  { at: at(8 * DAY), who: 'Anna Wells', act: 'closed with no action', on: 'R-1031', why: 'The text is her own.' },
  { at: at(9 * DAY), who: 'Anna Wells', act: 'changed the settings', on: 'Sign-ups open', why: 'The robots are gone, and forty people wrote to ask for an account.' },
];
let taken = 0;
const wrote = (act, on, why) => { log = [{ at: NOW, who: 'Anna Wells', act, on, why }, ...log]; };
const refused = (status, error, why) => ({ status, body: { error, ...(why ? { why } : {}) } });
const NONE = refused(404, 'NOT_FOUND'), page = (rows, next = null) => ({ rows, next }),
  /** A page of a list, from the row that `next` counts from the end, so that a new row in front moves nothing. */
  part = (rows, most, next) => { const from = next ? rows.length - Number(next) : 0, end = from + most; return page(rows.slice(from, end), end < rows.length ? String(rows.length - end) : null); },
  look = process.argv[process.argv.indexOf('--look') + 1];
/** The words of an item leave with GET /api/ops/cases/:id only. */
const bare = (c) => ({ ...c, item: null });
/** What a test looks at: every write, in order. */
export const writes = [];

/** The telemetry, all invented. `state`: full · new (no night yet, and nobody counted before) · none (nobody ever counted) · fault. `asks`: each question of the window. */
export const played = { state: 'full', counted: true }, asks = [];
const wave = (i, most) => Math.max(0, Math.round(most * (0.5 + 0.35 * Math.sin(i / 7) + 0.15 * Math.sin(i * 2.3))));
const CLASSES = ['Access', 'Board', 'Conference', 'Desk', 'Directory', 'Index', 'Person', 'PrintIndex', 'Room', 'Tries', 'Watch'];
function telemetry({ page: kind, range = 'hour' }) {
  const fresh = played.state !== 'full', [many, step] = { hour: [60, MIN], day: [96, 15 * MIN], days: [90, DAY] }[range], last = Math.floor(NOW / step) * step;
  // A day begins at five in London, which is midnight in Montreal in December.
  const start = range === 'days' ? Math.floor((NOW - 5 * HOUR) / DAY) * DAY + 5 * HOUR : last, columns = Array.from({ length: many }, (_, i) => start - (many - 1 - i) * step);
  const empty = played.state === 'none' ? many : played.state === 'new' ? Math.round(many * 0.7) : range === 'days' ? 38 : 0;
  const frame = { range, columns, since: empty === many ? null : empty ? columns[empty] : at(52 * DAY), at: NOW };
  const n = columns.map((_, i) => (i < empty ? null : i === empty + 4 ? 0 : wave(i, { hour: 48, day: 610, days: 41_800 }[range]))), bad = n.map((all, i) => (all === null ? null : all && i % 17 === 5 ? 1 + (i % 3) : 0));
  const sum = (all) => all.reduce((a, b) => a + (b ?? 0), 0), total = sum(n), share = (part) => Math.round(total * part);
  if (kind === 'requests') return { page: 'requests', frame, n, bad, total: { door: 'all', n: total, bad: sum(bad), half: total ? 23.4 : null, slow: total ? 187.2 : null },
    doors: total ? [['page', 0.31, 0, 4.1, 11.8], ['GET /api/hello', 0.22, 0, 19.2, 61], ['POST /api/desk/marks', 0.14, sum(bad), 31.6, 240.4], ['GET /api/conferences/:id/posts/:n', 0.11, 0, 42, 388],
      ['none', 0.09, 0, 0.6, 1.2], ['GET /api/line', 0.06, 0, null, null], ['GET /api/conferences/:id/announcements', 0.04, 0, 28, 1240], ['GET /api/search', 0.02, 0, 612, 14_200], ['other', 0.01, 0, 5, 9]]
      .map(([door, part, wrong, half, slow]) => ({ door, n: share(part), bad: wrong, half, slow })) : [],
    releases: fresh ? [] : [[0.52, 'v1.18.0'], [0.55, 'v1.18.1'], [0.93, 'v1.19.0-rc.2']].map(([where, tag]) => ({ at: Math.round(columns[0] + where * (NOW - columns[0])), tag })) };
  if (kind === 'objects') return { page: 'objects', frame, night: fresh ? null : '2026-12-16', classes: CLASSES.map((name, i) => {
    const none = fresh || ['PrintIndex', 'Tries'].includes(name), calls = wave(i * 5, 9_400);
    return { name, many: none ? null : [1, 1, 64, 1_214, 1, 8, 1_214, 0, 23, 0, 1][i], held: none ? null : [1_240, 318, 88_412, 40_122, 1_214, 402_118, 1_204_331, 0, 9_120, 0, 77][i], calls, read: calls * 41, wrote: calls * 2 };
  }) };
  if (fresh) return { page: 'files', night: null, buckets: [], purposes: [], types: [], copies: [], nights: [] };
  const nights = Array.from({ length: 34 }, (_, i) => ({ day: new Date(Date.UTC(2026, 11, 16) - (33 - i) * DAY).toISOString().slice(0, 10), files: 900 + i * 11, copies: 2_200 + i * 40, filesBytes: 6.1e8 + i * 1.4e7, copiesBytes: 9e8 + i * 3.1e7 }))
    .filter((_, i) => i !== 20), end = nights.at(-1), pile = (all, rows, bytes) => rows.map(([name, part]) => ({ name, n: Math.round(all * part), bytes: Math.round(bytes * part) }));
  return { page: 'files', night: '2026-12-16', nights, buckets: [{ name: 'files', n: end.files, bytes: end.filesBytes }, { name: 'copies', n: end.copies, bytes: end.copiesBytes }],
    purposes: pile(end.files, [['posts', 0.52], ['letters', 0.21], ['loose', 0.12], ['marks', 0.02], ['accounts', 0.13], ['receipts', 0]], end.filesBytes),
    types: pile(end.files, [['jpeg', 0.41], ['mp4', 0.3], ['png', 0.14], ['zip', 0.1], ['pdf', 0.04], ['unread', 0.01]], end.filesBytes),
    copies: pile(end.copies, [['Person', 0.55], ['Index', 0.2], ['Conference', 0.15], ['Desk', 0.08], ['Room', 0.02]], end.copiesBytes) };
}

export default function answer(method, path, input) {
  const pathname = path, door = `${method} ${pathname}`;
  const [, kind, id, more] = /^\/api\/ops\/(cases|members)\/([^/]+)(\/copy)?$/.exec(pathname) ?? [];
  const asked = input ?? {};
  if (method !== 'GET' && /^\/api\/(ops|reports)/.test(pathname)) writes.push({ door, input });
  if (door === 'GET /api/hello' && sign) { const got = hello({ look }); return { ...got, board: { ...got.board, notice: sign.text ? sign : null } }; }
  if (door === 'GET /api/conferences/c-harbour/posts/40') return post;
  if (door === 'GET /api/rooms/r-public' && asked.before === '89') return { id: 'r-public', name: 'Public Chat', about: '', hidden: false, here: [], lines: [line], last: 90, more: true, mine: false };
  const [, person] = /^\/api\/people\/(p_[^/]+)$/.exec(pathname) ?? [], known = person && members.find((m) => m.id === person);
  // As on the board, an account that ends has no profile.
  if (known && known.standing !== 'leaving') return { id: known.id, name: known.name, location: '', about: '', picture: null, since: known.joined, online: false, chat: true, blocked: false };
  if (person) return NONE;
  if (door === 'GET /api/reports') return asked.next ? page([OLD]) : page(slips, 'older');
  if (door === 'POST /api/reports') {
    const had = slips.find((s) => s.id === input.id),
      slip = had ?? { id: input.id, number: `R-${1043 + slips.length - 2}`, at: NOW, reason: input.reason, state: 'open', answer: null, answered: null };
    if (!had) slips = [slip, ...slips];
    return slip;
  }
  if (door === 'GET /api/ops') return { settings, open: cases.filter((c) => c.state !== 'closed' && c.id !== 'k-8').length, pending: 3, members: 1_214,
    online: 12, counted: played.counted, letters: { today: 41, most: 900 }, alerts: [{ at: at(5 * HOUR), what: 'The night copy is late.' }] };
  if (door === 'GET /api/ops/telemetry') { asks.push({ ...asked }); return played.state === 'fault' ? { status: 503, body: { error: 'TRY_AGAIN' } } : telemetry(asked); }
  if (door === 'GET /api/ops/pending') return page([{ conference: 'c-pilots', name: 'Pilots', pending: 0, unled: true },
    { conference: 'c-harbour', name: 'Harbour Watch', pending: 2 }, { conference: 'c-buoys', name: 'Buoys and lights', pending: 1 }]);
  if (door === 'GET /api/ops/cases') return part(cases.filter((c) => c.id !== 'k-8' && (asked.state === 'closed') === (c.state === 'closed')).map(bare), 4, asked.next);
  if (door === 'GET /api/ops/log') return part(log, 5, asked.next);
  if (door === 'GET /api/ops/members') return part(members.filter((m) => m.name.toLowerCase().includes(String(asked.q ?? '').toLowerCase())), 4, asked.next);
  if (door === 'PUT /api/ops/settings') {
    settings = { signUps: input.signUps, holdNew: input.holdNew }; wrote('changed the settings', settings.signUps ? 'Sign-ups open' : 'Sign-ups closed', input.why);
    return settings;
  }
  if (door === 'POST /api/ops/barred') {
    if (input.email !== 'rower@example.com') return NONE;
    wrote('restored', 'R-0977', input.why); return { ok: true };
  }
  if (door === 'POST /api/ops/notices') { sign = { id: `n-${writes.length}`, text: input.text }; wrote('sent a notice', '', input.text || 'The notice was taken down.'); return { ok: true }; }
  if (kind === 'members' && method === 'POST') {
    if (id === anna.id) return refused(409, 'CHANGED', 'self');
    if (input.act === 'erase' && input.sure !== true) return refused(409, 'CHANGED', 'sure');
    members = members.map((m) => (m.id === id ? { ...m, standing: { suspend: 'suspended', restore: 'member', ban: 'barred', erase: 'leaving' }[input.act] } : m));
    const row = members.find((m) => m.id === id);
    if (row) wrote({ suspend: 'suspended', restore: 'restored', ban: 'barred', erase: 'erased' }[input.act], row.name, input.why);
    return row ?? NONE;
  }
  const c = kind === 'cases' ? cases.find((x) => x.id === id) : undefined;
  if (kind === 'cases' && !c) return NONE;
  if (c && more) {
    if (!c.sealed?.noticed) return refused(409, 'CHANGED', 'police-first');
    // The first copy, then the same one again, then the hour is over.
    taken += 1;
    if (taken > 2) return refused(409, 'CHANGED', 'given');
    cases = cases.map((x) => (x.id === id ? { ...x, sealed: { ...x.sealed, given: { at: NOW, print, again: NOW + HOUR } } } : x));
    return { copy: taken };
  }
  if (c && method === 'GET') return c.target.kind === 'letter' && c.state !== 'sealed' ? { ...c, item: letter } : c;
  if (c && method === 'POST') {
    if (id === 'k-8' && input.verdict === 'free') {
      cases = cases.map((x) => (x.id === id ? { ...c, state: 'open', sealed: undefined, item: { title: 'Tide table', text: 'High water at six.', around: [], files: [] } } : x));
      return bare(cases.find((x) => x.id === id));
    }
    if (c.state === 'sealed' && (input.verdict !== 'seal' || !input.noticed)) return refused(409, 'CHANGED', 'sealed');
    // Somebody else reports this one while the operator seals it.
    if (id === 'k-7' && c.count === 1) { cases = cases.map((x) => (x.id === id ? { ...c, count: 2 } : x)); return refused(409, 'CHANGED', 'newer'); }
    // This one is sealed with another case while the operator reads it.
    if (id === 'k-4' && !c.withheld) { cases = cases.map((x) => (x.id === id ? { ...bare(c), withheld: true } : x)); return refused(409, 'CHANGED', 'sealed'); }
    if (c.withheld && !['nothing', 'suspend', 'ban'].includes(input.verdict)) return refused(409, 'CHANGED', 'sealed');
    // The text of an item that was removed long ago is erased, and a barred member is not suspended.
    if (id === 'k-6' && input.verdict === 'restore') return refused(409, 'CHANGED', 'old');
    if (id === 'k-5' && input.verdict === 'suspend') return refused(409, 'CHANGED', 'barred');
    const seal = input.verdict === 'seal', { folded, removed, ...rest } = c, shows = ['nothing', 'restore'].includes(input.verdict);
    const next = { ...rest, state: seal ? 'sealed' : 'closed', item: seal ? null : c.item, decided: { verdict: input.verdict, why: input.why, at: NOW, who: 'Anna Wells' },
      ...(input.verdict === 'fold' || (folded && !shows && input.verdict !== 'remove') ? { folded: true } : {}),
      ...(input.verdict === 'remove' || (removed && !shows && input.verdict !== 'fold') ? { removed: true } : {}),
      ...(seal ? { sealed: { noticed: input.noticed ?? null, ends: input.noticed ? input.noticed + 21 * DAY : null, given: null, files: c.sealed?.files ?? [] } } : {}) };
    cases = cases.map((x) => (x.id === id ? next : x));
    wrote(input.noticed ? 'police notified' : seal ? 'sealed' : 'closed with no action', c.number, input.why);
    return bare(next);
  }
  return undefined;
}
