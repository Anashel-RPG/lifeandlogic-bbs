// follows: simple, proof
// The rooms of the stage: invented people and lines, and a small room that remembers what is said while the page is open.
import { desk, hello, ME, NOW, PEOPLE, tree } from '../../tools/stage/world.mjs';

const { anna, mara, jon } = PEOPLE, MIN = 60_000;
export const petra = { id: 'p_petralund000000000000000000000000', name: 'Petra Lund' };
const line = (n, who, text, minutes, kind = 'said') => ({ n, id: `l-${n}`, who, text, at: NOW - minutes * MIN, kind });
const view = (id, name, lines, more = {}) => ({ id, name, about: '', hidden: false, here: [anna, jon, mara], lines, last: lines.at(-1)?.n ?? 0, more: false, mine: false, ...more });

export const rooms = {
  'r-public': view('r-public', 'Public Chat', [line(1, mara, 'Has the fog lifted yet?', 6), line(2, jon, 'It is clear to the west. The east pier is still under it.', 5), line(3, anna,
    'I will look from the lighthouse.', 4)]),
  'r-long': view('r-long', 'Night watch', Array.from({ length: 60 }, (_, i) => line(i + 101, i % 3 ? jon : mara, `Line ${i + 101} of the night watch.`, 200 - i)),
    { about: 'Who is up tonight?', more: true, mine: true }),
  'r-petra': view('r-petra', 'Two of us', [line(1, petra, 'Hello Anna.', 9), line(2, petra, 'Are you there?', 8), line(3, anna, 'Yes, good evening.', 2)], { hidden: true, here: [anna, petra] }),
};
export const seen = [];
/** What the next writes hear: a status and its word, for the tests. */
export const next = [];
/** Alone, « Public Chat » stands as in the model. Fresh, the person has no name yet. `asked` counts the lists of invitations that the page asked for. */
export const board = { alone: false, blocked: [], fresh: false, asked: 0 };
let count = 0, invitations = [];
export const invite = (one) => { invitations.push({ id: `i-${++count}`, room: 'r-petra', name: 'Two of us', from: petra, at: NOW, ...one }); return invitations.at(-1); };

export default (method, path, input) => {
  const door = `${method} ${path}`, [, id, act] = /^\/api\/rooms\/([^/]+)(?:\/(\w+))?$/.exec(path) ?? [], room = rooms[id];
  if (method !== 'GET') seen.push([door, input]);
  if (method !== 'GET' && /^\/api\/(rooms|invitations)/.test(path) && next.length) { const [status, body] = next.shift(); if (status) return { status, body }; }
  if (door === 'GET /api/desk/board') return { ...tree(), rooms: board.alone ? tree().rooms : [...tree().rooms, { id: 'r-long', name: 'Night watch', about: 'Who is up tonight?', here: 2 }] };
  if (door === 'GET /api/desk') return { ...desk(), blocked: board.blocked };
  if (door === 'GET /api/rooms') return { rows: board.alone ? [] : [{ id: 'r-petra', name: 'Two of us', about: '', here: 1 }], next: null };
  if (door === 'GET /api/people/online') return { rows: [anna, jon, mara, petra].map((p) => ({ ...p, location: 'Halifax', online: true, chat: p !== petra || !rooms.shy })), next: null };
  if (door === 'GET /api/hello' && board.fresh) { const now = hello(); return { ...now, me: { ...now.me, name: '', standing: 'new' } }; }
  if (door === 'GET /api/invitations') { board.asked += 1; return { rows: invitations, next: null }; }
  if (path.startsWith('/api/invitations/')) { const one = invitations.find((i) => path.endsWith(i.id)); invitations = invitations.filter((i) => i !== one);
    return one ? { room: input.yes ? one.room : null } : { status: 404, body: { error: 'NOT_FOUND' } }; }
  if (door === 'POST /api/rooms') { const made = view(`r-made${++count}`, input.name, [], { hidden: input.hidden, about: input.about ?? '', here: [anna], mine: true });
    rooms[made.id] = made; return made; }
  if (!room) return undefined;
  if (method === 'GET' && !act) return input.before ? { ...room, lines: Array.from({ length: 40 }, (_, i) => line(i + 61, jon, `Older line ${i + 61}.`, 400 - i)), more: false } : room;
  if (act === 'lines') { const n = room.last + 1; rooms[id] = { ...room, last: n, lines: [...room.lines, { n, id: input.id, who: anna, text: input.text, at: NOW, kind: 'said' }] };
    return { n, wait: 0 }; }
  if (act === 'invite' || act === 'leave' || method === 'DELETE') return { ok: true };
  return undefined;
};
export { ME, NOW, anna, jon, mara, line };
