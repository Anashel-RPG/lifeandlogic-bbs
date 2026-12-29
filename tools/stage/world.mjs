// follows: simple, proof
// The board that a screen stands on while somebody looks at it alone: who is here, the Desktop, the tree. All of it is invented, and an area's own answers come first.
/** @typedef {import('../../workers/bbs/src/shapes/doors').Doors} Doors */

/** The moment of the pictures: the clock of the page does not move. */
export const NOW = Date.UTC(2026, 11, 16, 14, 30);
const HOUR = 3_600_000, DAY = 24 * HOUR;
export const ME = 'p_annawells00000000000000000000000';
export const PEOPLE = { anna: { id: ME, name: 'Anna Wells' }, mara: { id: 'p_marachen000000000000000000000000', name: 'Mara Chen' }, jon: { id: 'p_jonbell0000000000000000000000000',
  name: 'Jon Bell' }, gone: { id: null, name: '' } };

/** @returns {Doors['GET /api/hello']['out']} */
export const hello = ({ look = 'stripes', visitor = false } = {}) => ({
  board: { name: 'Life and Logic BBS', signUps: true, contact: 'operator@example.com', notice: null }, release: 1, now: NOW,
  me: visitor ? null : { id: ME, name: 'Anna Wells', standing: 'member', operator: true, lang: 'en', look, icons: 'workshop', session: 's-here', signedIn: NOW - HOUR },
});
const branch = (id, name, parent, last, order, more = {}) => ({ id, name, parent, about: `${name}, for everybody.`, icon: 'board', kind: 'talk', open: true, last, at: NOW - order * HOUR, order,
  ...more });
/** @returns {Doors['GET /api/desk/board']['out']} */
export const tree = () => ({
  v: 12, rooms: [{ id: 'r-public', name: 'Public Chat', about: 'Everybody is welcome.', here: 3 }],
  conferences: [branch('c-news', 'Life and Logic BBS', null, 4, 1, { icon: 'news', kind: 'news' }),
    branch('c-bulletins', 'Bulletin Boards', null, 2, 1, { kind: 'news' }), branch('c-headlines', 'News', null, 1, 1, { icon: 'news', kind: 'news' }), branch('c-harbour', 'Harbour Watch', null, 41, 2), branch('c-buoys', 'Buoys and lights', 'c-harbour', 9, 3),
    branch('c-red', 'Missing red buoy', 'c-buoys', 3, 4), branch('c-files', 'File Library', null, 12, 5, { icon: 'files', kind: 'library' })],
});
/** @returns {Doors['GET /api/desk']['out']} */
export const desk = ({ look = 'stripes' } = {}) => ({
  settings: { look, icons: 'workshop', lang: 'en', remember: true, single: false, autoplay: false, ownLook: false, sound: false, textSize: 100, zone: 'America/Toronto', listed: true, online: true, chat: true,
    deskIcons: {} },
  layouts: {}, shortcuts: [], blocked: [], mail: { unread: 2 }, dates: { today: 1 },
  marks: [{ conference: 'c-news', upto: 4, read: [], unread: [] }, { conference: 'c-bulletins', upto: 2, read: [], unread: [] }, { conference: 'c-headlines', upto: 1, read: [], unread: [] }, { conference: 'c-harbour', upto: 38, read: [40], unread: [] }, { conference: 'c-buoys', upto: 9, read: [], unread: [2] }],
  seats: [{ conference: 'c-night', name: 'Night watch', parent: 'c-harbour', last: 2 }],
});
/** @returns {Doors['GET /api/invitations']['out']} */
export const invitations = () => ({ rows: [], next: null });
/** The four announcements of the home screen, the newest number last. @returns {Doors['GET /api/conferences/:id/posts']['out']} */
export const news = () => ({
  v: 4, last: 4, more: false,
  rows: [['mara', 'The board is open', 1_020], ['jon', 'Library hours', 2_300], ['mara', 'Friday line maintenance', 3_050], ['jon', 'New drawings for your icons', 4_100]].map(([who, subject, size],
    i) => (
    { n: i + 1, from: PEOPLE[who], subject, at: NOW - (4 - i) * DAY, size, files: 0, state: 'live', thread: i + 1, parent: null, depth: 0 })),
});
/** What only Bulletin Boards says, and what only News says. */
const some = (all) => ({ v: all.length, last: all.length, more: false, rows: all.map(([who, subject, size], i) => ({ ...news().rows[i], from: PEOPLE[who], subject, size })) });
export const bulletins = () => some([['mara', 'Two new boards', 900], ['jon', 'Photos of the harbour', 1_400]]), headlines = () => some([['mara', 'The harbour lights are back', 2_100]]);
const SAID = { 'c-news': news, 'c-bulletins': bulletins, 'c-headlines': headlines };
/** The same posts as discussions of one message each. @returns {Doors['GET /api/conferences/:id/talks']['out']} */
export const talksOf = ({ v, last, rows }, down) => ({ v, last, more: false, next: null, gone: [],
  rows: [...rows].sort((a, b) => (down ? b.n - a.n : a.n - b.n)).map((topic) => ({ topic, answers: 0, last: [], newest: [] })) });
const refused = (status, error) => ({ status, body: { error } });

/** What the area leaves out. A door that nobody answers is « does not exist », and the tool prints its name. */
export function world({ look, visitor }) {
  let settings = desk({ look }).settings;
  return (method, path, input) => {
    const door = `${method} ${path}`;
    if (door === 'GET /api/hello') return hello({ look, visitor });
    if (door === 'GET /api/desk/board') return tree();
    if (visitor && path.startsWith('/api/desk')) return refused(401, 'SIGN_IN');
    if (door === 'GET /api/desk') return { ...desk({ look }), settings };
    if (door === 'PUT /api/desk/settings') return (settings = { ...settings, ...input });
    if (door === 'PUT /api/desk/layout' || door === 'POST /api/desk/marks') return { ok: true };
    if (door === 'GET /api/invitations') return visitor ? refused(401, 'SIGN_IN') : invitations();
    const [, own, how] = /^GET \/api\/conferences\/(c-news|c-bulletins|c-headlines)\/(posts|talks)$/.exec(door) ?? [];
    if (own) return how === 'posts' ? SAID[own]() : talksOf(SAID[own](), String(input?.down) !== 'false');
    const conference = method === 'GET' && /^\/api\/conferences\/([^/]+)$/.exec(path)?.[1], found = conference && tree().conferences.find((c) => c.id === conference);
    if (found) {
      const can = { list: true, read: true, download: true, post: true, approve: true, remove: true, rights: true };
      return { ...found, hidden: false, supervised: false, role: 'controller', can, everyone: 'contributor', visitors: 'reader', count: found.last, pending: 0, made: NOW - 30 * DAY, by: PEOPLE.mara };
    }
    return undefined;
  };
}
