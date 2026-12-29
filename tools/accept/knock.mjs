// follows: proof, door, owner
// What line 47 knocks with: for each door of the register, the ids of real things, the body that the page would send, and the one for whom the door opens.
// A door that has no row here is a fault of the run, so a new way in is called like the others from its first day.
import { ask } from './ask.mjs';
import { asPerson, conference, draft, id, letter, mailOf, png, post, role, room, talk, until, upload, word } from './ground.mjs';
import { Fault } from './seat.mjs';
import { Thin } from './thin.mjs';

const WHY = 'The acceptance run asks for it.', DAY = 86_400_000;
/** The name of a file in the address that the board gives for it. */
const last = ({ path }) => decodeURIComponent(path.split('/').at(-1));

/** The address of a door, with its ids and, for a reading, its question. */
export function addressOf(form, ids = {}, sent) {
  const [method, path] = form.split(' '), at = path.replace(/:(\w+)/g, (_, name) => {
    if (ids[name] === undefined) throw new Fault(`${form}: knock.mjs gives no « ${name} »`);
    return encodeURIComponent(ids[name]);
  });
  const asked = method === 'GET' && sent ? new URLSearchParams(Object.entries(sent).filter(([, v]) => v !== undefined)) : '';
  return `${at}${String(asked) && `?${asked}`}`;
}
/** One call of a door, with the given headers of a caller. `who` is the letter of the person whose session it is. The answer keeps the question, to tell an echo from a leak. */
export async function knock(site, form, { ids, sent, raw } = {}, headers = {}, who = '') {
  const [method] = form.split(' '), said = typeof sent === 'function' ? sent(who) : sent, at = addressOf(form, ids, said);
  const answer = await ask(site + at, { method, line: /\/(line|lobby)$/.test(form), body: method === 'GET' ? undefined : raw ?? said ?? {},
    headers: { origin: site, 'sec-fetch-site': 'same-origin', ...(raw && { 'content-type': 'application/octet-stream' }), ...headers } });
  return { ...answer, question: `${decodeURIComponent(at.replaceAll('+', ' '))} ${JSON.stringify(said ?? '')}` };
}
/** Somebody with no browser who has the words of a seat, for the practice part of the line. */
export async function caller(place, who, name, email = place.settings.people[who].email) {
  const thin = await new Thin(place, email, name).enter(), called = who.toUpperCase();
  const door = (form, ids, sent, more = {}) => thin.call(form.split(' ')[0], addressOf(form, ids, sent), form.startsWith('GET ') ? undefined : more.body ?? sent ?? {}, more);
  const must = async (form, ...given) => { const r = await door(form, ...given);
    if (r.status >= 400) throw new Fault(`${form} answered ${r.status} ${r.json?.error ?? ''} ${r.json?.why ?? ''} to ${called}`); return r.json; };
  return { who, called, name, email, place, letters: place.letters, site: place.site, door, ask: must, cookie: async () => thin.cookie, me: async () => (await must('GET /api/hello')).me };
}

/** Real things of A and of B, one for each kind of address. C is in none of them. `whole`: with what the practice place alone may hold, and D, who is barred there. */
export async function things({ a, b, c, d }, { whole = false } = {}) {
  const [na, nb, nc] = await Promise.all([a, b, c].map(async (s) => (await s.me()).id)), secret = word('kept'), text = `The word ${secret} is for two people.`;
  const its = (kind) => word(`${kind} `), image = async (seat, start) => upload(seat, `${word(start)}.png`, await png()), rows = async (seat, form, sent) => (await seat.ask(form, {}, sent)).rows;
  // The picture of B is open to every member. All that comes after it is private.
  const face = await image(b, 'face'), [mine, theirs] = await Promise.all([b.ask('GET /api/people/:id', { id: nb }), c.ask('GET /api/people/:id', { id: nc })]);
  await b.ask('PUT /api/people/me', {}, { name: mine.name, location: mine.location, about: mine.about, picture: face.id });

  const subject = its('Private'), enclosed = await image(a, 'enclosed'); await letter(a, [b], subject, text, { files: [enclosed.id] });
  const mail = await b.ask('GET /api/mail/:id', { id: (await mailOf(b, subject)).id }), sent = await mailOf(a, subject, 'out');
  const folder = await b.ask('POST /api/mail/folders', {}, { name: its('Folder'), parent: null });
  const cut = await b.ask('POST /api/desk/shortcuts', {}, { kind: 'folder', target: folder.id, name: 'x', icon: 'folder' });
  const to = [asPerson(mine)], kept = draft(to, its('Draft'), text, { files: [(await image(a, 'held')).id] }), leaves = draft(to, its('Leaves'), text);
  for (const d of [kept, leaves]) d.rev = (await a.ask('PUT /api/drafts/:id', { id: d.id }, d)).rev;

  const conf = await conference(a, its('Shut'), { hidden: true, supervised: true }); await role(a, conf, b, 'contributor');
  const shown = await post(a, conf, its('Post'), text, { files: [(await image(a, 'shown')).id] }), gone = await post(a, conf, its('Gone'), text), waits = await post(b, conf, its('Waits'), text);
  await a.ask('POST /api/conferences/:id/remove', { id: conf.id }, { n: gone.n, why: WHY });
  const [hung] = (await a.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: shown.n })).attached;

  // The BBS of A: B asked to come in, then it went by invitation, so nobody else may know that it is there.
  const { id: nest } = await a.ask('POST /api/homes', {}, { name: its('Nest'), about: text, entry: 'ask', theme: 'forest', art: 'icon' }), h = { id: nest };
  await b.ask('POST /api/homes/:id/join', h); await a.ask('PUT /api/conferences/:id', h, { entry: 'invite' });
  const { home: { folders: [, box] } } = await ['Radios ', 'Maps '].reduce(async (before, name) => { await before; return a.ask('PUT /api/homes/:id/folders', h, { name: word(name) }); }, null);
  const { dress = { theme: 'reader', words: '' } } = await a.ask('GET /api/desk/board');

  const starts = Date.now() + DAY, meeting = (more) =>
    ({ id: id(), title: its('Date'), place: '', note: text, starts, ends: starts + 3_600_000, day: null, zone: 'UTC', colour: 1, invite: [], ...more });
  const date = meeting({ invite: [nb] }), common = meeting({ conference: conf.id });
  await a.ask('PUT /api/dates/:id', { id: date.id }, date); a.place.made.dates.push(date.id); await a.ask('PUT /api/dates/:id', { id: common.id }, common);
  await until('the date of A in the calendar of B', () => b.ask('GET /api/dates/:id', { id: `${date.id}.${na}` }));

  const hall = await room(a, its('Hall'), { hidden: true, invite: [nb] }); await talk(a, hall.id, text);
  const asked = await until('the invitation of B', async () => (await rows(b, 'GET /api/invitations')).find((i) => i.room === hall.id));
  const bytes = await png(), open = { id: id(), name: `${word('open')}.png`, size: bytes.length }; await a.ask('POST /api/files', {}, open);

  const report = async (target, reason) => { const { number } = await b.ask('POST /api/reports', {}, { id: id(), target, reason, note: text });
    return (await rows(a, 'GET /api/ops/cases')).find((r) => r.number === number) ?? (() => { throw new Fault('the operator does not find the report of B'); })(); };
  const cased = await report({ kind: 'letter', id: mail.id }, 'other'), [proof] = (await a.ask('GET /api/ops/cases/:id', { id: cased.id })).item.files;
  const session = (await rows(b, 'GET /api/sessions')).find((r) => r.here).id, { settings } = await a.ask('GET /api/ops'), { sound } = (await c.ask('GET /api/desk')).settings;
  const { rows: [{ n: notice }] } = await a.ask('POST /api/conferences/:id/announcements', { id: conf.id }, { subject: its('Noted'), body: 'For whoever reads this conference.' });
  const it = { notice, whole, na, nb, nc, mine, theirs, face, mail, sent, folder, cut, kept, leaves, conf, shown, gone, waits, hung, date, common, hall, asked, open, bytes, cased, session, settings, sound,
    nest, box: box.id, dress, proof: last(proof), copy: crypto.randomUUID(), sealed: cased, barred: 'nobody@example.test',
    // What nobody but A and B may read. Each of these words is of this run alone.
    words: [secret, subject, mail.id, sent.id, enclosed.name, folder.id, folder.name, cut.id, kept.id, kept.subject, leaves.id, conf.id, conf.name, shown.subject, hung.id, waits.subject, date.id,
      date.title, common.title, nest, box.name, hall.id, hall.name, asked.id, open.id, open.name, cased.id, cased.number, session] };
  if (!whole) return it;

  // The copy of an account sends a letter, an item that is sealed stays a year, and a barred address stays barred: none of the three is made on the live address.
  await a.ask('POST /api/export'); const copy = await until('the copy of the account of A', async () => { const e = await a.ask('GET /api/export'); return e.state === 'ready' && e; }, 120_000, 500);
  const bad = its('Sealed'); await letter(c, [b], bad, 'C writes this one.', { files: [(await image(c, 'sealed')).id] });
  const sealed = await report({ kind: 'letter', id: (await mailOf(b, bad)).id }, 'illegal');
  for (const noticed of [undefined, Date.now() - 1000]) await a.ask('POST /api/ops/cases/:id', { id: sealed.id }, { verdict: 'seal', why: WHY, noticed });
  await a.ask('POST /api/ops/members/:id', { id: (await d.me()).id }, { act: 'ban', why: WHY });
  return { ...it, copy: last(copy), sealed, barred: d.email };
}

/**
 * The rows, in the order in which the right person can make these calls one after the other.
 *   to      the one for whom the door opens, with this very call. For « c », it is a door that every member has
 *   own     the door works in the account of whoever calls it. A stranger may call it, reads nothing of A and B there, and changes nothing of theirs
 *   alone   the right person calls it in the practice place alone: on the live address it would send a letter, end a session, or stay
 *   last    it ends something of the caller, so nobody calls it with a true session on the live address, not even a stranger: the practice part has two members for it
 *   mild    what the right person sends on the live address in the place of `sent`
 *   undo    how a stranger takes back what an « own » door made for them; tidy: the same for the right person
 */
export function rowsFor(it) {
  const { na, nb, nc, conf, mail, sent, folder, kept, leaves, shown, date, hall, open, cased } = it, c = { id: conf.id }, h = { id: it.nest }, r = { id: hall.id }, up = { id: open.id }, d = { id: kept.id };
  const b = (more) => ({ to: 'b', ...more }), a = (more) => ({ to: 'a', ...more }), own = (to, more) => ({ to, own: true, ...more }), ids = [mail.id];
  return {
    // what is read
    'GET /api/sessions': own('b'), 'GET /api/line': own('b'), 'GET /api/lobby': own('b'), 'GET /api/desk': own('b'), 'GET /api/people': own('b', { sent: { q: it.mine.name } }),
    'GET /api/people/online': own('b'), 'GET /api/people/blocked': own('b'), 'GET /api/people/:id': own('b', { ids: { id: na } }),
    'GET /files/people/:id/:file': own('a', { ids: { id: nb, file: it.face.id } }), 'GET /api/address': own('b', { sent: { q: conf.name } }),
    'GET /api/mail': own('b', { sent: { folder: 'mailbox' } }), 'GET /api/mail/folders': own('b'), 'GET /api/mail/:id': b({ ids: { id: mail.id } }),
    'GET /api/mail/:id/history': a({ ids: { id: sent.id } }), 'GET /files/mail/:letter/:file': b({ ids: { letter: mail.id, file: last(mail.attached[0]) } }),
    'GET /api/drafts': own('a'), 'GET /api/drafts/:id': a({ ids: d }), 'GET /files/drafts/:draft/:file': a({ ids: { draft: kept.id, file: kept.files[0] } }),
    'GET /api/rooms': own('a'), 'GET /api/rooms/:id': a({ ids: r }), 'GET /api/rooms/:id/line': a({ ids: r }), 'GET /api/invitations': own('b'),
    'GET /api/dates': own('a', { sent: { from: date.starts - DAY, to: date.starts + DAY } }), 'GET /api/dates/:id': a({ ids: { id: date.id } }),
    'GET /api/files': own('a'), 'GET /api/files/:id': a({ ids: up }),
    'GET /api/conferences/:id': b({ ids: c }), 'GET /api/conferences/:id/posts': b({ ids: c }), 'GET /api/conferences/:id/posts/:n': b({ ids: { ...c, n: shown.n } }),
    'GET /api/conferences/:id/talks': b({ ids: c }), 'GET /api/conferences/:id/find': b({ ids: c, sent: { q: 'ev' } }), 'GET /api/conferences/:id/announcements': b({ ids: c }), 'GET /api/conferences/:id/talks/:n': b({ ids: { ...c, n: shown.n }, sent: { before: shown.n + 1 } }), 'GET /api/conferences/:id/posts/:n/above': b({ ids: { ...c, n: shown.n } }),
    'GET /api/conferences/:id/posts/:n/history': b({ ids: { ...c, n: shown.n } }), 'GET /api/conferences/:id/rights': a({ ids: c }), 'GET /api/conferences/:id/line': b({ ids: c }),
    'GET /api/conferences/:id/library': b({ ids: c }), 'GET /files/c/:conference/:n/:file': b({ ids: { conference: conf.id, n: shown.n, file: last(it.hung) } }),
    'GET /api/reports': own('b'), 'GET /api/ops': a(), 'GET /api/ops/cases': a(), 'GET /api/ops/cases/:id': a({ ids: { id: cased.id } }),
    'GET /files/cases/:id/:file': a({ ids: { id: cased.id, file: it.proof } }), 'GET /api/ops/members': a({ sent: { q: it.mine.name } }), 'GET /api/ops/log': a(), 'GET /api/ops/pending': a(),
    'GET /api/export': own('a'), 'GET /files/export/:part': a({ ids: { part: it.copy }, alone: true }),
    // what every member has
    'POST /api/join': own('c', { sent: { name: 'Another Name', listed: true, online: true, sixteen: true, rules: true, lang: 'en', zone: 'UTC' } }),
    'PUT /api/people/me': own('c', { sent: { name: it.theirs.name, location: it.theirs.location, about: it.theirs.about } }),
    'PUT /api/desk/icons': own('c', { sent: { size: '9x5', places: {} } }), 'PUT /api/desk/settings': own('c', { sent: { sound: it.sound } }), 'PUT /api/desk/layout': own('c', { sent: { key: 'early-phone', layout: {} } }),
    'POST /api/people/:id/block': own('c', { ids: { id: nb } }), 'DELETE /api/people/:id/block': own('c', { ids: { id: nb } }),
    'POST /api/rooms': own('c', { sent: { name: word('Mine '), about: '', hidden: true, invite: [] }, undo: (made) => ['DELETE /api/rooms/:id', { id: made.id }] }),
    // the letters and the drafts
    'POST /api/desk/shortcuts': b({ sent: { kind: 'conference', target: conf.id, name: 'x', icon: 'folder' }, tidy: (made) => ['DELETE /api/desk/shortcuts/:id', { id: made.id }] }),
    'DELETE /api/desk/shortcuts/:id': own('b', { ids: { id: it.cut.id } }), 'POST /api/desk/marks': b({ sent: { conference: conf.id, all: 1 } }),
    'POST /api/mail/folders': b({ sent: { name: word('Inside '), parent: folder.id } }), 'PUT /api/mail/folders/:id': b({ ids: { id: folder.id }, sent: { name: word('Renamed ') } }),
    'POST /api/mail/:id/read': b({ ids: { id: mail.id }, sent: { read: true } }), 'POST /api/mail/move': b({ sent: { ids, folder: 'mailbox' } }),
    'POST /api/mail/delete': b({ sent: { ids } }), 'POST /api/mail/restore': b({ sent: { ids } }),
    'POST /api/reports': b({ sent: () => ({ id: id(), target: { kind: 'letter', id: mail.id }, reason: 'spam', note: '' }) }),
    'POST /api/drafts/answer': b({ sent: { parent: { kind: 'letter', id: mail.id }, to: 'sender', quote: true }, tidy: (made) => ['DELETE /api/drafts/:id', { id: made.id }] }),
    'POST /api/mail/:id/unsend': a({ ids: { id: sent.id } }), 'POST /api/drafts/:id/send': a({ ids: { id: leaves.id }, sent: { rev: leaves.rev } }),
    'PUT /api/drafts/:id': own('a', { ids: d, sent: (who) => ({ ...kept, rev: who === 'a' ? kept.rev : 0 }) }), 'DELETE /api/drafts/:id': own('a', { ids: d }),
    // the conference
    'POST /api/conferences': a({ alone: true, sent: { name: word('Within '), about: '', parent: conf.id, hidden: true, supervised: false } }),
    'PUT /api/conferences/:id': a({ ids: c, sent: { about: 'Changed by the acceptance run.' } }), 'POST /api/conferences/:id/decide': a({ ids: c, sent: { n: it.waits.n, yes: true } }),
    'POST /api/conferences/:id/announcements/read': b({ ids: c, sent: { n: [it.notice] } }), 'POST /api/conferences/:id/announcements': a({ ids: c, sent: { subject: word('Tonight '), body: 'At nine.' } }),
    'DELETE /api/conferences/:id/announcements/:n': a({ ids: { ...c, n: it.notice } }),
    'POST /api/conferences/:id/restore': a({ ids: c, sent: { n: it.gone.n } }), 'POST /api/conferences/:id/remove': a({ ids: c, sent: { n: shown.n, why: WHY } }),
    'PUT /api/conferences/:id/rights': a({ ids: c, sent: { person: nc, role: 'controller' } }),
    // the BBS of a member
    'POST /api/homes': own('c', { sent: { name: word('My nest '), about: '', entry: 'invite', theme: 'reader', art: 'icon' }, undo: (made) => ['DELETE /api/conferences/:id', { id: made.id }, { sure: true }] }),
    'GET /api/homes/:id': a({ ids: h }), 'POST /api/homes/:id/join': a({ ids: h }), 'DELETE /api/homes/:id/join': a({ ids: h }), 'GET /api/homes/:id/asks': a({ ids: h }),
    'POST /api/homes/:id/asks': a({ ids: h, sent: { person: nb, yes: false } }), 'PUT /api/homes/:id/dress': a({ ids: h, sent: { theme: 'plum', art: 'harbour' } }),
    'PUT /api/homes/:id/folders': a({ ids: h, sent: { id: it.box, name: word('Charts ') } }), 'DELETE /api/homes/:id/folders/:folder': a({ ids: { ...h, folder: it.box } }),
    // the room, the date and the file
    'POST /api/invitations/:id': b({ ids: { id: it.asked.id }, sent: { yes: true } }), 'POST /api/rooms/:id/lines': a({ ids: r, sent: () => ({ id: id(), text: 'Good evening.' }) }),
    'POST /api/rooms/:id/leave': b({ ids: r }), 'POST /api/rooms/:id/invite': a({ ids: r, sent: { person: nb } }),
    'POST /api/dates/:id/answer': b({ ids: { id: `${date.id}.${na}` }, sent: { answer: 'yes' } }),
    'PUT /api/dates/:id': own('a', { ids: { id: date.id }, sent: (who) => ({ ...date, invite: who === 'a' ? [nb] : [] }), undo: () => ['DELETE /api/dates/:id', { id: date.id }] }),
    'POST /api/files': own('a', { sent: open, undo: () => ['DELETE /api/files/:id', up] }), 'PUT /api/files/:id/parts/:n': a({ ids: { ...up, n: 1 }, raw: it.bytes }),
    'POST /api/files/:id/finish': a({ ids: up }),
    // the desk of the operator
    'PUT /api/ops/settings': a({ sent: { ...it.settings, why: WHY } }), 'PUT /api/ops/dress': a({ sent: it.dress }), 'POST /api/ops/notices': a({ alone: true, sent: { text: '', mail: false } }),
    'POST /api/ops/cases/:id/copy': a({ alone: true, ids: { id: it.sealed.id }, sent: { why: WHY } }), 'POST /api/ops/barred': a({ alone: true, sent: { email: it.barred, why: WHY } }),
    'POST /api/ops/cases/:id': a({ ids: { id: cased.id }, sent: { verdict: 'nothing', why: WHY } }),
    // what ends
    'DELETE /api/mail/folders/:id': b({ ids: { id: folder.id }, sent: { sure: true } }), 'DELETE /api/files/:id': a({ ids: up }), 'DELETE /api/dates/:id': a({ ids: { id: date.id } }),
    'DELETE /api/rooms/:id': a({ ids: r }), 'DELETE /api/conferences/:id': a({ ids: c, sent: { sure: true } }),
    'POST /api/sessions/end': own('b', { alone: true, sent: (who) => ({ id: who === 'b' ? 'others' : it.session }) }), 'POST /api/sign-out': own('b', { last: true }),
    'POST /api/ops/members/:id': a({ ids: { id: nb }, sent: { act: 'suspend', why: WHY, days: 1 }, mild: { act: 'restore', why: WHY } }),
    'POST /api/export': own('a', { last: true }), 'POST /api/leave': own('c', { last: true, sent: { sure: it.theirs.name } }),
  };
}
/** The same ids where a door does not have them in its address: in a question, in a body, or under another form. A stranger is refused by each one too. */
export function asides({ na, nest, conf, hall, shown, hung, mail, folder, kept, date, common }) {
  const about = (target) => ['POST /api/reports', { sent: () => ({ id: id(), target, reason: 'other', note: '' }) }], there = { conference: conf.id, n: shown.n },
    both = { id: `${common.id}.${conf.id}` };
  return [
    ['GET /api/mail', { sent: { folder: folder.id } }], ['GET /api/dates', { sent: { from: date.starts - DAY, to: date.starts + DAY, conference: conf.id } }],
    ['GET /api/dates/:id', { ids: { id: `${date.id}.${na}` } }], ['GET /api/dates/:id', { ids: both }], ['DELETE /api/dates/:id', { ids: both }], ['PUT /api/dates/:id', { ids: both, sent: common }],
    ['POST /api/desk/shortcuts', { sent: { kind: 'room', target: hall.id, name: 'x', icon: 'folder' } }], ['POST /api/desk/shortcuts', { sent: { kind: 'conference', target: nest, name: 'x', icon: 'folder' } }],
    ['GET /api/people', { sent: { q: '', home: nest } }], ['GET /api/conferences/:id', { ids: { id: nest } }], ['GET /api/conferences/:id/posts', { ids: { id: nest } }], ['GET /api/conferences/:id/talks', { ids: { id: nest } }], ['GET /api/conferences/:id/find', { ids: { id: nest }, sent: { q: 'ev' } }], ['PUT /api/conferences/:id', { ids: { id: nest }, sent: { entry: 'open' } }],
    ['POST /api/drafts/answer', { sent: { parent: { kind: 'post', ...there }, to: 'sender', quote: true } }], ['GET /files/people/:id/:file', { ids: { id: na, file: kept.files[0] } }],
    about({ kind: 'post', ...there }), about({ kind: 'line', room: hall.id, n: 1 }), about({ kind: 'file', file: hung.id, in: there }),
    about({ kind: 'file', file: mail.attached[0].id, in: { letter: mail.id } }),
  ];
}

/** What the board gives to A and to B of their own things, and of these alone. It is the same before and after, when nobody else changed anything. */
export async function stateOf({ a, b }, it) {
  const { na, nb, conf, date, common, mail, sent } = it, c = { id: conf.id }, box = (folder) => ({ folder }), all = (value) => value;
  const ours = ({ rows }) => rows.filter((row) => it.words.some((one) => JSON.stringify(row).includes(one))), desk = ({ settings, shortcuts, blocked }) => ({ settings, shortcuts, blocked });
  const readings = [
    [a, 'GET /api/mail', {}, box('mailbox'), ours], [a, 'GET /api/mail/:id', { id: sent.id }], [a, 'GET /api/mail/:id/history', { id: sent.id }], [a, 'GET /api/drafts', {}, undefined, ours],
    [a, 'GET /api/drafts/:id', { id: it.kept.id }], [a, 'GET /api/drafts/:id', { id: it.leaves.id }], [a, 'GET /api/files/:id', { id: it.open.id }], [a, 'GET /api/desk', {}, undefined, desk],
    [a, 'GET /api/dates/:id', { id: date.id }], [a, 'GET /api/dates/:id', { id: `${common.id}.${conf.id}` }], [a, 'GET /api/rooms/:id', { id: it.hall.id }, undefined, ({ here, ...room }) => room],
    [a, 'GET /api/conferences/:id', { id: it.nest }], [a, 'GET /api/homes/:id/asks', { id: it.nest }], [a, 'GET /api/conferences/:id', c], [a, 'GET /api/conferences/:id/posts', c, {}], [a, 'GET /api/conferences/:id/rights', c], [a, 'GET /api/conferences/:id/library', c],
    [a, 'GET /api/ops', {}, undefined, ({ settings }) => settings], [a, 'GET /api/ops/cases/:id', { id: it.cased.id }],
    [a, 'GET /api/ops/members', {}, { q: it.mine.name }, ({ rows }) => rows.filter((r) => r.id === nb).map((r) => r.standing)],
    [b, 'GET /api/mail', {}, box('mailbox'), ours], [b, 'GET /api/mail', {}, box('trash'), ours], [b, 'GET /api/mail/folders', {}, undefined, ours], [b, 'GET /api/mail/:id', { id: mail.id }],
    [b, 'GET /api/desk', {}, undefined, desk], [b, 'GET /api/dates/:id', { id: `${date.id}.${na}` }], [b, 'GET /api/invitations', {}, undefined, ours], [b, 'GET /api/reports', {}, undefined, ours],
    [b, 'GET /api/people/:id', { id: nb }, undefined, ({ online, ...profile }) => profile], [b, 'GET /api/people/blocked'],
    [b, 'GET /api/sessions', {}, undefined, ({ rows }) => rows.map((r) => r.id)],
    ...(it.whole ? [[a, 'GET /api/sessions', {}, undefined, ({ rows }) => rows.map((r) => r.id)], [a, 'GET /api/export'], [b, 'GET /api/export']] : []),
  ];
  return Promise.all(readings.map(async ([seat, form, ids, sent_, pick = all]) => `${form} of ${seat.called}: ${JSON.stringify(pick(await seat.ask(form, ids, sent_)))}`));
}
/** After a fault too: B is not left suspended, the case is not left open, and what the line made leaves. */
export async function clean({ a, b }, it) {
  const { mine } = it;
  for (const [seat, form, ids, sent] of [
    [a, 'POST /api/ops/members/:id', { id: it.nb }, { act: 'restore', why: WHY }], [a, 'POST /api/ops/cases/:id', { id: it.cased.id }, { verdict: 'nothing', why: WHY }],
    [b, 'PUT /api/people/me', {}, { name: mine.name, location: mine.location, about: mine.about, picture: mine.picture?.id ?? null }], [b, 'DELETE /api/desk/shortcuts/:id', { id: it.cut.id }],
    [b, 'DELETE /api/mail/folders/:id', { id: it.folder.id }, { sure: true }], [a, 'DELETE /api/drafts/:id', { id: it.kept.id }], [a, 'DELETE /api/drafts/:id', { id: it.leaves.id }],
    [a, 'DELETE /api/files/:id', { id: it.open.id }], [a, 'DELETE /api/conferences/:id', { id: it.nest }, { sure: true }]]) await seat.door(form, ids, sent).catch(() => {});
}
