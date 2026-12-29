// follows: simple, proof
// The board of the stage for the files: a library, uploads that arrive by parts, and what was asked of it.
import { createHash } from 'node:crypto';
import { NOW, PEOPLE, tree } from '../../tools/stage/world.mjs';
import { png, text, wav, zip } from './media.mjs';

const { mara, jon, anna } = PEOPLE, MB = 1024 * 1024, HOUR = 3_600_000;
const print = (b) => createHash('sha256').update(b).digest('hex');
/** The bytes of each file, by its number. */
export const bytes = new Map(), uploads = new Map();
const ref = (id, name, type, body, path) => { bytes.set(id, body); return { id, name, type, size: body.length, print: print(body), path }; };
let last = 12;
const row = (n, id, name, type, body, by, about, more = {}) => {
  const file = ref(id, name, type, body, `/files/c/c-files/${n}/${id}`);
  return { n, file, about, by, at: NOW - (20 - n) * HOUR, downloads: 0, pending: false, ...more };
};
export const rows = [
  row(12, 'f-harbour', 'Harbour-at-night.png', 'png', png(), 'Night Desk', ''),
  row(11, 'f-scope', 'Harbour-scope.mp4', 'mp4', Buffer.from('no film'), jon.name, 'Twelve seconds of the scope, with no sound.', { downloads: 4 }),
  row(10, 'f-beacon', 'Beacon-check.wav', 'wav', wav(), mara.name, 'Radio test.'), row(9, 'f-notes', 'Station-notes.txt', 'txt', text, mara.name, ''),
  row(8, 'f-logs', 'Station-logs.zip', 'zip', zip(), 'Night Desk', 'Two files.', { downloads: 1 }),
  row(7, 'f-wait', 'Buoy list.pdf', 'pdf', Buffer.from('%PDF-1.4'), jon.name, 'Waits for a yes.', { pending: true })];
/** What a test changes: the size of a part, the rights, a page of the library, a pause before each part, doors that fail. */
export const at = { part: 5 * MB, can: {}, each: 50, pause: 0, fails: [], hold: null, asked: [], sent: [], refuse: null };
function seen({ id, name, size, parts, state, file, why }) {
  return { id, name, size, part: at.part, have: [...parts.keys()].sort((a, b) => a - b), state, ...(file ? { file } : {}), ...(why ? { why } : {}) };
}
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const TYPES = { png: 'image/png', jpeg: 'image/jpeg', mp4: 'video/mp4', wav: 'audio/wav', txt: 'application/octet-stream' };
const FIRST = [['\x89PNG', 0, 'png'], ['\xff\xd8', 0, 'jpeg'], ['RIFF', 0, 'wav'], ['PK', 0, 'zip'], ['ftyp', 4, 'mp4']];
const typeOf = (b) => FIRST.find(([mark, from]) => b.toString('latin1', from, from + mark.length) === mark)?.[2] ?? (b.includes(60) ? null : 'txt');
const no = (status, error) => ({ status, body: { error } });

export default async (method, path, input) => {
  const door = `${method} ${path}`;
  at.asked.push({ door, input });
  if (at.fails.length && /files|library|drafts/.test(path)) { const f = at.fails.shift(); if (f) return f; }
  // What the page asks for the other areas: nothing is new there.
  if (door === 'GET /api/invitations' || door === 'GET /api/drafts') return { rows: [], next: null };
  if (door === 'GET /api/conferences/c-news/posts') return { v: 1, last: 4, rows: [], more: false };
  if (door === 'GET /api/conferences/c-files') {
    const can = { list: true, read: true, download: true, post: true, approve: true, remove: true, rights: true, ...at.can };
    return { ...tree().conferences.find((c) => c.id === 'c-files'), last, hidden: false, supervised: false, role: 'controller', can,
      everyone: 'contributor', visitors: 'reader', count: rows.length, pending: 1, made: NOW, by: mara };
  }
  const from = Number(input?.next ?? 0), to = from + at.each;
  if (door === 'GET /api/conferences/c-files/library') return { rows: rows.slice(from, to), next: to < rows.length ? String(to) : null };
  if (door === 'POST /api/conferences/c-files/decide') { const i = rows.findIndex((r) => r.n === input.n); rows[i] = { ...rows[i], pending: false }; return { ok: true }; }
  const [, id, act, n] = /^\/api\/files\/([\w-]+)(?:\/(\w+))?(?:\/(\d+))?$/.exec(path) ?? [], up = uploads.get(id);
  if (door === 'POST /api/files') { if (!uploads.has(input.id)) uploads.set(input.id, { ...input, parts: new Map(), state: 'open' }); return seen(uploads.get(input.id)); }
  if (id && !up) return no(404, 'NOT_FOUND');
  if (id && method === 'DELETE') { uploads.delete(id); return { ok: true }; }
  if (id && method === 'GET') return seen(up);
  if (act === 'parts') {
    await wait(at.pause);
    await at.hold?.(Number(n));
    up.parts.set(Number(n), input);
    return seen(up);
  }
  if (act === 'finish') {
    const all = Buffer.concat([...up.parts].sort(([a], [b]) => a - b).map(([, b]) => b)), type = typeOf(all);
    if (!type || at.refuse) return seen(Object.assign(up, { state: 'refused', why: at.refuse ?? 'type' }));
    return seen(Object.assign(up, { state: 'ready', file: ref(id, up.name, type, all, `/files/drafts/mine/${id}`) }));
  }
  const draft = /^\/api\/drafts\/([\w-]+)(\/send)?$/.exec(path);
  if (draft && method === 'GET') {
    const attached = (at.draft?.files ?? []).map((one) => uploads.get(one)).filter(Boolean)
      .map(({ id: one, name, size, state, file: f }) => ({ id: one, name, size, type: 'zip', path: '', print: '', ...f, ready: state === 'ready' }));
    return at.draft?.id === draft[1] ? { ...at.draft, rev: at.draft.rev + 1, attached } : no(404, 'NOT_FOUND');
  }
  if (draft && method === 'PUT') { at.draft = input; return { rev: input.rev + 1 }; }
  if (draft?.[2]) {
    const { files: [file], body, subject } = at.draft, { file: f } = uploads.get(file);
    at.sent.push(at.draft);
    rows.unshift({ n: ++last, file: { ...f, name: subject, path: `/files/c/c-files/${last}/${file}` }, about: body, by: anna.name, at: NOW, downloads: 0, pending: false });
    return { state: 'sent', id: draft[1], at: NOW };
  }
  const file = /^\/files\/.*\/([\w-]+)$/.exec(path)?.[1];
  if (file) {
    const body = bytes.get(file), all = [...rows.map((r) => r.file), ...[...uploads.values()].map((u) => u.file)];
    return body ? { status: 200, body, type: TYPES[all.find((f) => f?.id === file)?.type] ?? 'application/octet-stream' } : no(404, 'NOT_FOUND');
  }
  return undefined;
};
