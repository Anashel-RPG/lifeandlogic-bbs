// follows: proof, ceiling
// 55 · Fifty people on fifty lines for ten minutes, in the practice place. The billed time comes from the vendor: its answer is in the record 55-billed, as it came, and this script reads it.
// Red when: hub-core/object/lines.ts opens a line with `accept()`, so that no object ever sleeps, or a line of talk of src/chat/room.ts reaches somebody twice or never.
// The vendor's answer counts when three objects had two hundred messages each on their lines: an object that nobody speaks to sleeps by itself, and proves nothing.
import { HERE } from '#hub-core/page/closing';
import { Thin, id, together, until, wait, word } from './kit.mjs';
export const line = 55, place = 'both', needs = [], letters = {}, after = [], minutes = { live: 0.1, practice: 13 };
const MINUTES = 10, LONGEST = 15, LEAST = 200, DAY = 86_400_000, OBJECT = 0.128; // the vendor counts an object as 128 MB, and gives its time in GB-seconds: 0.128 for one second
export async function run(t) { return t.where === 'live' ? billed(t) : crowd(t); }
async function billed(t) {
  const { proof, time } = t.record('billed'), { from, to, answer } = proof, wall = Date.parse(to) - Date.parse(from);
  // A longer time would hide an object that never sleeps: its hours alone would be counted too.
  t.must(wall >= MINUTES * 60_000 && wall <= LONGEST * 60_000 && Date.parse(to) <= Date.parse(time) && answer && !answer.errors?.length, `the vendor answers for ${wall / 60_000} minutes, from ${from} to ${to}`);
  const objects = (answer.data?.viewer?.accounts?.[0]?.durableObjectsPeriodicGroups ?? []).map(({ dimensions, sum }) => ({ name: dimensions?.name || dimensions?.objectId,
    messages: sum.inboundWebsocketMsgCount + sum.outboundWebsocketMsgCount, share: sum.duration / OBJECT * 1000 / wall })).filter((o) => o.messages > 0).sort((x, y) => y.messages - x.messages),
    busy = objects.filter((o) => o.messages >= LEAST), numbers = busy.map((o) => o.messages).join(', ') || 'none';
  t.must(busy.length >= 3, `three objects at least had ${LEAST} messages or more on their lines in that time: ${numbers}`);
  t.must(objects.every((o) => o.name && o.share > 0), `each of the ${objects.length} objects that had a message has its billed time`);
  const most = Math.max(...objects.map((o) => o.share)); t.must(most < 0.25, `the objects sleep between messages: ${Math.round(most * 100)} % of the time billed at most`);
  return `${busy.length} objects with ${numbers} messages on their lines, ${Math.round(most * 100)} % of the time billed at most`;
}
async function crowd(t) {
  // The letters of one day are counted, and newcomers get three quarters of them. So the first ones joined yesterday, and the clock is the real one for the ten minutes.
  const place = await t.own({ clock: Date.now() - DAY }), { clock, hand } = place.practice, all = [];
  for (let i = 0; i < 50; i += 10) {
    if (i === 30) await clock.release();
    all.push(...await Promise.all(Array.from({ length: 10 },
      (_, j) => new Thin(place, `line-${i + j}@example.test`, `Caller ${word('n')}`, { ip: `198.51.100.${i + j + 1}`, country: 'CA' }).enter())));
  }
  t.same(all.length, 50, 'fifty people signed in');
  const room = await all[0].must('POST', '/api/rooms', { name: word('Crowd '), about: '', hidden: false }), heard = all.map(() => []), cut = [], refused = [];
  const lines = await Promise.all(all.map((p, i) => p.line(`/api/rooms/${room.id}/line`,
    (m) => { if (m?.say === 'lines') heard[i].push(...m.lines.filter((l) => l.kind === 'said').map((l) => l.id)); }, () => cut.push(`room ${i}`))));
  const own = await Promise.all(all.map((p, i) => p.line('/api/line', () => {}, () => cut.push(`own ${i}`))));
  t.must(lines.length === 50 && own.length === 50, 'fifty lines of the room are open, beside fifty of their own');
  // Each page says that it is there every ten seconds, as liveLine of hub-core does.
  const alive = setInterval(() => { for (const l of [...lines, ...own]) l.say(HERE); }, 10_000), said = [], end = Date.now() + MINUTES * 60_000;
  const speak = async (p, i) => { const it = id(), r = await p.call('POST', `/api/rooms/${room.id}/lines`, { id: it, text: `${i} speaks` });
    if (r.status < 400) said.push(it); else refused.push(r.status); return it; };
  try {
    await together(...all.map((p, i) => async () => { await wait(i * 600); while (Date.now() < end) { await speak(p, i); await wait(30_000); } }));
    await wait(5000);
    t.must(said.length >= 900, `${said.length} lines were said in ${MINUTES} minutes`); t.same(refused, [], 'none was refused');
    t.same(cut, [], 'the hundred lines stayed open to the end');
    const lost = () => heard.reduce((n, h) => n + said.filter((s) => !h.includes(s)).length, 0), twice = heard.reduce((n, h) => n + h.length - new Set(h).size, 0);
    t.same([lost(), twice], [0, 0], 'each person heard each line, once');
    // Nobody speaks for a moment: the room falls asleep with its fifty lines open, and the next line wakes it.
    const it = (await hand.objects()).find((o) => o.class === 'Room' && o.name?.endsWith(room.id)), born = async () => (await hand.births())[`Room/${it?.id}`] ?? 0, before = await born();
    await wait(25_000); const last = await speak(all[0], 0); await until('the line after the silence, for everybody', () => heard.every((h) => h.includes(last)));
    t.must(before > 0 && await born() > before, 'the room slept with its fifty lines open, and woke for the next line'); t.same(cut, [], 'no line was cut by its sleep');
  } finally { clearInterval(alive); for (const l of [...lines, ...own]) l.close(); }
  return `${said.length} lines × 50 people, 0 lost, 0 twice, and the room sleeps between them`;
}
