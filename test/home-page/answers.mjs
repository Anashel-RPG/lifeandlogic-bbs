// follows: proof, simple
// What the board answers to the windows of a member's BBS while somebody looks at them alone. All of it is invented. It keeps what the person does, as the board would.
import { createHash } from 'node:crypto';
import { desk, NOW, PEOPLE, talksOf } from '../../tools/stage/world.mjs';
import others, { kept, reset as resetDesk } from '../desk-page/answers.mjs';

const HOUR = 3_600_000, ME = PEOPLE.anna, no = (status, error, why) => ({ status, body: { error, ...(why ? { why } : {}) } });
const CAN = { list: true, read: true, download: true, post: true, approve: true, remove: true, rights: true };
let all = [], mine = null, posts = {}, dress = null, count = 0, me = ME;
const post = (n, from, subject, hours, folder = null) => ({ n, from, subject, at: NOW - hours * HOUR, size: 900 + 210 * n, files: 0, state: 'live', thread: n, parent: null, depth: 0, folder });
/** One BBS: `role` of this person in it, `asked` when their request waits. */
export const bbs = (id, name, more = {}) => ({
  id, name, about: 'Everything about small boats, tide tables and the people who keep them.', icon: 'harbour', entry: 'open', theme: 'harbour', art: 'icon', by: PEOPLE.jon, role: 'none', asked: false, folders: [], asks: [],
  everybody: [], ...more,
});
/** The picture of a welcome, as the card of the BBS gives it. */
export const pictureOf = (id, file) => ({ id: file, name: 'welcome.jpg', type: 'jpg', size: 180_000, path: `/files/c/${id}/0/${file}` });
/** What the owner announced: the newest first. */
export const NOTICES = [{ n: 2, subject: 'Radio night on Friday', body: 'We listen to the north bank at nine.\nBring your own headphones.', from: PEOPLE.mara, at: NOW - 3 * HOUR, unread: true },
  { n: 1, subject: 'The library is open', body: 'Eleven manuals are in it.', from: PEOPLE.mara, at: NOW - 90 * HOUR, unread: false }];
export const FOLDERS = [{ id: 'f-radios', name: 'Radios', icon: 'audio', parent: null }, { id: 'f-maps', name: 'Maps and Charts', icon: 'image', parent: null },
  { id: 'f-log', name: 'Logbook', icon: 'log', parent: null }, { id: 'f-valves', name: 'Valves', icon: 'tools', parent: 'f-radios' }];
export const POSTS = [post(1, PEOPLE.mara, 'Welcome aboard', 70), post(2, PEOPLE.jon, 'Which aerial for the attic?', 30, 'f-radios'), post(3, PEOPLE.mara, 'Tide table for January', 6), post(4, PEOPLE.jon, 'Chart of the north bank', 3, 'f-maps')];
export function reset({ homes = [], own = null, notes = {}, board = null, who = ME, ...more } = {}) { resetDesk(more); all = homes; mine = own; posts = notes; dress = board; me = who; count = 0; files.clear(); }
export const now = () => ({ all, mine, dress, ...kept() });

const isIn = (one) => one.role !== 'none', runs = (one) => one.role === 'controller', cardOf = ({ entry, theme, art, by, picture, made, members, portal }) => ({ entry, theme, art, by, ...(made && { made, members }), ...(portal && { portal }), ...(picture && { picture }) }), lastOf = (id) => Math.max(0, ...(posts[id] ?? []).map((p) => p.n));
const lastIn = (id, folder) => Math.max(0, ...(posts[id] ?? []).filter((p) => p.folder === folder).map((p) => p.n));
const branch = (one) => ({ id: one.id, name: one.name, parent: null, about: one.about, icon: one.icon, kind: 'home', open: one.entry === 'open', last: one.entry === 'open' ? lastOf(one.id) : 0, at: 0, order: 50, home: cardOf(one) });
const viewOf = (one) => ({
  ...branch(one), last: lastOf(one.id), hidden: one.entry !== 'open', supervised: false, role: isIn(one) ? one.role : 'reader', everyone: 'reader', visitors: 'none', count: (posts[one.id] ?? []).length, pending: 0, made: NOW - 90 * HOUR, by: one.by,
  can: isIn(one) ? { ...CAN, approve: runs(one), remove: runs(one), rights: runs(one) } : { ...CAN, post: false, approve: false, remove: false, rights: false },
  home: { ...cardOf(one), front: lastIn(one.id, null), folders: one.folders.map((f) => ({ ...f, last: lastIn(one.id, f.id) })), ...(runs(one) && { asks: one.asks.length }) },
});
const shown = () => all.filter((one) => one.entry !== 'invite');

/** One picture in one part: opened, received, closed. What arrived is kept, so that a check can look at it. */
const files = new Map();
function upload(method, path, input) {
  const [, , , id = input?.id, act] = path.split('/'), up = files.get(id) ?? { id, name: input?.name, size: input?.size, part: 8_000_000, have: [], state: 'open' };
  files.set(id, up);
  if (act === 'parts') Object.assign(up, { have: [1], bytes: Buffer.from(input), print: createHash('sha256').update(input).digest('hex') });
  if (act === 'finish') Object.assign(up, up.name.startsWith('broken') ? { state: 'refused', why: 'type' } : { state: 'ready', file: { id, name: up.name, type: 'jpg', size: up.size, print: up.print, path: `/files/own/${id}` } });
  if (method === 'DELETE') { up.gone = true; return { ok: true }; }
  const { bytes, gone, ...said } = up;
  return said;
}
/** The files that this person sent, with what became of them. */
export const sentFiles = () => [...files.values()];

export default (method, path, input, base) => {
  if (path.startsWith('/api/files')) return upload(method, path, input);
  const door = `${method} ${path}`, [, what, id, act, more] = path.split('/').slice(1), one = all.find((c) => c.id === id);
  if (door === 'GET /api/desk') {
    const closed = all.filter((c) => c.entry !== 'open' && isIn(c));
    return { ...others(method, path, input), home: mine, homes: all.filter(isIn).map((c) => ({ id: c.id, runs: runs(c) })),
      seats: [...(desk({}).seats ?? []), ...closed.map((c) => ({ conference: c.id, name: c.name, parent: null, last: lastOf(c.id), card: { about: c.about, icon: c.icon, home: cardOf(c) } }))] };
  }
  if (door === 'GET /api/desk/board') { const tree = base(); return { ...tree, conferences: [...tree.conferences, ...shown().map(branch)], ...(dress && { dress }) }; }
  if (door === 'PUT /api/ops/dress') return (dress = input);
  if (door === 'POST /api/homes') {
    if (mine) return viewOf(all.find((c) => c.id === mine));
    if (/life and logic|harbour board/i.test(input.name)) return no(400, 'BAD_REQUEST', 'taken');
    const made = bbs('c-mine', input.name, { ...input, by: me, role: 'controller' });
    all = [...all, made]; mine = made.id;
    return viewOf(made);
  }
  if (what === 'homes' && one) {
    if (method === 'GET' && !act) return one.entry === 'invite' && !isIn(one) ? no(404, 'NOT_FOUND') : { id, name: one.name, about: one.about, icon: one.icon, home: cardOf(one), state: isIn(one) ? 'in' : one.asked ? 'asked' : 'out' };
    if (act === 'join') { if (method === 'DELETE') one.asked = false; else if (one.entry === 'open') one.role = 'contributor'; else one.asked = true; return method === 'DELETE' ? { ok: true } : { state: isIn(one) ? 'in' : 'asked' }; }
    if (act === 'asks') { if (method === 'POST') { if (!one.asks.some((a) => a.who.id === input.person)) return no(409, 'CHANGED'); one.asks = one.asks.filter((a) => a.who.id !== input.person); } return { rows: one.asks }; }
    if (act === 'dress') { const { picture, ...rest } = input; Object.assign(one, rest, picture !== undefined && { picture: picture && pictureOf(id, picture) }); return viewOf(one); }
    if (act === 'folders' && method === 'DELETE') {
      const gone = one.folders.find((f) => f.id === more);
      one.folders = one.folders.filter((f) => f !== gone).map((f) => (f.parent === more ? { ...f, parent: gone.parent } : f));
      for (const p of posts[id] ?? []) if (p.folder === more) p.folder = gone.parent;
      return viewOf(one);
    }
    if (act === 'folders') {
      const { before, parent, ...rest } = input, at = one.folders.findIndex((f) => f.id === input.id), put = parent === undefined ? {} : { parent: parent === 'front' ? null : parent };
      const next = at < 0 ? { id: `f-new${++count}`, icon: 'folder', parent: null, ...rest, ...put } : { ...one.folders[at], ...rest, ...put }, left = one.folders.filter((_, i) => i !== at);
      const to = before && before !== 'last' ? left.findIndex((f) => f.id === before) : at < 0 || before === 'last' ? left.length : at;
      one.folders = [...left.slice(0, to), next, ...left.slice(to)];
      return viewOf(one);
    }
  }
  if (what === 'conferences' && one) {
    if (one.entry !== 'open' && !isIn(one)) return no(404, 'NOT_FOUND');
    if (method === 'GET' && !act) return viewOf(one);
    if (method === 'PUT' && !act) { Object.assign(one, input); if (input.entry === 'open') one.asks = []; return viewOf(one); }
    if (method === 'DELETE' && !act) { if (!input?.sure) return { inside: 0 }; all = all.filter((c) => c !== one); if (mine === id) mine = null; return { inside: 0, done: true }; }
    if (act === 'announcements') {
      if (method === 'POST' && more === 'read') { one.notices = (one.notices ?? []).map((n) => (input.n.includes(n.n) ? { ...n, unread: false } : n)); return { ok: true }; }
      if (method === 'POST') one.notices = [{ n: (one.notices?.[0]?.n ?? 0) + 1, subject: input.subject, body: input.body, from: me, at: NOW, unread: false }, ...(one.notices ?? [])];
      return { rows: one.notices ?? [] };
    }
    if (act === 'talks' && !more) return talksOf({ v: 1, last: lastOf(id), rows: (posts[id] ?? []).filter((p) => !input?.folder || (p.folder ?? 'front') === input.folder) }, String(input?.down) !== 'false');
    if (act === 'posts' && more && method === 'GET') { const it = (posts[id] ?? []).find((p) => p.n === Number(more)); if (it?.body) return { ...it, attached: [] }; }
    if (act === 'posts' && !more) { const rows = (posts[id] ?? []).filter((p) => !input?.folder || (p.folder ?? 'front') === input.folder); return { v: 1, last: lastOf(id), rows: input?.after ? rows.filter((p) => p.n > Number(input.after)) : rows, more: false }; }
    if (act === 'rights' && method === 'PUT') { one.role = input.role; return { ok: true }; }
    if (act === 'rights') return { rows: [{ who: one.by, role: 'controller' }, { who: PEOPLE.jon, role: 'contributor' }], next: null };
  }
  return others(method, path, input);
};
