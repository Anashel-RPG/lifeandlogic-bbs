// follows: simple, proof
// The MailBox of the stage: invented people and letters, and a small board that remembers what is done while the page is open.
import { createHash } from 'node:crypto';
import { ME, NOW, PEOPLE, desk as firstDesk, hello } from '../../tools/stage/world.mjs';

const { anna, mara, jon } = PEOPLE, MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const jo = { id: 'p_jopark0000000000000000000000000', name: 'Jo Park' }, lea = { id: 'p_leaklein000000000000000000000000', name: 'Lea Klein' };
/** Two people with one name: nobody is chosen for the person who writes. */
export const twins = [{ id: 'p_jonbell2000000000000000000000000', name: 'Jon Bell' }];
const board = { id: 'board', name: 'Life and Logic BBS' }, person = ({ id, name }) => ({ kind: 'person', id, name });
const harbour = { kind: 'conference', id: 'c-harbour', name: 'Harbour Watch' };
const PLACES = [harbour, { kind: 'conference', id: 'c-news', name: 'News' }, { kind: 'conference', id: 'c-buoys', name: 'Buoys and lights' }];

/** Everything that this board holds. The scripts read it and change it. */
export const mail = { letters: [], drafts: new Map(), sent: new Set(), folders: [], histories: {}, deleted: new Set(), marked: [], lost: new Set(), me: null };
/** Every question heard, in order. */
export const seen = [];
/** What the next writes hear, one each: { status, error, ... }. `slow`: how long each answer waits. */
export const next = [], pace = { slow: 0, page: 30, file: 0, refuse: '', search: 0, hold: null };
/** Every answer that `match` finds waits until what this gives is called. */
export const hold = (match) => { let go; pace.hold = { match, wait: new Promise((ok) => { go = ok; }), let: () => { pace.hold = null; go(); } }; return pace.hold.let; };
/** The files that arrived or are arriving. */
export const uploads = new Map();

const letter = (id, from, to, subject, body, at, more = {}) => ({ id, way: from.id === ME ? 'out' : 'in', from, to: to.map((a) => (a.kind ? a : person(a))), cc: [], bcc: [], subject, body, at,
  unread: false, attached: [], priority: 'normal', folder: 'mailbox', parent: null, ...more });
const file = (id, name, type, size, where) => ({ id, name, type, size, path: `/files/mail/${where}/${id}`, print: 'a'.repeat(64) });
export function again() {
  mail.letters = [
    letter('l-1', mara, [anna], 'Tonight’s radio check',
      'Can you join the lighthouse net at 8?\n\nWe will test the north aerial first. The tide chart is in the library.\n\nMara', NOW - 78 * MIN, { unread: true }),
    letter('l-2', jon, [anna], 'Tide chart • December', 'The revised chart is in the file library.', NOW - 102 * MIN,
      { unread: true, attached: [file('f-chart', 'tide-chart.png', 'png', 214_016, 'l-2'), file('f-table', 'tide-table.zip', 'zip', 48_128, 'l-2')] }),
    letter('l-3', anna, [jo], 'New dial-in number', 'The new directory is ready.', NOW - 9 * HOUR - 6 * HOUR),
    letter('l-4', lea, [anna, jon], 'Re: Weather reports', '> What do you see from the pier?\n\nA light wind from the southeast.', NOW - 17 * HOUR,
      { cc: [harbour], parent: { kind: 'letter', id: 'l-3' } }),
    letter('l-5', board, [anna], 'Welcome to Life and Logic', 'Double-click Conferences to find the discussion groups.', NOW - 2 * DAY),
    letter('l-6', mara, [anna], 'Old plan of the pier', 'For your records.', NOW - 9 * DAY, { folder: 'd-pier', priority: 'urgent' }),
    letter('l-7', jon, [anna], 'A letter that was thrown away', 'Nothing to keep here.', NOW - 3 * DAY, { folder: 'trash', gone: NOW + 27 * DAY }),
  ];
  mail.drafts = new Map(); mail.sent = new Set(); mail.deleted = new Set(); mail.histories = {}; mail.marked = []; mail.lost = new Set(); mail.me = null;
  mail.folders = [{ id: 'd-pier', name: 'The pier', parent: null }];
  mail.layouts = {}; mail.strays = []; seen.length = 0; next.length = 0; pace.slow = 0; pace.page = 30; pace.file = 0; pace.refuse = ''; pace.search = 0;
}
const post = { n: 41, from: jon, subject: 'Missing red buoy', at: NOW - HOUR, size: 1_100, files: 0, state: 'live', thread: 41, parent: null, depth: 0,
  body: 'It broke loose last night.', attached: [] };
/** A letter that answers this post, so that its window opens from MailBox. */
export const aboutPost = () => { mail.letters.push(letter('l-post', jon, [anna], 'Re: Missing red buoy', 'I wrote it in the conference.', NOW - 2 * HOUR,
  { parent: { kind: 'post', conference: 'c-harbour', n: 41 } })); };
/** A long MailBox, for a list that comes page after page. */
export function many(n) {
  for (let i = 0; i < n; i++) mail.letters.push(letter(`m-${i}`, i % 2 ? mara : jo, [anna], `Watch report ${String(i).padStart(3, '0')}`,
    'Nothing to report.'.repeat(1 + (i * 7) % 40), NOW - 3 * DAY - i * HOUR));
}
again();

const size = (r) => 420 + r.body.length * 3 + r.attached.reduce((n, f) => n + f.size, 0), refused = (status, error, more = {}) => ({ status, body: { error, ...more } });
const line = (r) => ({ id: r.id, way: r.way, who: r.way === 'in' ? r.from.name : r.to.map((a) => a.name).join(', '), subject: r.subject, at: r.at, size: size(r), unread: r.unread,
  files: r.attached.length,
  priority: r.priority, folder: r.folder, ...(r.gone ? { gone: r.gone } : {}), ...(r.leaves !== undefined ? { leaves: r.leaves } : {}) });
const viewOf = (d) => ({ ...d, attached: d.files.map((id) => ({ ...file(id, `${id}.txt`, 'txt', 1_200, d.id), ready: uploads.get(id)?.state !== 'open' })) });
const draftLine = (d) => ({ id: d.id, way: 'draft', who: [...d.to, ...d.cc, ...d.bcc].map((a) => a.name).join(', '), subject: d.subject, at: d.at, size: d.body.length,
  unread: false, files: d.files.length,
  priority: d.priority, folder: d.folder ?? 'mailbox' });
const unread = () => mail.letters.filter((r) => r.unread && r.folder === 'mailbox').length;
const folded = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const rowsOf = ({ folder = 'mailbox', sort, down }) => {
  const rows = [...[...mail.drafts.values()].map(draftLine), ...mail.letters.map(line)].filter((r) => r.folder === folder), way = down === 'true' || down === true ? -1 : 1;
  return rows.sort((a, b) => (sort ? way * (typeof a[sort] === 'number' ? a[sort] - b[sort] : folded(a[sort]).localeCompare(folded(b[sort]), 'en', { numeric: true })) : 0) || b.at - a.at);
};
const count = (id) => rowsOf({ folder: id }).length + mail.folders.filter((f) => f.parent === id).length;
const folderOf = (f) => ({ ...f, count: count(f.id), unread: mail.letters.filter((r) => r.folder === f.id && r.unread).length });
const histories = (r) => mail.histories[r.id] ?? [{ act: 'created', who: r.from, at: r.at - 4 * MIN }, { act: 'sent', who: r.from, at: r.at }, { act: 'delivered', who: anna, at: r.at + 1_000 },
  ...(r.unread ? [] : [{ act: 'read', who: r.way === 'out' ? jo : anna, at: r.at + 40 * MIN }])];

const upOf = (u) => ({ id: u.id, name: u.name, size: u.size, part: 8 << 20, have: u.here ? [1] : [], state: u.state, ...(u.why ? { why: u.why } : {}),
  ...(u.state === 'ready' ? { file: { ...file(u.id, u.name, 'txt', u.size, 'draft'), print: createHash('sha256').update(u.bytes).digest('hex') } } : {}) });
async function fileDoor(method, id, act, input) {
  if (!id) { if (!uploads.has(input.id)) uploads.set(input.id, { ...input, state: 'open', here: false }); return upOf(uploads.get(input.id)); }
  const u = uploads.get(id);
  if (!u) return refused(404, 'NOT_FOUND');
  if (method === 'DELETE') { uploads.delete(id); return { ok: true }; }
  if (act === 'parts') { await pace.file; u.here = true; u.bytes = input; }
  if (act === 'finish') { u.state = pace.refuse ? 'refused' : 'ready'; if (pace.refuse) u.why = pace.refuse; }
  return upOf(u);
}
/** The doors of the MailBox. Anything else is answered by the world of the stage. */
function answered(method, path, input = {}) {
  const door = `${method} ${path}`, part = path.split('/'), own = mail.letters.find((r) => r.id === part[3]);
  if (door === 'GET /api/desk') { const d = firstDesk(); return { ...d, layouts: { ...d.layouts, ...mail.layouts }, mail: { unread: unread() } }; }
  if (door === 'PUT /api/desk/layout') { mail.layouts[input.key] = input.layout; return { ok: true }; }
  // The Desktop stands behind a window that is opened by its address.
  if (door === 'GET /api/conferences/c-news/posts') return { rows: [], next: null, v: 1 };
  // One post that is not read yet. Its history has the reading once the mark of the page is here.
  if (method === 'GET' && path.startsWith('/api/people/')) { const who = [anna, mara, jon, jo, lea, ...twins].find((p) => p.id === part[3]);
    return who ? { ...who, location: '', about: '', picture: null, since: NOW - 90 * DAY, online: null, chat: false, blocked: false } : refused(404, 'NOT_FOUND'); }
  if (door === 'GET /api/hello' && mail.me) { const h = hello(); return { ...h, me: { ...h.me, ...mail.me } }; }
  if (door === 'GET /api/conferences/c-harbour/posts/41') return post;
  if (door === 'POST /api/desk/marks') { if (input.conference === 'c-harbour') mail.marked.push(...input.read ?? []); return { ok: true }; }
  if (door === 'GET /api/conferences/c-harbour/posts/41/history') return { rows: [{ act: 'created', who: jon, at: post.at }, { act: 'sent', who: jon, at: post.at },
    ...(mail.marked.includes(41) ? [{ act: 'read', who: anna, at: NOW }] : [])], next: null };
  if (door === 'GET /api/address') {
    const q = folded(input.q ?? '');
    return { rows: [...[mara, jon, jo, lea, ...twins].map((p) => ({ ...person(p), hint: p === twins[0] ? 'Lighthouse keeper' : p === jon ? 'Radio club' : '' })),
      ...PLACES.map((p) => ({ ...p, hint: '' }))]
      .filter((a) => folded(a.name).split(' ').some((w) => w.startsWith(q)) || folded(a.name).startsWith(q)), next: null };
  }
  if (door === 'GET /api/mail/folders') return { rows: [...mail.folders.map(folderOf), { id: 'trash', name: 'Trash', parent: null, count: count('trash'), unread: 0 }], next: null };
  if (door === 'POST /api/mail/folders') { const made = { id: `d-${mail.folders.length + 1}`, name: input.name, parent: input.parent }; mail.folders.push(made); return folderOf(made); }
  if (method === 'PUT' && path.startsWith('/api/mail/folders/')) { const f = mail.folders.find((x) => x.id === part[4]); if (!f) return refused(404, 'NOT_FOUND');
    f.name = input.name; return folderOf(f); }
  if (method === 'DELETE' && path.startsWith('/api/mail/folders/')) {
    const f = mail.folders.find((x) => x.id === part[4]), inside = f ? count(f.id) : 0;
    if (!f) return refused(404, 'NOT_FOUND');
    if (inside && !input?.sure) return { inside, done: false };
    f.parent = 'trash';
    return { inside, done: true };
  }
  if (door === 'POST /api/mail/move' || door === 'POST /api/mail/delete' || door === 'POST /api/mail/restore') {
    const to = part[3] === 'move' ? input.folder : part[3] === 'delete' ? 'trash' : 'mailbox';
    for (const id of input.ids) {
      const r = mail.letters.find((x) => x.id === id) ?? mail.drafts.get(id), f = mail.folders.find((x) => x.id === id);
      if (r) { r.folder = to; if (to === 'trash') r.gone = NOW + 30 * DAY; else delete r.gone; }
      if (f) f.parent = to === 'mailbox' ? null : to;
    }
    return { ok: true };
  }
  if (door === 'GET /api/mail') {
    if (mail.lost.has(input.folder)) return refused(404, 'NOT_FOUND');
    const rows = rowsOf(input), from = Number(input.next ?? 0);
    return { rows: rows.slice(from, from + pace.page), next: from + pace.page < rows.length ? String(from + pace.page) : null };
  }
  if (door === 'GET /api/drafts') return { rows: [...mail.drafts.values()].map(viewOf), next: null };
  if (door === 'POST /api/drafts/answer') return draftFor(input);
  if (path.startsWith('/api/drafts/')) return draftDoor(method, part[3], part[4], input);
  if (path === '/api/files' && method === 'GET') return { used: 0, most: 1 << 30, each: 200 << 20, types: ['png', 'jpeg', 'gif', 'webp', 'mp3', 'wav', 'mp4', 'pdf', 'zip', 'txt'] };
  if (path.startsWith('/api/files')) return fileDoor(method, part[3], part[4], input);
  if (path.startsWith('/api/mail/')) {
    if (!own) return refused(404, 'NOT_FOUND');
    if (method === 'GET' && !part[4]) return { ...own, ...line(own) };
    if (part[4] === 'read') { own.unread = !input.read; return { ok: true }; }
    if (part[4] === 'history') return { rows: histories(own), next: null };
    if (part[4] === 'unsend') {
      const rows = own.to.map((who, i) => ({ who, result: i ? 'kept' : 'gone' }));
      mail.histories[own.id] = [...histories(own), { act: 'unsent', who: anna, at: NOW }];
      return { rows, next: null };
    }
  }
  return undefined;
}
function draftFor({ parent, to, quote }) {
  const r = mail.letters.find((x) => x.id === parent.id);
  if (!r) return refused(404, 'NOT_FOUND');
  const said = `${r.from.name} wrote:\n${r.body.split('\n').map((l) => `> ${l}`).join('\n')}\n\n`, forward = to === 'forward';
  const d = { id: `d${crypto.randomUUID().replaceAll('-', '')}`, rev: 1, to: forward ? [] : to === 'all' ? [person(r.from), ...r.to.filter((a) => a.id !== ME)] : [person(r.from)],
    cc: to === 'all' ? r.cc : [],
    bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: `${forward ? 'Fwd' : 'Re'}: ${r.subject.replace(/^Re: /, '')}`, body: quote || forward ? said : '', files: [], parent,
      priority: 'normal', at: NOW };
  mail.drafts.set(d.id, d);
  return viewOf(d);
}
function draftDoor(method, id, act, input) {
  const d = mail.drafts.get(id);
  if (act === 'send') {
    if (mail.sent.has(id)) return { id: `l-${id}`, at: NOW, state: 'sent' };
    if (!d) return refused(404, 'NOT_FOUND');
    if (d.rev !== input.rev) return refused(409, 'CHANGED');
    if (d.files.some((f) => uploads.has(f) && uploads.get(f).state !== 'ready')) return { id: `l-${id}`, at: NOW, state: 'waiting' };
    mail.sent.add(id); mail.drafts.delete(id);
    mail.letters.unshift(letter(`l-${id}`, anna, d.to, d.subject, d.body, NOW, { cc: d.cc, bcc: d.bcc, priority: d.priority, parent: d.parent, attached: viewOf(d).attached }));
    return { id: `l-${id}`, at: NOW, state: 'sent' };
  }
  if (method === 'GET') { if (!d) mail.strays.push(id); return d ? viewOf(d) : refused(404, 'NOT_FOUND'); }
  if (method === 'DELETE') { mail.drafts.delete(id); mail.deleted.add(id); return { ok: true }; }
  if (mail.sent.has(id) || mail.deleted.has(id)) return refused(409, 'CHANGED', { why: 'closed' });
  // A lost answer: the same text with the number that it had is not another text.
  if (input.rev !== (d?.rev ?? 0)) return refused(409, 'CHANGED', { rev: d?.rev ?? 0 });
  const rev = input.rev + 1;
  mail.drafts.set(id, { ...input, rev });
  return { rev };
}

export default async function answer(method, path, input) {
  seen.push({ method, path, input });
  if (path === '/api/address' && pace.search) await new Promise((ok) => { setTimeout(ok, pace.search); });
  if (pace.hold?.match(method, path)) await pace.hold.wait;
  if (path.startsWith('/api/') && pace.slow) await new Promise((ok) => { setTimeout(ok, pace.slow); });
  if (method !== 'GET' && /^\/api\/(mail|drafts)/.test(path) && next.length) { const { status, ...body } = next.shift(); return { status, body }; }
  return answered(method, path, input);
}
