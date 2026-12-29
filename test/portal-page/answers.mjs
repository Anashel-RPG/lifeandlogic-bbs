// follows: proof, simple
// What the board answers to the folders of the portal while somebody looks at them alone. The stories, the ideas, the rewards, their pictures and every vote are invented. It keeps what the person does.
import { NOW, world } from '../../tools/stage/world.mjs';
import others, { bbs, reset as resetHomes } from '../home-page/answers.mjs';

const no = (status, error, why) => ({ status, body: { error, ...(why ? { why } : {}) } }), HUES = ['#3d6b58', '#5b4a7a', '#7a5a3a', '#39607f', '#7a3f4c'];
const shot = (name, title = '') => ({ src: name, title, by: title ? 'Nobody, Invented' : '', page: title ? 'https://pictures.example.com/' : '' });
const words = 'The keeper wrote that the lamp went out at nine. Nobody had touched it. The boats waited until the morning.';
const story = (id, name, place, year, at, yes, not) => ({
  id, name, by: '', place, year, text: '', at: { lat: at[0], lon: at[1] }, votes: { yes, no: not }, sources: [{ label: 'The Harbour Paper', url: 'https://papers.example.com/nine' }],
  pictures: [shot(`i/${id}-1.svg`, 'The lamp'), shot(`i/${id}-2.svg`, 'The quay'), shot(`i/${id}-3.svg`)],
  film: { intro: { text: `Our story starts in ${place.split(', ')[0]}.`, dur: 3, audio: '' }, parts: ['The place', 'The incident', 'The rumour'].map((label, i) => ({ label, text: words, dur: 6, marks: [0, 2, 4],
    audio: '', imgs: [shot(`i/${id}-${i + 1}.svg`, 'The lamp')] })),
  cites: [{ part: 0, at: 1, kind: 'Newspaper', paper: 'The Harbour Paper', title: 'The lamp that went out', lang: 'Finnish', date: '3 March 1900', url: 'https://papers.example.com/nine', note: '' }] },
});
const PLACES = [['Quiet Bay, Norway', 62, 6], ['Lark Hill, Italy', 46, 12], ['Old Mill, Canada', 47, -71], ['North Pier, Japan', 36, 140], ['Salt Marsh, France', 47, 0], ['Red Rock, USA', 36, -112]];
const idea = (n) => { const [place, lat, lon] = PLACES[n % PLACES.length];
  return { id: `idea-${n}`, name: `${['The Whistle', 'The Second Stair', 'A Light', 'The Blue Door'][n % 4]} of ${place.split(',')[0]} ${n + 1}`, by: ['Mara Chen', 'Jon Bell', 'An agent'][n % 3], place, year: n % 5 ? String(1840 + n * 7) : '',
    text: `${words}\n${words}`, pictures: n % 4 === 3 ? [] : [shot(`idea/${n}-1`)], sources: [{ label: 'A page', url: 'https://pages.example.com/' }], at: { lat: lat - n / 3, lon: lon + n / 3 },
    votes: { ups: Math.max(0, 24 - n) }, film: null }; };
const reward = (id, name, ups, text) => ({ id, name, by: '', place: '', year: '', text, pictures: [shot(`idea/${id}`)], sources: [], at: null, votes: { ups }, film: null });
const FILES = () => ({
  stories: [story('lamp', 'The Lamp of Quiet Bay', 'Quiet Bay, Norway', '1900', [62, 6], 41, 6), story('bells', 'The Bells That Nobody Rang', 'Lark Hill, Italy', '1857', [46, 12], 30, 11),
    story('pond', 'The Pond at Old Mill', 'Old Mill, Canada', '1930', [47, -71], 0, 0), story('steps', 'Steps on the North Pier', 'North Pier, Japan', '1923', [36, 140], 12, 2)],
  ideas: Array.from({ length: 14 }, (_, n) => idea(n)),
  rewards: [reward('reward-cup', 'Enamel Cup', 19, 'A white enamel cup with a blue rim.'), reward('reward-coat', 'Rain Coat', 7, 'A yellow rain coat with a hood.'), reward('reward-map', 'Folded Map', 0, 'A map of the bay on thick paper.')],
});
export const FOLDERS = [{ id: 'f-stories', name: 'Official Stories', icon: 'film-upload', parent: null, shelf: 'stories' }, { id: 'f-ideas', name: 'Agents’ Stories', icon: 'typewriter', parent: null, shelf: 'ideas' },
  { id: 'f-rewards', name: 'Rewards', icon: 'bookmarks', parent: null, shelf: 'rewards' }, { id: 'f-talk', name: 'Briefing Room', icon: 'chat', parent: null },
  { id: 'f-events', name: 'Events', icon: 'calendar', parent: null, shelf: 'events' }];
const shelfOf = (folder) => FOLDERS.find((one) => one.id === folder)?.shelf;

let has = null, files = FILES(), mine = {}, way = 'usual', link = null, runs = false;
/** `agent`: the person has one. `play`: how the portal behaves: usual, silent, closed, terms, unread, empty, over, late, dark (the room has no plate). */
export function reset({ agent = false, play = 'usual', role = 'contributor', operator = false, ...more } = {}) {
  resetHomes({ homes: [bbs('c-field', 'Field Office', { icon: 'pin', theme: 'plum', role, folders: structuredClone(FOLDERS) })], notes: { 'c-field': [] }, ...more });
  has = agent ? NOW - 40 * 86_400_000 : null; mine = agent ? { lamp: 'yes', bells: 'no', 'idea-0': 'up', 'reward-cup': 'up' } : {}; files = FILES(); way = play; link = null; runs = operator;
}
export const plays = (next) => { way = next; };
export const now = () => ({ agent: has, mine, link, folders: FOLDERS });
reset();

/** A drawing for each picture: the same name gives the same one. */
function picture(name) {
  const n = [...name].reduce((all, c) => all + c.charCodeAt(0), 0), wide = name.startsWith('idea/reward') ? [900, 700] : n % 3 ? [1200, 800] : [800, 1100];
  return { status: 200, type: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${wide[0]}" height="${wide[1]}"><rect width="100%" height="100%" fill="${HUES[n % HUES.length]}"/><circle cx="${200 + (n % 7) * 70}" cy="260" r="120" fill="#e9dfc4"/><path d="M0 ${wide[1] - 160}l300-140 260 90 240-160 400 210v200H0z" fill="#1d2b27"/></svg>` };
}
const LAND = Array.from({ length: 900 }, (_, n) => `${(n * 37) % 1400},${40 + ((n * n) % 460)}`).join(';');
function vote({ file, mark }, shelf) {
  if (!has) return no(409, 'CLOSED', 'agent');
  if (way === 'silent') { mine = { ...mine, [file]: mark }; return no(503, 'TRY_AGAIN'); }
  if (way === 'terms') return no(409, 'CLOSED', 'terms');
  if (way === 'over') { has = null; return no(409, 'CLOSED', 'agent'); }
  const one = files[shelf].find((f) => f.id === file), had = mine[file];
  if (!one) return no(404, 'NOT_FOUND', 'file');
  if (shelf === 'stories') one.votes = { yes: one.votes.yes + (mark === 'yes') - (had === 'yes'), no: one.votes.no + (mark === 'no') - (had === 'no') }; else one.votes = { ups: one.votes.ups + (mark === 'up') - (had === 'up') };
  mine = Object.fromEntries(Object.entries({ ...mine, [file]: mark }).filter(([, said]) => said !== 'down'));
  return { votes: one.votes, mine: mine[file] ?? null };
}
export default (method, path, input, base = () => world({ look: 'stripes' })(method, path, input)) => {
  const door = `${method} ${path}`, [, area, , folder, act] = path.split('/').slice(1).length ? path.split('/') : [];
  if (door === 'GET /api/hello') { const said = base(); return said && { ...said, board: { ...said.board, portal: { name: 'portal.example.com', home: 'https://portal.example.com/home' } }, me: said.me && { ...said.me, operator: runs } }; }
  if (door === 'PUT /api/desk/layout') return { ok: true };
  if (door === 'GET /api/dates') return { rows: input?.conference === 'c-field' ? [{ id: 'night.c-field', title: 'First Night', place: 'On the board', note: 'Bring a lamp.', starts: NOW + 3_600_000, ends: NOW + 7_200_000,
    day: null, zone: 'America/Toronto', colour: 0, by: { id: 'p-mara', name: 'Mara Chen' }, mine: false, answer: 'yes', guests: [], conference: 'c-field' }] : [], next: null };
  if (door === 'GET /api/agent') return { since: has };
  if (door === 'POST /api/agent/connect') { link = input; return { to: '/#agent=practice-code' }; }
  if (door === 'POST /api/agent/disconnect') { has = null; mine = {}; return { ok: true }; }
  if (door === 'POST /api/agent/finish') {
    if (input.code === 'no') return { since: null, back: link && { id: link.id, folder: link.folder, file: link.file ?? '' }, cast: 'none' };
    if (way === 'late') return no(409, 'CLOSED', 'agent');
    if (way === 'silent') return no(503, 'TRY_AGAIN');
    has = NOW; mine = { bells: 'no' };
    if (link?.mark) vote(link, shelfOf(link.folder));
    return { since: has, back: { id: link?.id ?? 'c-field', folder: link?.folder ?? 'f-stories', file: link?.file ?? '' }, cast: link?.mark ? 'done' : 'none' };
  }
  if (area === 'api' && path.startsWith('/api/portal/')) {
    const [, , , , at, mark] = path.split('/'), shelf = shelfOf(at);
    if (!shelf) return no(404, 'NOT_FOUND');
    if (way === 'closed') return no(409, 'CLOSED', 'portal');
    if (mark) return vote(input, shelf);
    return { shelf, at: `/files/portal/c-field/${at}/`, room: shelf === 'stories' && way === 'dark' ? 'rp-0000000000/' : '', files: way === 'empty' ? [] : files[shelf], agent: has, mine: has && way !== 'unread' ? mine : null, terms: way !== 'terms' };
  }
  if (path.startsWith('/files/portal/')) {
    const name = path.split('/').slice(5).join('/');
    if (name === 'a/mark.webp') return picture(name);
    if (name === 'a/land.txt') return { status: 200, type: 'text/plain', body: LAND };
    return /^(?:i|idea)\//.test(name) ? picture(name) : no(404, 'NOT_FOUND', 'file');
  }
  void folder; void act;
  return others(method, path, input, base) ?? base();
};
