// follows: simple, proof
// The people of the stage: invented members, and a Directory that remembers what is said while the page is open.
import { createHash } from 'node:crypto';
import { hello, ME, NOW, PEOPLE } from '../../tools/stage/world.mjs';

/** The names that are picked go to a draft: the answers of the mail, when they are there. */
const mail = await import('../mail-page/answers.mjs').then((m) => m.default, () => () => undefined);
const DAY = 86_400_000, num = (n) => `p_${String(n).padStart(4, '0')}${'q'.repeat(28)}`.slice(0, 34);
const NAMES = ['Ada Lindqvist', 'Émile Tremblay', 'Hana Sato', 'Ines Duarte', 'Jo Park', 'Lea Klein', 'Marek Wickham', 'Noor Haddad', 'Olga Wick', 'Pablo Ríos', 'Quinn Abbott', 'Rosa Marchetti',
  'Sven Dahl', 'Tariq Benali', 'Una Byrne'];
const drawn = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path fill="#246" d="M0 0h8v8H0z"/><circle cx="4" cy="3" r="2" fill="#eca"/>'
  + '<path fill="#eca" d="M1 8a3 3 0 0 1 6 0z"/></svg>', face = '/files/people/face';
const member = (id, name, i, more = {}) => ({ id, name, location: ['Harbour Point', 'Halifax', '', 'Port Said'][i % 4], online: i % 3 === 0 ? null : i % 3 === 1, chat: i % 2 === 1, about: '',
  since: NOW - (20 + i) * DAY, picture: null, blocked: false, ...more });
export const people = [
  member(ME, 'Anna Wells', 1, { location: 'Harbour Point', about: 'Radio club member. On watch after 8 PM.' }),
  member(PEOPLE.mara.id, 'Mara Chen', 1, { about: 'I keep the light at the east pier, and I answer in the evening.\n\nMy logs: https://example.com/logs' }),
  member(PEOPLE.jon.id, 'Jon Bell', 4, { chat: false, picture: { id: 'f-1', name: 'face.png', type: 'image/png', size: 1, print: '', path: face } }), ...NAMES.map((name, i) => member(num(i),
    name, i)),
];
export const seen = [];
/** What the next writes hear: a status and its word. */
export const next = [];
export const blocked = [{ id: num(12), name: 'Sven Dahl', at: NOW - 3 * DAY }];
const folded = (t) => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), words = (t) => folded(t).split(/[^a-z0-9]+/).filter(Boolean);
const find = (q) => people.filter((p) => words(q).every((part) => words(p.name).some((w) => w.startsWith(part)))).sort((a, b) => folded(a.name).localeCompare(folded(b.name)));
const line = ({ id, name, location, online, chat }) => ({ id, name, location, online, chat });
/** One picture in one part: opened, received, closed. */
const files = new Map();
function upload(method, path, input) {
  const [, , , id = input?.id, act] = path.split('/'), up = files.get(id) ?? { name: input?.name, size: input?.size, part: 8_000_000, have: [], state: 'open', id };
  files.set(id, up);
  if (act === 'parts') Object.assign(up, { have: [1], print: createHash('sha256').update(input).digest('hex') });
  if (act === 'finish') Object.assign(up, { state: 'ready', file: { id, name: up.name, type: 'image/png', size: up.size, print: up.print, path: face } });
  return method === 'DELETE' ? { ok: true } : up;
}

export default (method, path, input) => {
  const door = `${method} ${path}`, [, id, act] = /^\/api\/people\/([^/]+)(?:\/(\w+))?$/.exec(path) ?? [];
  if (method !== 'GET') { seen.push([door, input]); if (path.startsWith('/api/people') && next.length) { const [status, body] = next.shift(); return { status, body }; } }
  if (door === 'GET /api/hello') { const said = hello(); return { ...said, me: { ...said.me, name: people[0].name } }; }
  if (path === face) return { status: 200, type: 'image/svg+xml', body: drawn };
  if (door === 'GET /api/people') return next[0]?.[0] === 'find' ? { status: next.shift()[1], body: { error: 'FAULT' } } : { rows: find(input?.q ?? '').map(line), next: null };
  if (door === 'GET /api/people/online') return { rows: find('').filter((p) => p.online).map(line), next: null };
  if (door === 'GET /api/people/blocked') return { rows: blocked, next: null };
  if (door === 'PUT /api/people/me') { const { picture, ...text } = input; Object.assign(people[0], text, picture === undefined ? {} : { picture: picture && { id: picture, name: 'face.png',
    type: 'image/png', size: 1, path: face } }); return people[0]; }
  if (/^\/api\/(mail|drafts)/.test(path)) return mail(method, path, input);
  if (path.startsWith('/api/files')) return upload(method, path, input);
  const one = people.find((p) => p.id === id);
  if (id && act === 'block') { const i = blocked.findIndex((p) => p.id === id); if (method === 'POST') blocked.unshift({ id, name: one.name, at: NOW }); else if (i >= 0) blocked.splice(i, 1);
    return { ok: true }; }
  if (id && method === 'GET') return one ? { ...one, blocked: blocked.some((p) => p.id === id) } : { status: 404, body: { error: 'NOT_FOUND' } };
  return undefined;
};
