// follows: proof, door
// 47 · Every door, called with no session, with a wrong one and with the one of somebody else. Each call has the ids of real things and the body that the page sends.
// Then, in the practice place, with each secret missing in turn: every door of the board, called by the one who has the right, and every way of the seal. None opens.
// Red when: a door of src/ops/doors.ts goes from STAFF to MEMBER, « invite » of src/chat/room.ts no longer asks whether the caller is in the room,
// /api/leave takes a call of another site, or another name than the caller's, src/index.ts no longer looks at SESSION_SECRET_1 or at OPERATORS before the table of doors,
// or the seal opens one of its ways while NAMES_SECRET_1, or RESEND_KEY, its binding to the vault, is missing.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asides, caller, clean, knock, rowsFor, stateOf, things } from './knock.mjs';
import { ROOT, Thin, conference, post, until, wait, word } from './kit.mjs';
export const line = 47, place = 'both', needs = ['a', 'b', 'c'], letters = {}, makes = { a: 1 }, after = [1, 2, 3], minutes = { live: 0.9, practice: 1.2 };
/** The pages that are the same for everybody: the texts, the open conferences, the page of the sign-in, the version, and the receipt of an account that ended, which its number opens. */
const PAGES = ['/c/:id', '/c/:id/:n', '/conferences', '/about', '/help', '/history', '/terms', '/conditions', '/privacy', '/confidentialite', '/robots.txt', '/sitemap.xml',
  '/llms.txt', '/health', '/sign-in', '/api/receipts/:number'];
/** The only doors that are open to a stranger. Another one is a fault, whatever the register says. */
const OPEN = ['/', ...PAGES, '/sign-in/ask', '/api/hello'];
/** They answer a visitor with what is open to all. What is private must not be in the answer: it is read, and not only its status. */
const READ = ['/api/desk/board', '/api/search'];
/** A visitor reads an open conference by these ones, and the conference decides. The one of the live part is hidden, so each of them must refuse there. */
const HELD = ['', '/posts', '/posts/:n', '/posts/:n/above', '/find', '/announcements', '/talks', '/talks/:n', '/line', '/library'].map((end) => `/api/conferences/:id${end}`);
/** The three answers that say « no right here ». A refusal of the body, of a count or of a busy computer proves nothing about the right. */
const CLOSED = [401, 403, 404];
/** What a browser adds to a call that the page of another site makes. */
const ABROAD = { origin: 'https://other.example.com', 'sec-fetch-site': 'cross-site' };
/** What the settings ask for, the binding to the vault included. The board closes all its doors without one of its two, and the seal closes its six ways without one of its own. */
const BOARD = ['SESSION_SECRET_1', 'OPERATORS'], SEAL = ['NAMES_SECRET_1', 'RESEND_KEY'], WAYS = ['prints', 'seal', 'same', 'mask', 'again', 'send'];
/** The doors of the board that ask the seal before they answer. A letter asks it later, by itself. */
const ASK = 'POST /sign-in/ask', NEED = ['POST /api/ops/barred', ASK];

const register = () => readFileSync(join(ROOT, 'workers/bbs/doors.txt'), 'utf8').split('\n').map((l) => /^([A-Z]+) (\S+) · (\S+) · /.exec(l)).filter(Boolean)
  .map(([, method, path, cls]) => ({ form: `${method} ${path}`, method, path, cls }));
const isGated = ({ path }) => ![...OPEN, ...READ].includes(path);
/** A few calls at a time. The board has many members at once, and the run is shorter. */
const few = async (list, act) => { const left = [...list]; await Promise.all(Array.from({ length: 6 }, async () => { while (left.length) await act(left.shift()); })); };

/** The sessions that are none. Each one is made of true ones: the token is s1.<number>.<secret>.<signature>. */
const tokenOf = (cookie) => /__Host-session=([^;]+)/.exec(cookie)?.[1] ?? '';
function wrongs(tokens, to) {
  const right = tokens[to], other = tokens[to === 'c' ? 'b' : 'c'].split('.'), cookie = (token) => ({ cookie: `__Host-session=${token}` });
  return [['no session', {}], ['the session of another person under this number', cookie([...right.split('.').slice(0, 2), ...other.slice(2)].join('.'))],
    ['a spoiled signature', cookie(right.replace(/[\w-]{43}$/, (signature) => [...signature].reverse().join('')))], ['a good token outside the cookie', { authorization: `Bearer ${right}` }]];
}
/** What the calls gave: the doors that opened by mistake, and those about which nothing is proved. */
class Notes {
  open = []; unsure = []; calls = 0;
  constructor(site) { this.site = site; }
  call(form, row, headers, who) { this.calls++; return knock(this.site, form, row, headers, who); }
  shut(r, what) { if (!CLOSED.includes(r.status)) (r.status < 400 ? this.open : this.unsure).push(`${what}: ${r.status} ${r.json?.why ?? ''}`.trim()); }
  /** An answer to a stranger holds nothing of A and B. What the question itself said and comes back is no leak. */
  mute(r, what, words) { const told = words.filter((w) => r.text.includes(w) && !r.question.includes(w)); if (told.length) this.open.push(`${what} gives ${told.length} private things`); }
  /** The figure is given when it is known: a door that opened is counted at once, and « 0 » is said only when every call was proved. `over`: no call comes after this one. */
  judge(t, sentence, over = true, how = 'each refusal is one of the right, and not of the body, of a count or of the computer') {
    if (this.open.length || (over && !this.unsure.length)) t.figures.open = this.open.length;
    t.same(this.open, [], sentence); t.same(this.unsure, [], how);
  }
}
/** The right person makes the same calls, in the order of the rows. When one is refused, the ids or the body were wrong, and the refusals above prove nothing. */
async function opens(t, seats, rows, whole) {
  const no = []; let n = 0;
  for (const [form, row] of Object.entries(rows)) {
    if (!whole && (row.last || row.alone)) continue;
    const seat = seats[row.to], r = await knock(seat.site, form, { ...row, sent: whole ? row.sent : row.mild ?? row.sent }, { cookie: await seat.cookie() }, row.to); n++;
    if (r.status >= 400) no.push(`${form} to ${seat.called}: ${r.status} ${r.json?.error ?? ''} ${r.json?.why ?? ''}`.trim());
    const back = row.tidy ?? (row.to === 'c' && row.undo); if (back && r.status < 400) await seat.door(...back(r.json ?? {}));
  }
  t.same(no, [], `${n} of these doors open for the one who has the right, with the same ids and the same body`);
}
/** What A and B have, once the work that they asked for themselves is over. */
async function settled(seats, it) {
  let was = await stateOf(seats, it);
  await until('the end of what A and B did themselves', async () => { const now = await stateOf(seats, it), still = String(now) === String(was); was = now; return still; },
    60_000, 1500);
  return was;
}
export async function run(t) { return t.where === 'live' ? strangers(t) : secrets(t); }

async function strangers(t) {
  const list = register(), odd = list.filter((d) => ['open', 'act'].includes(d.cls) && ![...OPEN, ...READ, ...HELD].includes(d.path)).map((d) => d.form);
  t.same(odd, [], 'no door is open but those of the lists above');
  const [a, b, c] = await t.people('a', 'b', 'c'), seats = { a, b, c }, it = await things(seats), notes = new Notes(t.site);
  try {
    const rows = rowsFor(it), all = Object.entries(rows), gated = list.filter(isGated).map((d) => d.form), cookies = { a: await a.cookie(), b: await b.cookie(), c: await c.cookie() },
      tokens = Object.fromEntries(Object.entries(cookies).map(([who, cookie]) => [who, tokenOf(cookie)])), stranger = { cookie: cookies.c }, [secret] = it.words;
    t.same([gated.filter((form) => !rows[form]), Object.keys(rows).filter((form) => !gated.includes(form))], [[], []], `each of the ${gated.length} doors with a gate has its call here`);
    await until('the letter in the search of B', async () => (await b.ask('GET /api/search', {}, { q: secret, where: 'all' })).hits.length > 0);
    const before = await settled(seats, it);

    await few(all, async ([form, row]) => { for (const [what, headers] of wrongs(tokens, row.to)) notes.shut(await notes.call(form, row, headers, row.to), `${form} with ${what}`); });
    // A page of another site, in the browser of the one who has the right.
    const abroad = (row) => ({ cookie: cookies[row.to], ...ABROAD });
    const writing = all.filter(([form, row]) => !form.startsWith('GET ') && !row.last);
    await few(writing, async ([form, row]) => notes.shut(await notes.call(form, row, abroad(row), row.to), `${form} from another site`));

    // What is open to all says nothing of a closed place, whoever asks.
    const ids = { id: it.conf.id, n: it.shown.n, number: 'AAAA-AAAA-AAAA' }, asks = [{ q: secret, where: 'all' }, { q: it.mail.subject, where: 'mail' }, { q: it.conf.name, where: 'conferences' },
      { q: secret, where: 'here', conference: it.conf.id }, { q: it.hung.name, where: 'files' }];
    const pages = list.filter((d) => d.method === 'GET' && !isGated(d)).flatMap((d) => (d.path === '/api/search' ? asks.map((sent) => [d.form, { sent }]) : [[d.form, { ids }]]));
    for (const [who, headers] of [['a visitor', {}], ['a wrong session', wrongs(tokens, 'b')[1][1]], ['C', stranger]]) await few(pages, async ([form, row]) => {
      const r = await notes.call(form, row, headers); notes.mute(r, `${form} to ${who}`, it.words); if (form.startsWith('GET /c/')) notes.shut(r, `${form} of a hidden conference to ${who}`); });

    // C is a member with a good session, and has no place in any of these things.
    for (const [form, row] of [...all.filter(([, row]) => !row.own), ...asides(it)]) {
      const r = await notes.call(form, row, stranger, 'c'); notes.shut(r, `${form} with the session of C`); notes.mute(r, `${form} to C`, it.words); }
    // These ones work in the account of whoever calls: they give C what C has, and leave what A and B have.
    for (const [form, row] of all.filter(([, r]) => r.own && !r.last)) {
      const r = await notes.call(form, row, stranger, 'c'); notes.mute(r, `${form} to C`, it.words); if (r.status >= 400) notes.shut(r, `${form} with the ids of others`);
      if (form === 'PUT /api/drafts/:id') notes.shut(await notes.call('GET /files/drafts/:draft/:file', rows['GET /files/drafts/:draft/:file'], stranger, 'c'), 'a file of A in a draft of C');
      if (row.undo && r.status < 400) await c.door(...row.undo(r.json ?? {})); }
    const now = await stateOf(seats, it); for (const [i, one] of now.entries()) if (one !== before[i]) notes.open.push(`changed: ${one.slice(0, 160)}`);
    notes.judge(t, `${notes.calls} calls without the right on ${list.length} doors: none opened by mistake, and nothing of A and B changed`);
    await opens(t, seats, rows, false);
    return `${list.length} doors, ${notes.calls} calls without the right, 0 open by mistake`;
  } finally { await clean(seats, it); }
}

/** Four people, their things, and the link of somebody new. */
async function crewOf(place) {
  const seats = {}, newer = new Thin(place, 'f@example.test');
  for (const [who, name] of [['a', 'Zoé Wick'], ['b', 'Ben Wick'], ['c', 'Cleo Wick'], ['d', 'Dora Wick']]) seats[who] = await caller(place, who, name, `${who}@example.test`);
  const it = await things(seats, { whole: true }), since = place.letters.now(); await newer.askLink();
  const { link } = await place.letters.receive(newer.email, { since });
  return { seats, it, rows: rowsFor(it), enter: { sent: { link: link.split('#')[1] }, headers: { cookie: newer.cookie } } };
}

/** Three doors end something of the one who calls: a copy of the account begins, the account ends, the session ends. Eve and Ivy are made for them. Gives the number of Eve's receipt. */
async function ending(t, place, { seats, it, rows }, notes) {
  const eve = await caller(place, 'e', 'Eve Stone', 'e@example.test'), ivy = await caller(place, 'i', 'Ivy Stone', 'i@example.test'), cookies = [await eve.cookie(), await ivy.cookie()];
  const last = Object.entries(rows).filter(([, row]) => row.last).map(([form, row]) => [form, row.sent ? { ...row, sent: { sure: eve.name } } : row]), before = await settled(seats, it);
  const still = async () => [(await eve.door('GET /api/hello')).json?.me?.name, (await eve.door('GET /api/export')).json?.state], copy = 'GET /files/export/:part', [cookie] = cookies;
  for (const [form, row] of last) notes.shut(await notes.call(form, row, { cookie, ...ABROAD }, 'e'), `${form} from another site`);
  notes.shut(await notes.call(copy, rows[copy], { cookie }, 'e'), `${copy} of A with the session of Eve`);
  notes.judge(t, `with the session of Eve, these refuse a call of another site: ${last.map(([form]) => form).join(', ')}. The copy of A does not open to Eve`, false);
  const no = await eve.door('POST /api/leave', {}, { sure: seats.a.name });
  t.same([no.status, no.json?.why, ...await still()], [400, 'sure', eve.name, 'none'], 'the name of A, from the session of Eve, ends no account: Eve is still signed in, and no copy began');
  await eve.ask('POST /api/export'); await ivy.ask('POST /api/sign-out'); const { number } = await eve.ask('POST /api/leave', {}, { sure: eve.name }), over = [];
  for (const one of cookies) over.push((await notes.call('GET /api/sessions', {}, { cookie: one })).status);
  const now = await stateOf(seats, it), changed = now.filter((one, i) => one !== before[i]).map((one) => one.slice(0, 100));
  t.same([over, changed], [[401, 401], []], 'then the three act for the one who calls: both sessions are over, and A and B have their things, their sessions and their copies as before');
  return number;
}

/** The log of the Workers, by the number of each request: the lines that say it. */
function under({ lines }) {
  const all = new Map(); for (const { message } of lines) { const n = /number: '([0-9a-f]{12})'/.exec(message)?.[1]; if (n) all.set(n, [...(all.get(n) ?? []), message]); }
  return all;
}
/** The doors that asked the seal: it writes its lines under the number of the request that asks it. The line of a door has a method, and the one of the seal has none. */
const askers = (log) => [...new Set([...log.values()].filter((lines) => lines.some((l) => l.includes("route: 'Seal.")))
  .flatMap((lines) => lines.map((l) => [/method: '(\w+)'/.exec(l)?.[1], /route: '([^']+)'/.exec(l)?.[1]])).filter(([method]) => method).map((one) => one.join(' ')))].sort();
/** These calls, with a secret missing. A door is closed for its secret when it says « try again » with a number, forbids everybody to keep the answer, and when the log says under
 *  this number that a secret is missing. `alone`: it is the only line there, because the board refused before it looked for the door. */
async function refuse({ practice }, name, calls, notes, alone) {
  const said = []; await few(calls, async ([form, row, who, headers]) => said.push([`${form} to ${who ? who.toUpperCase() : 'a visitor'} without ${name}`, await notes.call(form, row, headers, who)]));
  const good = (r, log) => { const lines = log.get(r.json?.number) ?? []; return r.status === 503 && r.json?.error === 'TRY_AGAIN' && /no-store/.test(r.headers['cache-control'])
    && lines.some((l) => l.includes("'SECRET_MISSING'")) && (!alone || lines.length === 1); };
  await until('the lines of the log', () => { const log = under(practice); return said.every(([, r]) => r.status < 400 || good(r, log)); }, 20_000).catch(() => {});
  const log = under(practice); for (const [what, r] of said) if (r.status < 400) notes.open.push(`${what}: ${r.status}`); else if (!good(r, log)) notes.unsure.push(`${what}: ${r.status}`);
}
const HOW = 'each one says « try again » with a number, forbids everybody to keep the answer, and the log says under this number that a secret is missing';

/** The people hold every right here, so what closes in this part closes for the missing secret and for nothing else. */
async function secrets(t) {
  const place = await t.own(), { practice } = place, notes = new Notes(place.site), list = register().map((d) => d.form), total = list.length;
  const source = (path) => readFileSync(join(ROOT, 'workers', path), 'utf8'), words = (text = '') => text.match(/\w+/g) ?? [], asks = (text) =>
    [...words(/"required":\s*\[([^\]]+)\]/.exec(text)?.[1]), ...[...text.matchAll(/"binding":\s*"(\w+)",\s*"store_id"/g)].map(([, name]) => name)];
  t.same([asks(source('bbs/wrangler.jsonc')), asks(source('seal/wrangler.jsonc')), words(/'ll-bbs': \{ may: \[([^\]]+)\]/.exec(source('seal/src/index.ts'))?.[1])], [BOARD, SEAL, WAYS],
    `the settings of the board ask for ${BOARD.join(' and ')}, those of the seal for ${SEAL.join(' and ')}, and the seal has ${WAYS.length} ways`);
  const crew = await crewOf(place), { seats, it, rows, enter } = crew, number = await ending(t, place, crew, notes), cookies = {};
  for (const who of ['a', 'b', 'c']) cookies[who] = { cookie: await seats[who].cookie() };
  const open = await conference(seats.a, word('Open '), { everyone: 'reader', visitors: 'reader' }), said = await post(seats.a, open, word('Said '), 'Good evening.');

  // Each door by the one who has the right. What is open to all, by a visitor, and read with the session of A too.
  const newer = 'new@example.test', kept = 'kept@example.test', sent = { [ASK]: { email: newer, lang: 'en', next: '/' }, 'GET /api/search': { q: 'evening', where: 'all' }, 'GET /api/conferences/:id/talks/:n': { before: 9 }, 'GET /api/conferences/:id/find': { q: 'ev' } };
  const free = [...list.filter((form) => !rows[form]), ...HELD.map((path) => `GET ${path}`)]
    .map((form) => [form, form === 'POST /sign-in' ? enter : { ids: { id: open.id, n: said.n, number }, sent: sent[form] }]);
  const calls = [...Object.entries(rows).map(([form, row]) => [form, row, row.to, cookies[row.to]]), ...free.map(([form, row]) => [form, row, '', row.headers ?? {}]),
    ...free.filter(([form]) => form.startsWith('GET ')).map(([form, row]) => [form, row, 'a', cookies.a])];
  t.same([...new Set(calls.map(([form]) => form))].sort(), [...list].sort(), `each of the ${total} doors has its call here`);
  // Each way of the seal, as the board asks it, with a box that the seal made while no secret was missing.
  const asked = { client: 'board', person: `p_${'0'.repeat(32)}`, kind: 'email', value: kept, letter: 'board', fields: { subject: 'Kept', text: 'A letter of the acceptance run.', key: 'accept:47' } };
  asked.box = await practice.hand.bound('SEAL', 'seal', asked);
  const ways = async () => { const all = []; for (const way of WAYS) all.push((await practice.hand.bound('SEAL', way, asked))?.refused ?? 'answers'); return all; };

  // While the key of the mail service is away, an operator suspends Lou: the board owes a letter. It waits, and leaves once the key is back.
  const lou = await caller(place, 'l', 'Lou Stone', 'lou@example.test'), { id: his } = await lou.me(); let owed = 0;
  for (const name of BOARD) {
    await practice.restart({ without: [name] }); await refuse(place, name, calls, notes, true);
    notes.judge(t, `without ${name}, ${total} of ${total} doors are closed, the public pages and /health included`, false, `${HOW}. The log has this one line for each call`);
  }
  for (const name of SEAL) {
    await practice.restart({ without: [name] }); const since = place.letters.now();
    if (name === 'RESEND_KEY') { owed = since; await seats.a.ask('POST /api/ops/members/:id', { id: his }, { act: 'suspend', why: 'Waits for the key.', days: 1 }); }
    t.same(await ways(), WAYS.map(() => 'TRY_AGAIN'), `without ${name}, the seal opens nothing: ${WAYS.join(', ')}`);
    await refuse(place, name, calls.filter(([form]) => NEED.includes(form)), notes, false);
    notes.judge(t, `without ${name}, the doors of the board that ask the seal are closed: ${NEED.join(', ')}`, false, HOW);
    t.same([(await practice.letters('', { since })).length, (await practice.calls({ since })).length], [0, 0], `without ${name}, no letter leaves, and nobody calls the mail service`);
  }

  // With every secret back, the same calls open for the same people, with the same sessions: nothing acted above.
  await practice.restart({ without: [] }); const since = place.letters.now(), no = [], his_ = async () => (await practice.letters('lou@example.test', { since: owed })).length;
  await until('the letter that waited for the key', async () => { await practice.clock.move(60_000); return await his_() === 1; });
  t.must(true, 'the letter that the board owed while the key was away left once, a moment after the key was back');
  t.same(await ways(), WAYS.map(() => 'answers'), `with every secret back, the ${WAYS.length} ways of the seal answer`);
  await opens(t, seats, rows, true);
  for (const [form, row] of free) { const r = await notes.call(form, row, row.headers ?? {}); if (r.status >= 400) no.push(`${form}: ${r.status} ${r.json?.why ?? ''}`.trim()); }
  t.same(no, [], `${free.length} open for a visitor`); await place.letters.receive(newer, { since });
  // A new door that asks the seal is one more to close above.
  let had = -1; await until('the end of the log', async () => { const now = practice.lines.length, still = now === had; had = now; if (!still) await wait(1000); return still; }, 60_000);
  t.same(askers(under(practice)), NEED, `of the ${total} doors, ${NEED.length} ask the seal before they answer, and no other`);
  notes.judge(t, `${notes.calls} calls, with each of the ${BOARD.length + SEAL.length} secrets missing in turn: none opened by mistake`);
  return `${total} doors closed without ${BOARD.join(' and without ')}, ${WAYS.length} ways of the seal and ${NEED.length} doors without ${SEAL.join(' and without ')}, where the others stay open to members who are signed in, 0 open by mistake`;
}
