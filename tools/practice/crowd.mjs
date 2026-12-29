// follows: proof, ceiling
// Fifty people on fifty lines. Each line has its number, and every person counts what arrived: nothing lost, nothing twice.
//   node tools/practice/crowd.mjs --fixture [--people 50] [--minutes 10] [--every 4000]
// On the real board a room is for members, so `persons` gives people who are signed in.
import { startPlace } from './index.mjs';

const rest = (ms) => new Promise((go) => { setTimeout(go, ms); });
/** The doors of a room. Another room gives its own three functions. */
const DOORS = {
  open: (person, room) => person.net.line(`/api/rooms/${room}/line`, { headers: person.headers }),
  say: (person, room, id, text) => person.net.fetch(`/api/rooms/${room}/lines`,
    { method: 'POST', headers: { 'content-type': 'application/json', origin: person.origin, ...person.headers }, body: JSON.stringify({ id, text }) }),
  read: (message) => (message.say === 'lines' ? message.lines.map((l) => l.text) : []),
};

/**
 * { sent, refused, lost, doubled, slowest, births, … }. `persons`: [{ net, headers }] signed-in people. Without it, people without a name.
 * `births`: how many times each room object woke. An object that slept between two lines was born again.
 * `spoil`: the counter forgets one line and reads another one twice, to prove that it counts.
 */
export async function crowd(place, { people = 50, seconds = 600, every = 4000, room = 'r-crowd', persons, doors = DOORS, className = 'Room', spoil = false, tell } = {}) {
  const before = (await place.hand.births())[`${className}/${room}`] ?? 0, t0 = Date.now();
  const all = await Promise.all(Array.from({ length: people }, async (_, i) => {
    const person = { origin: place.url, headers: {}, ...(persons?.[i] ?? { net: place.as({ ip: `198.51.100.${(i % 250) + 1}` }) }), n: i + 1, got: new Map(), sent: [], refused: [], cuts: 0 };
    person.line = await doors.open(person, room);
    person.line.ws.on('message', (data) => { for (const text of doors.read(JSON.parse(String(data)))) person.got.set(text, (person.got.get(text) ?? 0) + 1); });
    person.line.ws.on('close', () => { person.cuts++; });
    for (const m of person.line.said) for (const text of doors.read(m)) person.got.set(text, (person.got.get(text) ?? 0) + 1);
    return person;
  }));
  let slowest = 0;
  const end = Date.now() + seconds * 1000;
  await Promise.all(all.map(async (person) => {
    await rest((every * person.n) / people);
    for (let n = 1; Date.now() < end; n++) {
      const text = `line ${n} of person ${person.n}`, t = Date.now();
      const r = await doors.say(person, room, crypto.randomUUID(), text);
      await r.arrayBuffer();
      slowest = Math.max(slowest, Date.now() - t);
      if (r.ok) person.sent.push(text); else person.refused.push(r.status);
      await rest(Math.max(0, every - (Date.now() - t)));
    }
    tell?.(`person ${person.n}: ${person.sent.length} lines`);
  }));
  const sent = all.flatMap((p) => p.sent);
  for (const limit = Date.now() + 15_000; Date.now() < limit && all.some((p) => sent.some((t) => !p.got.has(t)));) await rest(100);
  if (spoil) { all[0].got.delete(sent[0]); all[0].got.set(sent[1], 2); }
  const lost = all.flatMap((p) => sent.filter((t) => !p.got.has(t)).map((t) => `person ${p.n} never got « ${t} »`)),
    doubled = all.flatMap((p) => [...p.got].filter(([, n]) => n > 1).map(([t]) => `person ${p.n} got « ${t} » twice`));
  const cuts = all.reduce((n, p) => n + p.cuts, 0), refused = all.flatMap((p) => p.refused);
  for (const p of all) p.line.close();
  const births = ((await place.hand.births())[`${className}/${room}`] ?? 0) - before;
  return { people, seconds: Math.round((Date.now() - t0) / 1000), sent: sent.length, received: all.reduce((n, p) => n + p.got.size, 0), refused: refused.length, lost: lost.length,
    doubled: doubled.length, cuts, slowest, births, examples: [...lost, ...doubled].slice(0, 5) };
}

if (process.argv[1] === import.meta.filename) {
  const given = (name, usual) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? usual : Number(process.argv[i + 1]); };
  const place = await startPlace({ from: process.argv.includes('--fixture') ? `${import.meta.dirname}/fixture` : undefined });
  try {
    const r = await crowd(place, { people: given('people', 50), seconds: given('minutes', 10) * 60, every: given('every', 4000) });
    console.log(r);
    process.exitCode = r.lost || r.doubled || r.refused || r.cuts ? 1 : 0;
  } finally { await place.stop(); }
}
