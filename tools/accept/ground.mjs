// follows: simple, owner
// What a line needs before its story: conferences, posts, letters and files, made through the doors of the board by a person of the test.
import { randomBytes } from 'node:crypto';
import { print, wait } from './ask.mjs';
import { Fault } from './seat.mjs';

export const id = () => randomBytes(10).toString('hex');
/** A word that nobody wrote before: a search or a title finds this run's own thing. */
export const word = (start) => `${start}${randomBytes(4).toString('hex').replace(/\d/g, (d) => 'ghjkmnpqrs'[d])}`;
/** Waits until `act` gives something true. Without a time, thirty seconds: a line that has a time of its own in ACCEPT.md gives it. */
export const until = async (what, act, ms = 30_000, pause = 150) => {
  let last;
  for (const end = Date.now() + ms; ;) {
    try { last = await act(); if (last) return last; } catch (error) { last = error; }
    if (Date.now() > end) throw new Fault(`${what} did not come in ${ms / 1000} s${last instanceof Error ? ` (${last.message})` : ''}`);
    await wait(pause);
  }
};
export const asPerson = (me) => ({ kind: 'person', id: me.id, name: me.name });
export const asConference = (c) => ({ kind: 'conference', id: c.id, name: c.name });

/** Notes a conference that this person made, by a door or on the screen: the end of the run removes it, and the header of the script says how many it makes. */
export function noted(seat, id) { const { made } = seat.place; made.conferences.unshift(id); made.of[id] = seat.who; made.by[seat.who] = (made.by[seat.who] ?? 0) + 1; }
/** A conference made by this person, who controls it. */
export async function conference(seat, name, { about = 'Made by the acceptance run.', parent = null, hidden = false, supervised = false, everyone, visitors } = {}) {
  const made = await seat.ask('POST /api/conferences', {}, { name, about, parent, hidden, supervised });
  noted(seat, made.id);
  if (everyone || visitors) await seat.ask('PUT /api/conferences/:id', { id: made.id }, { ...(everyone ? { everyone } : {}), ...(visitors ? { visitors } : {}) });
  return made;
}
export const draft = (to, subject, body, more = {}) =>
  ({ id: id(), rev: 0, to, cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject, body, files: [], parent: null, priority: 'normal', at: Date.now(), ...more });

/** Saves and sends. A message that the board holds back a moment is waited for, two minutes at most. */
export async function send(seat, it) {
  const { rev } = await seat.ask('PUT /api/drafts/:id', { id: it.id }, it), sent = await seat.ask('POST /api/drafts/:id/send', { id: it.id }, { rev });
  if (sent.state === 'waiting') await wait(Math.min(120_000, Math.max(0, (sent.leaves ?? 0) - seat.letters.now()) + 1000));
  return sent;
}
/** Posts in a conference and gives the row of the post, with its number. */
export async function post(seat, conf, subject, body = `${subject}. A text of the acceptance run.`, more = {}) {
  const { last } = await seat.ask('GET /api/conferences/:id/posts', { id: conf.id }, {}); // an older post can have the same title
  await send(seat, draft([asConference(conf)], subject, body, more));
  return until(`the post « ${subject} »`, async () => { const row = await rowOf(seat, conf.id, subject); return row?.n > last && row; });
}
export const rowOf = async (seat, conference, subject) => (await seat.ask('GET /api/conferences/:id/posts', { id: conference }, {})).rows.findLast((r) => r.subject === subject);
/** Sends a letter by the doors, and waits until the last person of the list has it. */
export async function letter(seat, to, subject, body = `${subject}. A text of the acceptance run.`, more = {}) {
  const people = await Promise.all(to.map(async (s) => asPerson(await s.me()))), sent = await send(seat, draft(people, subject, body, more));
  await Promise.all(to.map((s) => until(`the letter « ${subject} » for ${s.called}`, () => mailOf(s, subject))));
  return sent;
}
export const mailOf = async (seat, subject, way = 'in', folder) => (await seat.ask('GET /api/mail', {}, { folder })).rows.find((r) => r.subject === subject && r.way === way);
export const mailsOf = async (seat, subject, way, folder) =>
  (await seat.ask('GET /api/mail', {}, { folder })).rows.filter((r) => r.subject === subject && (!way || r.way === way));

/** Uploads by the doors, part after part, and gives the file. */
export async function upload(seat, name, bytes) {
  const file = id(); let up = await seat.ask('POST /api/files', {}, { id: file, name, size: bytes.length });
  for (let n = 1, at = 0; at < bytes.length; n++, at += up.part)
    await seat.ask('PUT /api/files/:id/parts/:n', { id: file, n }, undefined,
      { body: bytes.subarray(at, at + up.part), headers: { 'content-type': 'application/octet-stream' }, ms: 120_000 });
  up = await seat.ask('POST /api/files/:id/finish', { id: file }, {});
  return { ...up, id: up.id ?? file, print: print(bytes) };
}
/** Gets a file by its door, with this person's session. */
export const download = (seat, path, headers) => seat.door(`GET ${path}`, {}, undefined, { headers, ms: 120_000 });
export const room = async (seat, name, { hidden = false, invite = [] } = {}) => {
  const made = await seat.ask('POST /api/rooms', {}, { name, about: 'Made by the acceptance run.', hidden, invite }), { rooms, of } = seat.place.made;
  rooms.push(made.id); of[made.id] = seat.who; return made;
};
export const talk = (seat, room_, text) => seat.ask('POST /api/rooms/:id/lines', { id: room_ }, { id: id(), text });
export const role = async (seat, conf, other, given) => seat.ask('PUT /api/conferences/:id/rights', { id: conf.id }, { person: (await other.me()).id, role: given });

// ---- files made on the spot: nothing is stored in the repository
const crcOf = (bytes) => { let c = ~0; for (const b of bytes) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
/** A true PNG of 16 × 16 in one colour, which changes with each call. */
export async function png() {
  const { deflateSync } = await import('node:zlib'), [r, g, b] = randomBytes(3),
    row = Buffer.concat([Buffer.from([0]), ...Array.from({ length: 16 }, () => Buffer.from([r, g, b]))]);
  const part = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]); return Buffer.concat([u32(data.length), body, u32(crcOf(body))]); };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', Buffer.concat([u32(16), u32(16), Buffer.from([8, 2, 0, 0, 0])])),
    part('IDAT', deflateSync(Buffer.concat(Array.from({ length: 16 }, () => row)))), part('IEND', Buffer.alloc(0))]);
}
/** A true ZIP that holds one stored file of `size` random bytes. */
export function zip(size) {
  const name = Buffer.from('sample.bin'), data = randomBytes(size), sum = crcOf(data), le = (n, w) => { const b = Buffer.alloc(w); b.writeUIntLE(n, 0, w); return b; };
  const same = Buffer.concat([le(20, 2), le(0, 2), le(0, 2), le(0, 2), le(33, 2), le(sum, 4), le(size, 4), le(size, 4), le(name.length, 2), le(0, 2)]);
  const head = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), same, name]),
    list = Buffer.concat([Buffer.from('PK\x01\x02', 'latin1'), le(20, 2), same, le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(0, 4), name]);
  return Buffer.concat([head, data, list, Buffer.from('PK\x05\x06', 'latin1'), le(0, 2), le(0, 2), le(1, 2), le(1, 2), le(list.length, 4), le(head.length + size, 4), le(0, 2)]);
}
