// follows: proof, place, edge
// What one real page asks, counted: a member opens the Desktop, reads three posts, answers one, talks, and hears what others do meanwhile. At the end its lines fall.
// The practice place runs a copy of the board that writes down each door, each call to an object, and each row (counting.mjs). Nothing leaves this computer.
//   node tools/load/people.mjs
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { asConference, asPerson, conference, Place, room, Turn, until } from '../accept/kit.mjs';
import { openConference, openPost, openRoom, say as speak, sendIt } from '../accept/play.mjs';
import { send, signIn } from '../practice/samples.mjs';
import { EDITS } from './counting.mjs';

const rest = (ms) => new Promise((go) => { setTimeout(go, ms); }), out = mkdtempSync(join(tmpdir(), 'load-')), say = (kind, what) => { console.log(`load:${kind} ${JSON.stringify(what)}`); };
const place = await Place.open('practice', { folder: out, run: 'load', say: () => undefined, profiles: join(out, 'profiles'),
  start: { edits: EDITS, secrets: { OPERATORS: 'operator@example.test' } } });
const t = new Turn({ place, out, folder: out, run: 'load', line: 'load', where: 'practice', say: () => undefined });
let failed = true;
try {
  const { practice } = place, take = () => practice.hand.call('Board', 'board', 'loadCounts');
  // The page that is measured belongs to an ordinary member. The two others have no page: what they do goes by the doors, under their own number.
  const [a] = await t.people('a'), me = await a.me(), b = await signIn(practice, { email: 'b@example.test', name: 'Ben Wick', ip: '198.51.100.9' });
  const operator = await signIn(practice, { email: 'operator@example.test', name: 'Night Desk', ip: '198.51.100.10' });
  const near = await conference(a, 'Harbour Watch', { everyone: 'contributor' }), far = await conference(a, 'Tide tables', { everyone: 'contributor' }), corner = await room(a, 'Quiet corner');
  const words = 'The east beacon answered at noon. The wind turned to the north after the second reading, and the fog came back before three.';
  for (let i = 1; i <= 8; i++) await send(b, [asConference(near)], `Reading ${i}`, `${words} Reading ${i}.`);
  const rows = await until('the eight posts', async () => { const got = (await b.ask('GET /api/conferences/:id/posts', { id: near.id })).rows; return got.length >= 8 && got; }, 60_000);

  /** One stretch: what the page of the member asked, what the objects asked of one another, and the rows. The page is quiet before and after. */
  const stretch = async (name, act, { quiet = 7_000 } = {}) => {
    await rest(3_000);
    await take();
    const began = Date.now(), from = practice.lines.length;
    const { fell } = (await act()) ?? {};
    await rest(quiet);
    const log = practice.lines.slice(from).map((l) => (typeof l.message === 'string' ? l.message : JSON.stringify(l.message)));
    const { doors, calls, rang, rows: stores } = await take(), mine = {}, others = {}, byMe = {}, byOthers = {}, byObject = {};
    const add = (list, name, many) => { list[name] = (list[name] ?? 0) + many; };
    for (const [door, many] of Object.entries(doors)) { const [who, ...address] = door.split(' '); add(who === me.id ? mine : others, address.join(' '), many); }
    // The caller is an object, « Person », or a door with the person who knocked, « p_… GET /api/desk ».
    for (const [call, many] of Object.entries(calls)) {
      const [by, to] = call.split(' > '), [who, method] = by.split(' ');
      if (!method) add(byObject, call, many); else add(who === me.id ? byMe : byOthers, to, many);
    }
    // A board that fails counts other things than a board that works, so its faults are said beside the figures.
    const faults = log.filter((text) => /"event":"failed"/.test(text)).map((text) => text.slice(0, 300));
    say('fact', { store: 'Page', what: name, seconds: Math.round((Date.now() - began) / 1000), doors: mine, calls: byMe, others, theirs: byOthers, objects: byObject, alarms: rang, rows: stores,
      ...(fell && { fell: fell.length }), ...(faults.length && { faults }), log: { lines: log.length, bytes: log.reduce((sum, text) => sum + text.length, 0) } });
  };

  // The page keeps a list of its lines, so that a stretch can close them.
  await a.page.raw.addInitScript(() => {
    const Real = window.WebSocket;
    window.loadLines = [];
    window.WebSocket = class extends Real { constructor(...given) { super(...given); window.loadLines.push(this); } };
  });
  // What was just made is told to every page once more, ten seconds later. It belongs to no stretch.
  await rest(15_000);
  await stretch('the page opens: the Desktop', () => a.reload(), { quiet: 12_000 });
  await stretch('it opens Conferences, then a conference', () => openConference(a, near));
  await stretch('it reads three posts', async () => { for (const row of rows.slice(-3)) { await openPost(a, near, row, row.subject); await rest(2_500); } });
  await stretch('it answers one', async () => {
    await a.press('reply-conference');
    await a.window('compose');
    // Typed as people type: a few words, a pause, and again. The page keeps the draft meanwhile.
    for (const part of ['I heard it too, ', 'from the old wharf. ', 'I will listen again tomorrow.']) { await a.page.raw.keyboard.type(part, { delay: 40 }); await rest(4_000); }
    await a.type('body', words, { win: 'compose' });
    await sendIt(a);
  }, { quiet: 12_000 });
  await stretch('it enters a room and says three lines', async () => { await openRoom(a, corner); for (let i = 1; i <= 3; i++) { await speak(a, corner, `Line ${i}`); await rest(8_000); } });
  await stretch('it stays open for a minute, and nobody does anything', () => rest(60_000), { quiet: 0 });
  await stretch('somebody speaks in the room', () => b.ask('POST /api/rooms/:id/lines', { id: corner.id }, { id: crypto.randomUUID(), text: 'The fog is back.' }));
  // As a release does: every line closes in the same instant, and the board still answers. The page opens them again by itself.
  await stretch('every line of the page falls at once', async () => ({ fell: await a.page.raw.evaluate(() => {
    const open = window.loadLines.filter((line) => line.readyState === 1);
    for (const line of open) line.close(4000);
    return open.map((line) => new URL(line.url).pathname);
  }) }), { quiet: 20_000 });
  // A room with somebody in it looks at its lines three times a minute. The page leaves, so that the stretches that follow count nothing of it.
  await a.press('close', { win: `room-${corner.id}` });
  await a.shut(`room-${corner.id}`);
  await rest(30_000);
  await stretch('somebody posts in the conference that is open on the screen', () => send(b, [asConference(near)], 'Reading 9', words), { quiet: 15_000 });
  await stretch('somebody posts in another conference', () => send(b, [asConference(far)], 'High water', words), { quiet: 15_000 });
  await stretch('a letter arrives', () => send(b, [asPerson(me)], 'Fog signals', words), { quiet: 12_000 });
  await stretch('a notice for everybody', () => operator.ask('POST /api/ops/notices', {}, { text: 'The board rests tonight from two to three.', mail: false }), { quiet: 15_000 });
  await stretch('it asks for the tree again', () => a.ask('GET /api/desk/board'));
  await stretch('a search for one word', () => a.ask('GET /api/search', {}, { q: 'beacon', where: 'all' }));
  await stretch('three letters of a name are typed', async () => { for (const q of ['b', 'be', 'ben']) await a.ask('GET /api/address', {}, { q }); });
  await stretch('the page closes', () => a.page.close(), { quiet: 12_000 });
  failed = false;
} catch (error) { console.error(String(error?.stack ?? error)); process.exitCode = 1; } finally {
  await t.end(failed).catch(() => undefined);
  await place.close();
  if (!failed) rmSync(out, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); else console.error(`the pictures of the fault are in ${join(out, 'shots')}`);
}
