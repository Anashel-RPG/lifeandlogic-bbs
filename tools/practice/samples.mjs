// follows: place, simple
// The invented members and messages of the practice place. They enter by the same doors as everybody, and nothing is written in a store by hand.
// A door that this commit does not have yet is named at the end, and the rest goes on.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Night Desk is the operator. Alex Grant is the member whose page the pictures show. */
export const PEOPLE = [
  { email: 'operator@example.test', name: 'Night Desk', location: 'Harbour Point', about: 'I keep the board running.', ip: '198.51.100.1' },
  { email: 'alex@example.test', name: 'Alex Grant', location: 'Harbour Point', about: 'Radio club member. On watch after 8 PM.', ip: '198.51.100.2' },
  { email: 'mara@example.test', name: 'Mara Chen', location: 'Old Wharf', about: 'I listen to the beacons and write down the times.', ip: '198.51.100.3' },
  { email: 'jon@example.test', name: 'Jon Bell', location: 'East Dock', about: 'I repair small boats.', ip: '198.51.100.4' },
  { email: 'jo@example.test', name: 'Jo Park', location: 'Library Hill', about: 'I look after the beacon tests.', ip: '198.51.100.5' },
  { email: 'lea@example.test', name: 'Lea Klein', location: 'North Pier', about: 'I draw the tide charts.', ip: '198.51.100.6' },
];
export const INVITED = PEOPLE.map((p) => p.email).join(',');
const WATCH = { by: 'Night Desk', name: 'Harbour Watch', about: 'What we see and hear from the shore.' };
/** In the order of the hours. `read`: Alex has read it. The hours are those of Montréal, and count only when the clock is stopped for the pictures. */
const WRITTEN = [
  { at: '12-14T10:00', by: 'Night Desk', to: 'Alex Grant', subject: 'Welcome to {board}', body: 'Double-click Conferences to find the discussion groups.', read: true },
  { at: '12-15T09:00', by: 'Night Desk', in: 'news', subject: 'Friday line maintenance', body: 'The board will be offline from 1 to 2 AM.' },
  { at: '12-15T09:10', by: 'Night Desk', in: 'library', subject: 'Station logs', body: 'Two evenings of signal reports.', file: 'logs' },
  { at: '12-15T09:20', by: 'Mara Chen', in: 'library', subject: 'Beacon check', body: 'Radio test', file: 'sound' },
  { at: '12-15T09:30', by: 'Jon Bell', in: 'library', subject: 'Harbour scope', body: 'The scope of the harbour, without sound.', file: 'movie' },
  { at: '12-15T09:40', by: 'Night Desk', in: 'library', subject: 'Harbour at night', body: 'The lighthouse, seen from the pier.', file: 'picture' },
  { at: '12-16T05:00', by: 'Jon Bell', in: 'Harbour Watch', subject: 'Missing red buoy', body: 'Please post sightings in this conference.', read: true },
  { at: '12-16T06:10', by: 'Lea Klein', to: 'Alex Grant', subject: 'Re: Weather reports', body: 'A light wind from the southeast.', read: true },
  { at: '12-16T06:30', by: 'Alex Grant', to: 'Jo Park', subject: 'New dial-in number', body: 'The new directory is ready.' },
  { at: '12-16T07:48', by: 'Jon Bell', to: 'Alex Grant', subject: 'Tide chart • December', body: 'The revised chart is in the file library.', file: 'picture' },
  { at: '12-16T08:12', by: 'Mara Chen', to: 'Alex Grant', subject: 'Tonight’s radio check', file: 'sound',
    body: 'Can you join the lighthouse net at 8?\n\nWe will test the north aerial first. The tide chart is in the library.\n\nMara' },
  { at: '12-16T09:16', by: 'Jo Park', in: 'Harbour Watch', subject: 'Beacon test schedule', body: 'We will test the east beacon at noon. Who can listen from the old wharf?', file: 'movie' },
  { at: '12-16T09:20', by: 'Mara Chen', say: 'Has the fog lifted yet?' },
  { at: '12-16T09:21', by: 'Jon Bell', say: 'Clear to the west.' },
  { at: '12-16T09:22', by: 'Mara Chen', say: 'Meet on the pier at six.' },
  { at: '12-16T09:45', by: 'Mara Chen', in: 'Harbour Watch', subject: 'Re: Beacon test schedule', body: 'I can hear it from the library.', answers: 'Beacon test schedule' },
];
/** The dates of Alex, in the week of Monday 13 December 1999: the day, the hour, the title, the place, the note. */
const DATES = [
  [0, 9, 'Radio net', 'With Mara Chen', 'Check the eastern aerial on channel 3.'],
  [1, 12, 'Beacon test', 'With Jo Park', 'Listen for the beacon from the old wharf.'],
  [2, 10, 'Mail call', 'With Lea Klein', 'Sort the messages from the overnight exchange.'],
  [3, 13, 'Wharf visit', 'With Jon Bell', 'Meet at the foot of the pier with the tide chart.'],
  [4, 11, 'Club meeting', 'With Night Desk', 'Bring this week’s signal reports to the clubhouse.'],
];
const HOUR = 3_600_000, DAY = 24 * HOUR, hourOf = (at) => Date.parse(`1999-${at}:00-05:00`);

/** A tone of two seconds, made on the spot: the repository holds no sample file. */
function tone() {
  const rate = 8000, n = rate * 2, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(40 * Math.sin((i * 2 * Math.PI * 440) / rate));
  return b;
}
/** The sample files: the four files of a given folder, or one tone. */
export function mediaOf(folder) {
  if (!folder) return { sound: { name: 'Beacon-check.wav', bytes: tone() } };
  const all = { picture: 'Harbour-at-night.jpg', movie: 'Harbour-scope.mp4', sound: 'Beacon-check.wav', logs: 'Station-logs.zip' };
  for (const name of Object.values(all)) if (!existsSync(join(folder, name))) throw new Error(`no sample file « ${name} » in ${folder}`);
  return Object.fromEntries(Object.entries(all).map(([kind, name]) => [kind, { name, bytes: readFileSync(join(folder, name)) }]));
}

export class Refusal extends Error { constructor(door, status, said) { super(`${door} answers ${status} ${said?.error ?? ''} ${said?.why ?? ''}`.trim()); this.status = status;
  this.door = door; this.why = said?.error; } }

/** A person who has no browser: one network, one cookie, and the doors by their name in the code: `ask('POST /api/rooms/:id/lines', { id }, { … })`.
 *  `patient`: a door that says « try again », as on a computer with much work, is asked again, four times at most. */
export function visitor(place, { ip, country = 'CA', patient = false } = {}) {
  const net = place.as({ ip, country }), jar = new Map();
  const person = {
    net, get cookie() { return [...jar].map(([k, v]) => `${k}=${v}`).join('; '); },
    get headers() { return { origin: place.url, ...(jar.size ? { cookie: person.cookie } : {}) }; },
    async ask(door, params = {}, input, tries = patient ? 4 : 0) {
      const [method, path] = door.split(' '), at = path.replace(/:(\w+)/g, (_, key) => encodeURIComponent(params[key])), read = method === 'GET';
      const query = read && input ? `?${new URLSearchParams(Object.entries(input).map(([k, v]) => [k, String(v)]))}` : '';
      const r = await net.fetch(at + query, { method, headers: { ...person.headers, ...(read ? {} : { 'content-type': 'application/json' }) },
        ...(read ? {} : { body: JSON.stringify(input ?? {}) }) });
      for (const line of r.headers.getSetCookie()) { const [, name, value] = /^([^=]+)=([^;]*)/.exec(line); if (/max-age=0\b/i.test(line) || !value) jar.delete(name); else jar.set(name, value); }
      const text = await r.text();
      let said = null;
      try { said = JSON.parse(text); } catch { /* a page, or nothing */ }
      if (tries && r.status === 503 && said?.error === 'TRY_AGAIN') { await new Promise((go) => { setTimeout(go, 1000); }); return person.ask(door, params, input, tries - 1); }
      if (!r.ok) throw new Refusal(door, r.status, said);
      return said;
    },
    line: (path) => net.line(path, { headers: person.headers }),
    /** Uploads by the doors, part after part, and gives the number of the file. */
    async upload({ name, bytes }) {
      const id = crypto.randomUUID(), up = await person.ask('POST /api/files', {}, { id, name, size: bytes.length });
      for (let n = 1, at = 0; at < bytes.length; n++, at += up.part) {
        const r = await net.fetch(`/api/files/${id}/parts/${n}`,
          { method: 'PUT', headers: { ...person.headers, 'content-type': 'application/octet-stream' }, body: bytes.subarray(at, at + up.part) });
        if (!r.ok) throw new Refusal('PUT /api/files/:id/parts/:n', r.status, await r.json().catch(() => null));
      }
      const done = await person.ask('POST /api/files/:id/finish', { id }, {});
      if (done.state !== 'ready') throw new Error(`the file ${name} is ${done.state} ${done.why ?? ''}`);
      return id;
    },
  };
  return person;
}

/** What a letter carries after the « # » of its link. */
export const linkIn = (letter) => /https:\/\/[^\s"<>]+\/sign-in(?:\?app=\w+)?#([^\s"<>&]+)/.exec(`${letter.text}\n${letter.html.replaceAll('&amp;', '&')}`)?.[1] ?? null;

/** Waits for what an object sends to another one, a minute at most. A first try that failed waits for its hour: when the clock stands still, it moves ten seconds for it. */
async function soon(what, clock, test) {
  for (let i = 1, end = Date.now() + 60_000; Date.now() < end; i++) {
    const got = await test();
    if (got) return got;
    if (clock && i % 20 === 0) await clock.move(10_000);
    await new Promise((go) => { setTimeout(go, 150); });
  }
  throw new Error(`${what} did not arrive in a minute`);
}

/** Signs somebody in by the real letter, and gives them their name when they are new. When no letter comes, it asks for one more. `clock`: a clock that may move for a letter. */
export async function signIn(place, { email, name, ip, lang = 'en', clock = null }) {
  const person = visitor(place, { ip, patient: true }), before = (await place.letters(email)).length;
  const asked = async () => { await person.ask('POST /sign-in/ask', {}, { email, lang, next: '/' });
    return soon(`the letter to ${email}`, clock, async () => (await place.letters(email))[before]); };
  const link = linkIn(await asked().catch((e) => { if (e instanceof Refusal) throw e; return asked(); }));
  if (!link) throw new Error('the letter has no link to the sign-in page');
  await person.ask('POST /sign-in', {}, { link });
  const { me } = await person.ask('GET /api/hello');
  if (me?.standing === 'new') await person.ask('POST /api/join', {}, { name, listed: true, online: true, sixteen: true, rules: true, lang, zone: 'America/Toronto' });
  return Object.assign(person, { email, name, me: (await person.ask('GET /api/hello')).me });
}

/** Writes a message as the page does: a draft that is saved, then sent. A message that waits its turn leaves before this returns, when the clock may move. */
export async function send(person, to, subject, body, { files = [], parent = null, clock = null } = {}) {
  const id = crypto.randomUUID(), draft = { id, rev: 0, to, cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject, body, files, parent, priority: 'normal', at: Date.now() };
  const { rev } = await person.ask('PUT /api/drafts/:id', { id }, draft), sent = await person.ask('POST /api/drafts/:id/send', { id }, { rev });
  if (sent.state === 'waiting' && clock && sent.leaves > clock.now()) await clock.move(sent.leaves - clock.now());
  return sent;
}
/**
 * Plants the samples. `folder`: the folder of the four sample files. `timed`: the clock of the place is held at the hour of each message, for the pictures.
 * { people, conferences, room, missing, refused }
 */
export async function fill(place, { folder, timed = false } = {}) {
  const people = {}, conferences = {}, missing = new Set(), refused = [], media = mediaOf(folder), clock = timed ? place.clock : null;
  let room = null;
  const step = async (what, work) => {
    try { return await work(); } catch (e) {
      if (e instanceof Refusal && ((e.status === 404 && !e.why) || e.status === 405)) missing.add(e.door); else refused.push(`${what}: ${e.message}`);
      return null;
    }
  };
  if (timed) await clock.hold(hourOf('12-10T09:00'));
  for (const p of PEOPLE) {
    const person = await step(`${p.name} signs in`, () => signIn(place, { ...p, clock }));
    if (!person) { if (missing.has('POST /sign-in/ask')) break; continue; }
    people[p.name] = person;
    await step(`the profile of ${p.name}`, () => person.ask('PUT /api/people/me', {}, { name: p.name, location: p.location, about: p.about }));
  }
  const operator = people['Night Desk'], alex = people['Alex Grant'];
  if (!operator || !alex) return { people, conferences, room, missing: [...missing], refused };
  const { board } = await operator.ask('GET /api/hello');

  const made = await step(`the conference ${WATCH.name}`, () =>
    operator.ask('POST /api/conferences', {}, { name: WATCH.name, about: WATCH.about, parent: null, hidden: false, supervised: false }));
  if (made) {
    conferences[WATCH.name] = made;
    await step('its readers', () => operator.ask('PUT /api/conferences/:id', { id: made.id }, { everyone: 'contributor', visitors: 'reader' }));
  }
  const tree = await step('the tree of the board', () => soon('the first conferences', clock, async () => {
    const got = await alex.ask('GET /api/desk/board'); return ['news', 'library'].every((k) => got.conferences.some((c) => c.kind === k)) && got; })
    .then(async (first) => { if (!timed) return first;
      // The conferences come one after the other. The list is whole when a second passes and it is still the same.
      for (let was = first, i = 0; ; i++) { await new Promise((go) => { setTimeout(go, 1500); }); const now = await alex.ask('GET /api/desk/board');
        if (now.conferences.length === was.conferences.length || i > 20) return now; was = now; } }));
  for (const c of tree?.conferences ?? []) {
    if (c.kind !== 'talk') conferences[c.kind] = c;
    // The board of the pictures has one conference to talk in.
    else if (timed && c.id !== made?.id) await step(`the end of ${c.name}`, () => operator.ask('DELETE /api/conferences/:id', { id: c.id }, { sure: true }));
  }
  room = tree?.rooms[0] ?? null;

  const rows = async (id) => (await alex.ask('GET /api/conferences/:id/posts', { id })).rows;
  for (const w of WRITTEN) {
    const by = people[w.by], subject = w.subject?.replace('{board}', board.name);
    if (!by || (w.file && !media[w.file] && w.in === 'library')) continue;
    if (timed) await clock.hold(hourOf(w.at));
    if (w.say) { if (room) await step(`a line of ${w.by}`, () => by.ask('POST /api/rooms/:id/lines', { id: room.id }, { id: crypto.randomUUID(), text: w.say })); continue; }
    const c = w.in && conferences[w.in], to = w.in ? c && { kind: 'conference', id: c.id, name: c.name } : people[w.to] && { kind: 'person', id: people[w.to].me.id, name: w.to };
    if (to) await step(`the message « ${subject} »`, async () => {
      // The board writes its own letter of welcome to each new member: the sample of that name would be a second one.
      const came = w.to && (await people[w.to].ask('GET /api/mail')).rows.find((r) => r.subject === subject);
      if (came) { if (w.read) await alex.ask('POST /api/mail/:id/read', { id: came.id }, { read: true }); return; }
      const files = w.file && media[w.file] ? [await by.upload(media[w.file])] : [], answered = w.answers && (await rows(c.id)).find((r) => r.subject === w.answers);
      await send(by, [to], subject, w.body, { files, clock, parent: answered ? { kind: 'post', conference: c.id, n: answered.n } : null });
      const there = await soon(`« ${subject} »`, clock, async () => (w.in ? await rows(c.id) : (await people[w.to].ask('GET /api/mail')).rows).find((r) => r.subject === subject));
      if (w.read) await (w.in ? alex.ask('POST /api/desk/marks', {}, { conference: c.id, read: [there.n] }) : alex.ask('POST /api/mail/:id/read', { id: there.id }, { read: true }));
    });
  }
  const monday = timed ? hourOf('12-13T00:00') : Math.floor(Date.now() / DAY) * DAY + 5 * HOUR;
  for (const [i, [day, hour, title, where, note]] of DATES.entries()) {
    const starts = monday + day * DAY + hour * HOUR, id = crypto.randomUUID();
    await step(`the date « ${title} »`, () => alex.ask('PUT /api/dates/:id', { id },
      { id, title, place: where, note, starts, ends: starts + HOUR, day: null, zone: 'America/Toronto', colour: i, invite: [], conference: null }));
  }
  return { people, conferences, room, missing: [...missing], refused };
}
