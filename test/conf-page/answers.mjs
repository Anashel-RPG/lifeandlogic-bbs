// follows: simple, proof
// The conferences of the stage: invented people and messages, and a small board that remembers what is done while the page is open.
import { ME, NOW, PEOPLE, desk as firstDesk, tree } from '../../tools/stage/world.mjs';

const { anna, mara, jon, gone } = PEOPLE, MIN = 60_000, HOUR = 60 * MIN, PAGE = 50;
export const jo = { id: 'p_jopark0000000000000000000000000', name: 'Jo Park' }, petra = { id: 'p_petralund000000000000000000000000', name: 'Petra Lund' };
const RANK = ['none', 'browser', 'reader', 'contributor', 'approver', 'moderator', 'controller'];
const canOf = (role, visitor = false) => { const r = RANK.indexOf(role);
  return { list: r >= 1, read: r >= 2, download: r >= 2 && !visitor, post: r >= 3, approve: r >= 4, remove: r >= 5, rights: r >= 6 }; };
const picture = { id: 'f-buoy', name: 'red-buoy.jpg', type: 'jpeg', print: 'x', size: 184_320, path: '/files/c/c-harbour/39/f-buoy' };

const posts = {}, abouts = {}, rights = {};
export const seen = [];
/** What the next writes hear: a status and its word, for the tests. */
export const next = [];
/** The texts that the page saved, by the number of their draft. */
const written = new Map();
let inside = 0;

/** The greatest number that each conference ever gave. A number is used once. */
const tops = {};
const add = (id, n, from, subject, minutes, more = {}) => {
  const parent = more.parent ? posts[id].find((p) => p.n === more.parent) : null, body = more.body ?? `${subject}.\n\nThe tide is at its lowest at six this evening.`;
  tops[id] = Math.max(tops[id] ?? 0, n);
  posts[id].push({ n, from, subject, at: NOW - minutes * MIN, size: 1_024 + body.length * 20, files: more.attached?.length ?? 0, state: 'live', thread: parent?.thread ?? n,
    parent: parent?.n ?? null, depth: parent ? parent.depth + 1 : 0, body, attached: [], ...more });
};
/** Everything as it was at the start. */
export function again() {
  for (const box of [posts, abouts, rights]) for (const key of Object.keys(box)) delete box[key];
  for (const c of tree().conferences) { abouts[c.id] = { ...c, hidden: false, supervised: false, role: 'controller', everyone: 'contributor', visitors: 'reader', made: NOW - 30 * 24 * HOUR,
    by: mara }; posts[c.id] = []; rights[c.id] = [{ who: mara, role: 'controller', at: NOW - 48 * HOUR }, { who: jo, role: 'moderator', at: NOW - 24 * HOUR }]; }
  abouts['c-night'] = { id: 'c-night', name: 'Night watch', parent: 'c-harbour', about: 'Who is on the pier tonight.', icon: 'board', kind: 'talk', open: false, last: 2, at: NOW, order: 9,
    hidden: true, supervised: false, role: 'reader', everyone: 'none', visitors: 'none', made: NOW - 9 * HOUR, by: mara };
  posts['c-night'] = []; rights['c-night'] = [{ who: anna, role: 'reader', at: NOW }, { who: mara, role: 'controller', at: NOW }];
  for (let n = 1; n <= 34; n++) add('c-harbour', n, [mara, jon, petra, jo][n % 4], `Notes of day ${n}`, (60 - n) * 60, { size: 900 + ((n * 7_919) % 40_000) });
  add('c-harbour', 35, jon, 'Missing red buoy', 900, { body: 'Hello all,\n\nThe red buoy at the harbour mouth is gone. Has anybody seen it on the west shore?\n\nJon' });
  add('c-harbour', 36, mara, 'Re: Missing red buoy', 800, { parent: 35 });
  add('c-harbour', 37, gone, 'Re(2): Missing red buoy', 700, { parent: 36, subject: 'Message removed by a moderator', state: 'removed', body: '', size: 0 });
  add('c-harbour', 38, anna, 'Re: Missing red buoy', 600, { parent: 35 });
  add('c-harbour', 39, jo, 'Beacon test schedule', 300, { attached: [picture] });
  add('c-harbour', 40, mara, 'Re: Beacon test schedule', 200, { parent: 39 });
  add('c-harbour', 41, jon, 'Re(3): Missing red buoy', 100, { parent: 36 });
  for (const id of ['c-news', 'c-buoys', 'c-red', 'c-files', 'c-night']) for (let n = 1; n <= Math.min(9, abouts[id].last); n++) add(id, n, mara, `${abouts[id].name}, message ${n}`, 500 - n);
  seen.length = 0; next.length = 0; written.clear(); inside = 0;
}
again();
export { posts, abouts, rights, add };
/** So many people have a role by name, the newest right first. */
export function crowd(id, many) { for (let i = 1; i <= many; i++) { const at = String(i).padStart(4, '0');
  rights[id].push({ who: { id: `p_crowd${at}`, name: `Member ${at}` }, role: 'approver', at: NOW - 1_000 * HOUR - i }); } }
/** A right changed for the person who looks. */
export const role = (id, name) => { abouts[id].role = name; };
/** The same three messages as the model, for the comparison of the pictures. */
export function model() {
  abouts['c-harbour'].role = 'contributor';
  for (const id of ['c-buoys', 'c-red', 'c-night']) delete abouts[id];
  posts['c-harbour'] = [];
  add('c-harbour', 38, jon, 'Missing red buoy', 900, { size: 1_024, body: 'Hello all,\n\nThe red buoy at the harbour mouth is gone. Has anybody seen it on the west shore?\n\nJon' });
  add('c-harbour', 39, jo, 'Beacon test schedule', 314, { size: 1_024 });
  add('c-harbour', 41, mara, 'Re: Beacon test schedule', 285, { parent: 39, size: 1_024 });
}

const row = ({ body, attached, why, ...r }) => r;
/** The draft that the board makes for an answer. */
const DRAFT = { id: 'd-1', rev: 1, to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: 'Re: Missing red buoy', body: '', files: [], attached: [], parent: null,
  priority: 'normal', at: NOW };
const whole = (p, a) => p.from.id === ME || p.state === 'live' || ((p.state === 'pending' || p.state === 'refused') && RANK.indexOf(a.role) >= 4)
  || (p.state === 'removed' && RANK.indexOf(a.role) >= 5);
const shown = (p, a) => (whole(p, a) ? p : p.state === 'pending' ? { ...p, body: '', size: 0, attached: [], files: 0 } : p.state === 'refused' ? null : { ...p,
  subject: 'Message removed by a moderator', body: '', size: 0, attached: [], files: 0 });
const view = (id, visitor) => { const a = abouts[id], mine = visitor ? (a.visitors === 'reader' ? 'reader' : 'none') : a.role;
  return { ...a, last: Math.max(0, ...posts[id].filter((p) => p.state === 'live').map((p) => p.n)), role: mine, can: canOf(mine, visitor),
  count: posts[id].filter((p) => p.state === 'live').length, pending: RANK.indexOf(mine) >= 4 ? posts[id].filter((p) => p.state === 'pending').length : 0 }; };
const no = (status, error, more = {}) => ({ status, body: { error, ...more } });
const versions = {};
export const moved = (id) => { versions[id] = (versions[id] ?? 60) + 1; return versions[id]; };
const COLUMN = { who: (p) => p.from.name.toLowerCase(), size: (p) => p.size, subject: (p) => p.subject.replace(/^(Re(\(\d+\))?: )+/, '').toLowerCase(), at: (p) => p.at };

const goneOf = (id) => { const here = new Set(posts[id].filter((p) => ['live', 'pending'].includes(p.state)).map((p) => p.n));
  return Array.from({ length: tops[id] ?? 0 }, (_, i) => i + 1).filter((n) => !here.has(n)); };
function list(id, ask) {
  const all = posts[id].filter((p) => p.state !== 'refused' || p.from.id === ME).map((p) => shown(p, abouts[id])).filter(Boolean)
    .filter((p) => (!ask.thread || p.thread === Number(ask.thread)) && (!ask.who || p.from.id === ask.who)), v = versions[id] ?? 60,
    last = Math.max(0, ...posts[id].filter((p) => p.state === 'live').map((p) => p.n));
  if (ask.sort) {
    const of = COLUMN[ask.sort], sorted = [...all].sort((a, b) => (of(a) < of(b) ? -1 : of(a) > of(b) ? 1 : a.n - b.n));
    if (ask.down === true || ask.down === 'true' || ask.down === '1') sorted.reverse();
    const at = ask.next ? sorted.findIndex((p) => p.n === Number(ask.next)) + 1 : 0, page = sorted.slice(at, at + PAGE), more = sorted.length > at + PAGE;
    return { v, last, rows: page.map(row), more, next: more ? String(page.at(-1).n) : null };
  }
  const up = ask.after !== undefined || ask.thread !== undefined, within = all
    .filter((p) => (!ask.before || p.n < Number(ask.before)) && (ask.after === undefined || p.n > Number(ask.after))).sort((a, b) => a.n - b.n);
  const page = up ? within.slice(0, PAGE) : within.slice(-PAGE);
  return { v, last, rows: page.map(row), more: within.length > PAGE, ...(!up && !ask.before && { gone: goneOf(id) }) };
}

/** Every message that this person finds in the list, the oldest first. */
const found = (id) => posts[id].filter((p) => p.state !== 'refused' || p.from.id === ME).map((p) => shown(p, abouts[id])).filter(Boolean).sort((a, b) => a.n - b.n).map(row);
function talks(id, ask) {
  const groups = Map.groupBy(found(id), (p) => p.thread), down = String(ask.down) !== 'false', newest = (all) => all.at(-1).n;
  const all = [...groups.values()].sort((a, b) => (down ? newest(b) - newest(a) : newest(a) - newest(b))).filter((g) => !ask.next || (down ? newest(g) < Number(ask.next) : newest(g) > Number(ask.next)));
  const page = all.slice(0, 30), more = all.length > 30, { v, last } = list(id, {});
  return { v, last, more, next: more ? String(newest(page.at(-1))) : null, ...(!ask.next && { gone: goneOf(id) }), rows: page.map(([topic, ...rest]) => {
    const late = rest.reverse(); return { topic, last: late.slice(0, 3), answers: late.length, newest: late.slice(0, 50).map((p) => p.n) }; }) };
}
/** Whom and which discussions the letters name, as the board says it. */
/** The announcements of a conference, the newest first. A walk puts its own there with `announce`. */
const notices = {}; let pressed = 0;
export const announce = (id, subject, body, minutes, unread = true) => { (notices[id] ??= []).unshift({ n: ++pressed, subject, body, from: { id: ME, name: 'Anna Wells' }, at: NOW - minutes * 60_000, unread }); return pressed; };
export const withdraw = (id, n) => { notices[id] = (notices[id] ?? []).filter((one) => one.n !== n); };
function noticesOf(id, method, n, input) {
  if (n === 'read') { for (const one of notices[id] ?? []) if (input.n.includes(one.n)) one.unread = false; return { ok: true }; }
  if (method === 'POST') announce(id, input.subject, input.body, 0, false);
  if (method === 'DELETE') withdraw(id, Number(n));
  return { v: versions[id] ?? 1, rows: notices[id] ?? [] };
}
function findOf(id, q) {
  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(), title = (p) => p.subject.replace(/^(Re(\(\d+\))?: )+/, ''), letters = plain(q);
  const hit = (text) => plain(text).split(/[^\p{L}\p{N}]+/u).some((_, i, all) => all.slice(i).join(' ').startsWith(letters)), live = found(id).filter((p) => p.state === 'live').reverse();
  const people = new Map(live.filter((p) => p.from.id && hit(p.from.name)).map((p) => [p.from.id, p.from])), subjects = new Map(live.filter((p) => hit(title(p))).map((p) => [p.thread, title(p)]));
  return { people: [...people.values()].slice(0, 6).map((who) => ({ who, count: live.filter((p) => p.from.id === who.id).length })),
    subjects: [...subjects].slice(0, 6).map(([thread, subject]) => ({ thread, subject, count: live.filter((p) => p.thread === thread).length })) };
}
function answersOf(id, thread, before) {
  const all = found(id).filter((p) => p.thread === thread).slice(1).filter((p) => p.n < before).reverse();
  return { rows: all.slice(0, 20), more: all.length > 20 };
}
function aboveOf(id, post, a) {
  const all = [];
  for (let at = post.parent; at !== null;) { const one = posts[id].find((p) => p.n === at); if (!one) break; const got = shown(one, a); if (got && !(got.state === 'pending' && !whole(one, a))) all.push(got); at = one.parent; }
  return { post, above: all.slice(0, 10), more: all.length > 10 };
}

const people = [mara, jon, jo, petra].map((p) => ({ kind: 'person', ...p, hint: 'Halifax' }));
/** The page is read with no account. */
export const how = { visitor: process.argv.includes('--visitor') };

export default (method, path, input = {}) => {
  const door = `${method} ${path}`, [, id, act, n, up] = /^\/api\/conferences\/([^/]+)(?:\/(\w+)(?:\/(\d+|read)(\/above)?)?)?$/.exec(path) ?? [], a = abouts[id];
  // The places of the windows and the marks are saved at their own time, in the middle of anything.
  if (method !== 'GET' && !/^\/api\/desk\/(layout|marks)$/.test(path)) seen.push([door, input]);
  if (method !== 'GET' && /^\/api\/(conferences|drafts)/.test(path) && next.length) { const [status, body] = next.shift(); if (status) return { status, body }; }
  if (door === 'GET /api/desk/board') return { ...tree(), conferences: Object.values(abouts).filter((c) => !c.hidden).map(({ id: one, name, parent, about, icon, kind, open, last, at,
    order }) => ({ id: one, name, parent, about, icon, kind, open, last, at, order })) };
  if (door === 'GET /api/desk' && !how.visitor) return { ...firstDesk(),
    seats: Object.values(abouts).filter((c) => c.hidden && c.role !== 'none').map((c) => ({ conference: c.id, name: c.name, parent: c.parent, last: c.last })) };
  if (door === 'GET /api/address') return { rows: people.filter((p) => p.name.toLowerCase().includes(String(input.q).toLowerCase())), next: null };
  if (door === 'POST /api/drafts/answer') return { ...DRAFT, parent: input.parent };
  if (path === `/api/drafts/${DRAFT.id}`) return method === 'GET' ? DRAFT : method === 'PUT' ? { ...DRAFT, rev: 2 } : { ok: true };
  // The page gives its own number to a message that is new.
  const fresh = /^\/api\/drafts\/([^/]+)$/.exec(path)?.[1];
  if (fresh && method === 'PUT') { written.set(fresh, input); return { ...DRAFT, ...input, id: fresh, rev: input.rev + 1 }; }
  if (fresh && method !== 'GET') return { ok: true };
  // A reply that leaves stands in its conference. The same one sent again is the same message.
  const leaves = /^\/api\/drafts\/([^/]+)\/send$/.exec(path)?.[1], text = written.get(leaves);
  if (text) { const to = text.parent.conference; written.set(leaves, null); add(to, posts[to].reduce((most, p) => Math.max(most, p.n), 0) + 1, anna, text.subject, 0, { parent: text.parent.n, body: text.body }); }
  if (leaves && written.has(leaves)) return { id: `l-${leaves}`, at: NOW, state: 'sent' };
  if (door === 'POST /api/conferences') {
    const made = `c-made${++inside}`;
    if (Object.values(abouts).some((c) => c.parent === input.parent && c.name === input.name)) return no(409, 'CHANGED', { why: 'taken' });
    abouts[made] = { id: made, name: input.name, about: input.about, parent: input.parent, icon: 'board', kind: input.kind ?? 'talk', open: !input.hidden, last: 0, at: NOW, order: 50 + inside,
      hidden: input.hidden, supervised: input.supervised, role: 'controller', everyone: 'contributor', visitors: 'none', made: NOW, by: anna };
    posts[made] = []; rights[made] = [{ who: anna, role: 'controller', at: NOW }];
    return view(made);
  }
  if (!id) return undefined;
  if (!a || view(id, how.visitor).role === 'none') return no(404, 'NOT_FOUND');
  if (method === 'GET' && !act) return view(id, how.visitor);
  if (method === 'PUT' && !act) { Object.assign(a, input); if (a.hidden) a.visitors = 'none'; moved(id); return view(id); }
  if (method === 'DELETE' && !act) { const within = Object.values(abouts).filter((c) => c.parent === id).length; if (input.sure) delete abouts[id]; return { inside: within, done: input.sure === true }; }
  if (act === 'posts' && !n) return list(id, input);
  if (act === 'posts') { const one = posts[id].find((p) => p.n === Number(n)), got = one && shown(one, a);
    return !got || !view(id, how.visitor).can.read || (got.state === 'pending' && !whole(one, a)) ? no(404, 'NOT_FOUND') : up ? aboveOf(id, got, a) : got; }
  if (act === 'find') return findOf(id, input.q ?? '');
  if (act === 'announcements') return noticesOf(id, method, n, input);
  if (act === 'talks') return n ? answersOf(id, Number(n), Number(input.before)) : talks(id, input);
  if (act === 'rights') {
    if (method === 'PUT') {
      const who = [anna, ...people].find((p) => p.id === input.person) ?? rights[id].find((r) => r.who.id === input.person)?.who, was = rights[id].find((r) => r.who.id === input.person)?.role;
      // Everybody may give up their own place in a private conference. The last controller stays.
      if (!view(id).can.rights && !(a.hidden && input.person === ME && input.role === 'none')) return no(403, 'FORBIDDEN');
      if (was === 'controller' && input.role !== 'controller' && rights[id].filter((r) => r.role === 'controller').length === 1) return no(409, 'CHANGED', { why: 'kept' });
      if (a.hidden && input.person === ME) a.role = input.role === 'away' ? 'none' : input.role;
      rights[id] = rights[id].filter((r) => r.who.id !== input.person);
      // « none » is a line that stays, and « away » takes the line off.
      if (input.role !== 'away' && (input.role === 'none' || input.role !== a.everyone)) rights[id].unshift({ who: { id: who.id, name: who.name }, role: input.role, at: NOW });
    }
    if (!view(id).can.rights) return { rows: [], next: null };
    // As the board does: 500 at a time, and the key is the place of the last one.
    const at = method === 'GET' && input.next ? rights[id].findIndex((r) => `${r.at}.${r.who.id}` === input.next) + 1 : 0, page = rights[id].slice(at, at + 500), last = page.at(-1);
    return { rows: page, next: rights[id].length > at + 500 ? `${last.at}.${last.who.id}` : null };
  }
  const one = posts[id].find((p) => p.n === input.n);
  if (!one) return no(404, 'NOT_FOUND');
  if (act === 'decide') { one.state = input.yes ? 'live' : 'refused'; if (input.why) one.why = input.why; }
  // As the board does: somebody else's message is removed with a reason.
  if (act === 'remove' && one.from.id !== ME && !input.why) return no(400, 'BAD_REQUEST', { why: 'empty' });
  if (act === 'remove') { one.state = 'removed'; if (input.why) one.why = input.why; }
  if (act === 'restore') { one.state = a.supervised ? 'pending' : 'live'; delete one.why; }
  moved(id);
  return { ok: true };
};
