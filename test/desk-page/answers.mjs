// follows: proof, simple
// What the board answers to the screens of the Desktop while somebody looks at them alone. All of it is invented.
import { desk, NOW, PEOPLE, talksOf, tree, world } from '../../tools/stage/world.mjs';

const HOUR = 3_600_000, refused = (status, error, why) => ({ status, body: { error, ...(why ? { why } : {}) } });
const post = (n, from, subject, hours, more = {}) => ({ n, from, subject, at: NOW - hours * HOUR, size: 1024 * n, files: 0, state: 'live', thread: n, parent: null, depth: 0, ...more });
const NEWS = [
  post(1, PEOPLE.mara, 'The board is open', 90),
  post(2, PEOPLE.jon, 'Library hours', 60, { files: 2, size: 48_000 }), post(3, PEOPLE.mara, 'Friday line maintenance', 30), post(4, PEOPLE.jon, 'New drawings for your icons', 5),
];
const WAY = { who: (r) => r.from.name, size: (r) => r.size, subject: (r) => r.subject, at: (r) => r.at };

let settings = desk({}).settings, shortcuts = [{ id: 's-1', kind: 'conference', target: 'c-harbour', name: 'Harbour Watch', icon: 'board' }], made = 1, icons = [];
export const kept = () => ({ settings, shortcuts, icons });
export const reset = (more = {}) => { settings = { ...desk({}).settings, ...more.settings }; shortcuts = more.shortcuts ?? []; icons = more.icons ?? []; };

export default (method, path, input) => {
  const door = `${method} ${path}`;
  if (door === 'GET /api/desk') return { ...desk({}), settings, shortcuts, icons, marks: [{ conference: 'c-news', upto: 2, read: [], unread: [] }, ...desk({}).marks.slice(1)] };
  if (door === 'PUT /api/desk/icons') { const others = icons.filter((one) => one.size !== input.size); icons = Object.keys(input.places).length ? [input, ...others] : others; return { ok: true }; }
  if (door === 'PUT /api/desk/settings') return (settings = { ...settings, ...input });
  if (door === 'POST /api/desk/shortcuts') {
    const there = shortcuts.find((s) => s.kind === input.kind && s.target === input.target);
    if (there) return there;
    const one = { id: `s-${++made}`, ...input };
    shortcuts = [...shortcuts, one];
    return one;
  }
  const gone = method === 'DELETE' && /^\/api\/desk\/shortcuts\/([\w-]+)$/.exec(path)?.[1];
  if (gone) { shortcuts = shortcuts.filter((s) => s.id !== gone); return { ok: true }; }
  const saves = method === 'PUT' && /^\/api\/drafts\/([\w-]+)$/.exec(path)?.[1], sends = method === 'POST' && /^\/api\/drafts\/([\w-]+)\/send$/.exec(path)?.[1];
  if (saves) return { ...input, rev: input.rev + 1 };
  if (sends) return { id: `l-${sends}`, at: NOW, state: 'sent' };
  if (door === 'GET /api/rooms/r-public') {
    return { id: 'r-public', name: 'Public Chat', about: 'Everybody is welcome.', hidden: false, here: [], lines: [], last: 0, more: false, mine: false };
  }
  if (door === 'GET /api/invitations') return { rows: [], next: null };
  if (door === 'GET /api/mail/folders') return { rows: [{ id: 'f-tides', name: 'Tides', parent: null, count: 3, unread: 1 }], next: null };
  if (door === 'GET /api/conferences/c-news/talks') return talksOf({ v: 4, last: 4, rows: NEWS }, String(input?.down) !== 'false');
  if (door === 'GET /api/conferences/c-news/posts') {
    const by = WAY[input?.sort], rows = by ? [...NEWS].sort((a, b) => (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0)) : NEWS;
    return { v: 4, last: 4, rows: String(input?.down) === 'true' ? rows.reverse() : rows, more: false };
  }
  if (method === 'GET' && /^\/api\/people\/p_/.test(path)) return refused(404, 'NOT_FOUND');
  return undefined;
};

/** Each child has a different native drawing. The tree gives the children in reverse order. */
export const languages = ['en', 'fr', 'ja', 'ko', 'es', 'it'].map((lang, order) => ({
  id: `c-lang${lang}`, name: lang, parent: 'c-languages', order, icon: ['mail', 'board', 'help', 'news', 'search', 'calendar'][order],
}));
export function folders(method, path) {
  if (method !== 'GET') return;
  const base = tree(), common = base.conferences[1];
  const extra = [{ id: 'c-languages', name: 'Language Rooms', icon: 'folder' }, { id: 'c-frontdesk', name: 'Support', icon: 'telephone' }, ...languages.slice().reverse()]
    .map((c) => ({ ...common, last: 0, ...c }));
  if (path === '/api/desk/board') return { ...base, conferences: [...base.conferences, ...extra] };
  const [, id, what] = /^\/api\/conferences\/([^/]+)(?:\/(\w+))?$/.exec(path) ?? [], board = extra.find((c) => c.id === id);
  if (!board) return;
  if (!what) return { ...world({})('GET', '/api/conferences/c-harbour'), ...board, count: 0 };
  if (what === 'talks') return talksOf({ v: 1, last: 0, rows: [] }, true);
  if (what === 'announcements') return { rows: [] };
}
