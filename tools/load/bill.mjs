// follows: proof, simple
// The arithmetic for 100,000 members: what the measures counted, times the use that assumed.mjs takes, at the vendor's prices of the day.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { comeback, spread } from '../../workers/bbs/app/kit/turns.ts';
import { PRICES, TAKEN, USE } from './assumed.mjs';

const DAYS = 30, YEAR = 365, DAY = 86_400, GB = 1e9, PAGE = 1e6, BUCKETS = ['FILES', 'COPIES'], READS = ['get', 'head'], FREE = ['delete'];
const sum = (list) => list.reduce((a, b) => a + b, 0), entries = (counts) => Object.entries(counts ?? {}), top = (list) => list.reduce((a, b) => Math.max(a, b), 0);
const wide = (n, digits = n && Math.abs(n) < 10 ? 1 : 0) =>
  (Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : 'none');
const money = (n) => `$${wide(n, n < 10 ? 2 : 0)}`, line = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => ['', line(head), `|---|${'---:|'.repeat(head.length - 1)}`, ...rows.map(line)].join('\n');

/** The part of each conference in the posts and in the readers. */
const parts = Array.from({ length: USE.conferences }, (_, i) => 1 / (i + 1)), shares = parts.map((p) => p / sum(parts)), BUSIEST = shares[0];
/** The same numbers on each computer. */
function chance(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** One day, second by second: how many pages are open, and how often the lobbies say that the tree changed. The pace is the one of board/board.ts: a second for each
 *  1,000 open pages, twenty seconds at most, and ten at least for the people who come and go in a room. The word names what moved, and an open page writes it in its tree.
 *  `asks`: the pages that ask for the whole tree, after a change of another kind, or when more than MOVES things moved since the last word. */
const MOVES = 50;
export function dayOfTheTree(use = USE) {
  const minutes = use.day.flatMap((part) => Array.from({ length: 60 }, () => (use.visits * part) / 100 / 60)), open = Math.round(use.hours * 60), dice = chance(97);
  const present = minutes.map((_, m) => sum(Array.from({ length: open }, (_, i) => minutes[(m - i + minutes.length) % minutes.length])));
  let rings = 0, asks = 0, last = -DAY, due = Infinity, moved = 0;
  for (let s = 0; s < DAY; s++) {
    const part = use.day[Math.floor(s / 3600)] / 100 / 3600, here = present[Math.floor(s / 60)], pace = Math.min(20, Math.max(1, here / 1000));
    if (dice() < use.posts * part) { moved++; due = Math.min(due, Math.max(s, last + pace)); }
    if (dice() < 2 * use.visits * use.rooms * part) { moved++; due = Math.min(due, Math.max(s, last + Math.max(10, pace))); }
    if (dice() < use.structure * part) { moved = Infinity; due = Math.min(due, Math.max(s, last + pace)); }
    if (s >= due) { rings++; if (moved > MOVES) asks += here; last = s; due = Infinity; moved = 0; }
  }
  return { rings, asks, present: sum(present) / present.length, most: top(present) };
}

const NOTHING = { requests: 0, calls: 0, puts: 0, gets: 0, read: 0, written: 0, lines: 0 };
const plus = (a, b, times = 1) => Object.fromEntries(Object.keys(NOTHING).map((k) => [k, a[k] + b[k] * times]));
/** « Person > Conference.post » and « Conference.post » both go to the class Conference. */
const goesTo = (call) => call.split(' > ').at(-1).split('.');
/** The calls that the copies of the edge answer when many people read. They are counted for each machine of the edge, and no more for each page. */
const COPIED = ['Board.face', 'Board.tree'];
/** One stretch without them. The rows of the board leave too when nothing else was asked of it. */
function alone(fact) {
  const left = (counts) => Object.fromEntries(entries(counts).filter(([call]) => !COPIED.includes(goesTo(call).join('.')))), it = { ...fact, calls: left(fact.calls), theirs: left(fact.theirs) };
  const asked = [it.calls, it.theirs, fact.objects].flatMap(entries).some(([call]) => goesTo(call)[0] === 'Board');
  return asked || !fact.rows?.Board ? it : { ...it, rows: Object.fromEntries(entries(fact.rows).filter(([name]) => name !== 'Board')) };
}
/** What one stretch of people.mjs cost: requests of the Worker, calls and alarms of the objects, files of the buckets, rows, and lines of the log. */
function costOf(fact) {
  const cost = { ...NOTHING, requests: sum(entries(fact.doors).concat(entries(fact.others)).map(([, n]) => n)), lines: fact.log?.lines ?? 0 };
  for (const [call, n] of [fact.calls, fact.theirs, fact.objects].flatMap(entries)) {
    const [to, method] = goesTo(call);
    if (!BUCKETS.includes(to)) cost.calls += n; else if (READS.includes(method)) cost.gets += n; else if (!FREE.includes(method)) cost.puts += n;
  }
  for (const [, n] of entries(fact.alarms)) cost.calls += n;
  for (const [, { read, written }] of entries(fact.rows)) { cost.read += read; cost.written += written; }
  return cost;
}
/** How many calls of this stretch go to one class. */
function callsTo(fact, name) {
  const calls = [fact.calls, fact.theirs, fact.objects].flatMap(entries).filter(([call]) => goesTo(call)[0] === name);
  return sum(calls.map(([, n]) => n)) + (fact.alarms?.[name] ?? 0);
}
/** Which line of the page asks this again after a fall. Every page looks at once whether the board still answers, before any line is back. */
const LINES = [['now', /release\.json$/], ['lobby', /\/api\/(lobby|desk\/board)$/], ['conference', /\/api\/conferences\//], ['room', /\/api\/rooms\//], ['mine', /./]];
/** Many pages whose lines close in the same instant, as a release does. A line waits a second, and up to three more by chance (hub-core/page/live.ts), then a moment that grows with the crowd
 *  (kit/turns.ts). Its questions follow. `fact`: what one real page asked. Gives the requests of each second, and the part of the lines that open in the busiest one. */
export function comeBack(fact, pages) {
  const dice = chance(11), seconds = [], opened = [], add = (list, at, many) => { const s = Math.floor(at); list[s] = (list[s] ?? 0) + many; };
  const asks = entries(fact.doors).map(([door, many]) => ({ door, many, of: LINES.find(([, test]) => test.test(door))[0] }));
  for (let i = 0; i < pages; i++) for (const line of ['now', 'mine', 'lobby', 'conference', 'room']) {
    const back = line === 'now' ? 0 : 1 + 3 * dice() + comeback(pages, dice()) / 1000;
    if (line === 'mine') add(opened, back, 1);
    for (const { door, many, of } of asks) if (of === line) add(seconds, back + (door.endsWith('/desk/board') ? spread(pages, dice()) / 1000 : 0), many);
  }
  const all = Array.from(seconds, (n) => n ?? 0);
  return { requests: sum(all), first: all[0], most: top(all.slice(1)), seconds: all.length, share: top(Array.from(opened, (n) => n ?? 0)) / pages };
}
/** A room with somebody in it looks at its lines three times a minute, and that minute is an act of its own. A look that fell in the stretch of one line of talk leaves it. */
function withoutLooks(fact, still) {
  const looks = fact.alarms?.Room ?? 0, part = looks / (still.alarms?.Room || Infinity), room = (it) => it.rows?.Room ?? { read: 0, written: 0 }, list = 'Room > COPIES.list';
  const { Room: _, ...alarms } = fact.alarms ?? {}, less = (how) => Math.max(0, room(fact)[how] - part * room(still)[how]);
  return { ...fact, alarms, objects: { ...fact.objects, [list]: Math.max(0, (fact.objects?.[list] ?? 0) - looks) }, rows: { ...fact.rows, Room: { read: less('read'), written: less('written') } } };
}
/** What the pages of the readers do when a post comes in the conference that they have open, less what the change of the tree makes them do. */
function reaction({ near, far }) {
  const less = (a, b) => Object.fromEntries(entries(a).map(([k, n]) => [k, Math.max(0, n - (b?.[k] ?? 0))])), doors = less(near.doors, far.doors);
  return { doors, calls: less(near.calls, far.calls), log: { lines: sum(entries(doors).map(([, n]) => n)) } };
}
const CLASSES = ['Person', 'Conference', 'Room', 'Board', 'Lobby', 'Directory', 'Index', 'Tries'];
const STRETCHES = {
  opens: 'the page opens: the Desktop', conference: 'it opens Conferences, then a conference', reads: 'it reads three posts', answers: 'it answers one',
  talks: 'it enters a room and says three lines', still: 'it stays open for a minute, and nobody does anything',
  near: 'somebody posts in the conference that is open on the screen', far: 'somebody posts in another conference',
  letter: 'a letter arrives', line: 'somebody speaks in the room', tree: 'it asks for the tree again', search: 'a search for one word', names: 'three letters of a name are typed',
  closes: 'the page closes',
};
/** The settings of the board hold the ceilings, in a file with comments. This part has none. */
const ceilingsNow = () => JSON.parse(/"CEILINGS":\s*(\{(?:\s*"\w+":\s*\{[^}]*\},?)+\s*\})/.exec(readFileSync(join(import.meta.dirname, '../../workers/bbs/wrangler.jsonc'), 'utf8'))[1]);

/** What so many pages ask of one conference in the same second. Each machine of the edge keeps a list and a post, so these are asked once for each machine. A line is opened for each page.
 *  `known`: the page gives the version that its line said, and the face, which says what the conference holds, comes from the machine too. Without it, the conference is asked. */
const COPIES = ['view', 'posts', 'read'];
function atOnce(fact, pages, known) {
  const kept = known ? [...COPIES, 'face'] : COPIES, calls = [fact.calls, fact.theirs, fact.objects].flatMap(entries).map(([call, many]) => [goesTo(call), many]);
  return sum(calls.filter(([[to]]) => to === 'Conference').map(([[, method], many]) => many * (kept.includes(method) ? Math.min(pages, USE.machines) : pages)));
}

/** Prints the use, the bill, the busiest objects and what fills. `kept`: what figures.json holds. */
export function bill(kept, print = console.log) {
  const found = Object.entries(STRETCHES).map(([key, what]) => [key, kept.facts.find((f) => f.store === 'Page' && f.what === what)]);
  const missing = found.filter(([, f]) => !f).map(([key]) => STRETCHES[key]), facts = Object.fromEntries(found.map(([key, f]) => [key, f && alone(f)]));
  const size = (store) => kept.stores.find((s) => s.store === store)?.before;
  const joined = kept.facts.find((f) => f.what === 'a member who has just joined')?.bytes;
  const copy = (store, slow = '') => kept.facts.find((f) => f.store === store && f.what === `the copy of the night${slow}`), slow = copy('Person', ', with 100 ms for each page');
  if (missing.length || !joined || !size('Index') || !size('Room') || !copy('Person') || !slow || !copy('Conference')) {
    print(`\nThe bill needs all the measures first: ${missing.join(' · ') || 'the stores'}`);
    return null;
  }

  facts.line = withoutLooks(facts.line, facts.still);
  // The ask of the tree counts millions of times in a day. Its request alone belongs to it: an alarm that rings in the same second comes from something else.
  const { Person: own } = facts.tree.rows ?? {};
  facts.tree = { ...facts.tree, theirs: {}, objects: {}, alarms: {}, rows: own ? { Person: own } : {}, log: { lines: sum(entries(facts.tree.doors).map(([, n]) => n)) } };
  // ── The acts of a day ──
  const day = dayOfTheTree(), together = sum(shares.map((s) => s * s)), rooms = USE.visits * USE.rooms;
  const acts = [
    ['The board opens', facts.opens, USE.visits], ['A conference opens', facts.conference, USE.visits * USE.opened], ['Three posts are read', facts.reads, (USE.visits * USE.read) / 3],
    ['A post is written and sent', facts.answers, USE.posts], ['A room, and three lines', facts.talks, rooms],
    ['Another line of talk', facts.line, Math.max(0, USE.lines - 3 * rooms)], ['A minute of a room with somebody in it', facts.still, USE.occupied * 1440],
    ['A letter is written, sent and heard', facts.letter, USE.letters],
    ['A search', facts.search, USE.searches], ['A name is typed', facts.names, USE.names], ['The board closes', facts.closes, USE.visits],
    ['A post comes where somebody reads', reaction(facts), USE.posts * day.present * together], ['An open page asks for the whole tree', facts.tree, day.asks],
  ].map(([name, fact, times]) => ({ name, fact, times, cost: costOf(fact) }));

  // ── The copies of the night: each object that changed writes all it holds, and reads it back ──
  const letters = 2 * USE.letters * YEAR, posts = USE.posts * YEAR;
  const perLetter = (size('Person') - joined) / 50_000, perPost = size('Conference') / 200_000, perWord = size('Index') / 500_000, perLine = size('Room') / 200_000;
  // The room is weighed with 200,000 lines, before it receives its million. Each visit to a room leaves two lines more: somebody came, and somebody left.
  // A room keeps its lines for 30 days, and its last 210,000 at most: MOST and STEP of workers/bbs/src/chat/rule.ts.
  const said = DAYS * (USE.lines + 2 * rooms), busy = Math.min(said * USE.room, 210_000), talk = said * (1 - USE.room) + busy;
  const persons = USE.visitors + USE.letters / 2, personCopy = (copy('Person').size / 50_000) * (letters / USE.members), conferenceCopy = (copy('Conference').size / 200_000) * posts;
  const night = { ...NOTHING, calls: persons + USE.conferences, lines: 2 * USE.conferences + persons };
  night.puts = persons * (1 + Math.ceil(personCopy / PAGE)) + conferenceCopy / PAGE + 2 * USE.conferences;
  night.gets = night.puts - persons - USE.conferences;
  // The rows are counted once and read once. A letter leaves about eight rows in all, and a post two.
  night.read = 2 * (persons * 8 * (letters / USE.members) + 2 * posts);

  // ── The copies of the edge: each machine asks for the board's face every three seconds at most, and once at most for each version of its tree. The board draws a version once ──
  const row = (what) => kept.figures.find((f) => f.store === 'Board' && f.ask === what)?.read ?? 0, asked = sum(acts.map(({ fact, times }) => (fact.doors?.['GET /api/desk/board'] ?? 0) * times));
  const faces = (USE.machines * DAY) / 3, trees = Math.min(USE.machines * day.rings, asked), drawn = Math.min(day.rings, asked);
  const edge = { ...NOTHING, calls: faces + trees, read: faces * row('its face') + trees * row('its tree, asked again') + drawn * row('its tree, after a change') };

  // ── The month ──
  const daily = [night, edge].reduce((all, more) => plus(all, more), acts.reduce((all, { cost, times }) => plus(all, cost, times), NOTHING));
  const month = Object.fromEntries(Object.entries(daily).map(([k, n]) => [k, n * DAYS]));
  const gb = {
    members: ((joined + TAKEN.address) * USE.members + (size('Directory') ?? 0)) / GB,
    letters: (letters * perLetter) / GB, posts: (posts * perPost) / GB, 'words of the search': (posts * perWord) / GB, 'thirty days of talk': (talk * perLine) / GB,
  };
  const files = { files: (USE.files * YEAR * USE.file) / GB, copies: (DAYS * (persons * personCopy + conferenceCopy)) / GB };
  const units = { ...month, cpu: month.requests * TAKEN.cpu, awake: month.calls * TAKEN.awake * 0.128, stored: sum(Object.values(gb)), files: files.files + files.copies,
    logs: (month.lines * TAKEN.line) / GB };
  const costs = Object.entries(PRICES.parts).map(([key, p]) => ({ key, ...p, units: units[key], cost: (Math.max(0, units[key] - p.free) / p.each) * p.price }));
  const paid = PRICES.plan + sum(costs.map((c) => c.cost));

  print(`\nThe day: ${wide(day.present)} pages open on average, ${wide(day.most)} at most.`);
  print(`The lobbies say ${wide(day.rings)} times that the tree changed, and the open pages ask for the whole of it ${wide(day.asks)} times.`);
  const zipped = kept.facts.find((f) => f.store === 'Board' && f.zipped)?.zipped ?? NaN, each = day.asks / USE.visits;
  print(`In one visit, a page asks for it ${wide(each)} times and downloads ${wide((each * zipped) / 1e6)} MB of it, zipped, with ${wide(USE.conferences)} conferences.`);
  print(table(['An act', 'In a day', 'Requests', 'Calls to objects', 'Rows read', 'Rows written', 'Part of the calls'], acts.map(({ name, times, cost }) =>
    [name, wide(times), wide(cost.requests), wide(cost.calls), wide(cost.read), wide(cost.written), `${wide((100 * cost.calls * times) / daily.calls)}%`])));
  // One page open for one minute does its small part of the day.
  const minutes = (USE.visits * USE.hours * 60) / 1000, inMinute = (what) => sum(acts.map(({ fact, times }) => what(fact) * times)) / minutes;
  const minute = CLASSES.map((name) => ({ name, calls: inMinute((f) => callsTo(f, name)), read: inMinute((f) => f.rows?.[name]?.read ?? 0), written: inMinute((f) => f.rows?.[name]?.written ?? 0) }));
  const answered = inMinute((f) => costOf(f).requests);
  print(table(['One minute of 1,000 open pages', 'Calls', 'Rows read', 'Rows written'], minute.map((m) => [m.name, wide(m.calls), wide(m.read), wide(m.written)])));
  print(`The Worker answers ${wide(answered)} requests in that minute.`);
  print(table(['Cloudflare counts', 'In a month', 'In the plan', 'Price', 'US dollars'], [
    ...costs.map((c) => [c.name, `${wide(c.units / c.each, c.units / c.each < 100 ? 1 : 0)} ${c.unit}`, wide(c.free / c.each), `$${c.price} for one ${c.unit}`, money(c.cost)]),
    ['The plan', '', '', '', money(PRICES.plan)], ['Together', '', '', '', money(paid)],
  ]));
  print(`\nKept after a year, in GB: ${Object.entries({ ...gb, ...files }).map(([name, n]) => `${name} ${wide(n)}`).join(', ')}`);

  // ── The busiest object of each class. A post in a conference makes every page that has it open ask in the same second, so that second counts more than the average ──
  const ceilings = ceilingsNow(), burst = { Conference: atOnce(reaction(facts), day.most * BUSIEST, true) };
  const share = { Board: 1, Lobby: 1 / 16, Directory: 1, Index: 1, Conference: BUSIEST, Room: USE.room };
  const loads = Object.entries(share).map(([name, part]) => {
    const own = name === 'Board' ? edge : NOTHING, calls = part * sum(acts.map(({ fact, times }) => callsTo(fact, name) * times)) + own.calls;
    const rows = (how) => part * sum(acts.map(({ fact, times }) => (fact.rows?.[name]?.[how] ?? 0) * times)) + own[how], ceiling = ceilings[name === 'Lobby' ? 'Board' : name].calls;
    return { name, calls, second: Math.max(((calls * top(USE.day)) / 100 / 3600) * USE.peak, burst[name] ?? 0), ceiling, read: rows('read'), written: rows('written') };
  });
  print(table(['The busiest one', 'Calls in a day', 'In its busiest second', 'Ceiling', 'Rows read in a day', 'Rows written in a day', 'Full with'], loads.map((l) =>
    [l.name, wide(l.calls), wide(l.second), wide(l.ceiling), wide(l.read), wide(l.written), `${wide((USE.members * l.ceiling) / l.second)} members`])));

  // ── What fills, and when ──
  const until = (many, each) => many / each / YEAR;
  // Rows as the ceiling counts them, for one post, one name or one line of talk.
  const rowsOf = (store, things) => (kept.stores.find((s) => s.store === store)?.rows ?? kept.figures.find((f) => f.store === store && f.ask === 'the count of the night')?.read ?? NaN) / things;
  // The bucket takes 100 ms for each page of 1 MB, and six pages are on their way at the same time.
  // The store of one member was copied with these 100 ms and without them: the difference is the waiting of one page.
  const perPage = (it) => it.held / 1000 / it.puts, waiting = perPage(slow) - perPage(copy('Person'));
  /** How many of these things an object may keep before the copy of its night takes more than 20 seconds: its own work for each page, and this waiting. */
  const copied = (store, things) => { const it = copy(store); return it ? (20 / (waiting + perPage(it))) * (things / it.puts) : NaN; };
  const fills = [
    ['The Index: its rows', until(ceilings.Index.rows / rowsOf('Index', 500_000), USE.posts)], ['The Index: its size', until(ceilings.Index.bytes / perWord, USE.posts)],
    ['The busiest conference: its copy of the night', until(copied('Conference', 200_000), USE.posts * BUSIEST)],
    ['The busiest conference: its rows', until(ceilings.Conference.rows / rowsOf('Conference', 200_000), USE.posts * BUSIEST)],
    ['The busiest conference: its size', until(ceilings.Conference.bytes / perPost, USE.posts * BUSIEST)],
  ].sort((a, b) => a[1] - b[1]);
  print(table(['What fills, with this use', 'Years'], fills.map(([name, years]) => [name, wide(years, 1)])));
  const people = [
    ['The Directory: its rows', ceilings.Directory.rows / rowsOf('Directory', USE.members)], ['The Directory: its copy of the night', copied('Directory', USE.members)],
    // Whoever goes to a room stays there until the page closes.
    ['The busiest room: its places', (USE.members * ceilings.Room.lines) / (day.most * USE.rooms * USE.room)],
  ].sort((a, b) => a[1] - b[1]);
  print(table(['What fills, with more members', 'Full with'], people.map(([name, many]) => [name, `${wide(many)} members`])));
  print(`\nThe busiest room keeps ${wide(busy)} lines, and its copy of the night takes ${wide((20 * busy) / copied('Room', 200_000), 1)} seconds.`);
  print(`The copy of one member's own store takes 20 seconds with ${wide(copied('Person', 50_000))} letters.`);
  const fall = kept.facts.find((f) => f.store === 'Page' && f.fell);
  // Each lobby opens its part of the lines. A page asks its conference for the line, for what it is, for the list and for the open message.
  const back = !fall ? [] : [1_000, Math.round(day.most), USE.members].map((pages) => { const b = comeBack(fall, pages); return { pages, ...b, conference: atOnce(fall, pages * b.share, false) }; });
  if (fall) {
    print(table([`Pages whose ${fall.fell} lines close in the same instant`, 'Requests in all', 'In the first second', 'In the busiest one after it', 'All are back after',
      'A lobby opens in one second', 'Calls in one second to a conference that all of them read'], back.map((b) =>
      [wide(b.pages), wide(b.requests), wide(b.first), wide(b.most), `${b.seconds} s`, wide((b.pages * b.share) / 16), wide(b.conference)])));
  }
  print(`\nA lobby holds ${wide(day.most / 16)} lines at the busiest moment, and its ceiling is ${wide(ceilings.Board.lines)}. With every member present it holds ${wide(USE.members / 16)}.`);
  return { day, acts, daily, month, costs, paid, gb, files, loads, fills, people, minute, answered, back };
}
