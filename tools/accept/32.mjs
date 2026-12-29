// follows: proof
// 32 · A search finds what A may open, says where it lives, and goes from one result to the next.
// Red when: a place forgets the conference that holds another one (`wayTo` in `placeOf`, workers/bbs/src/search/reach.ts).
// A post that waits is kept back twice, so its leak takes two faults: its words reach the Index (workers/bbs/src/conf/posts.ts), and `readNow` takes a post that is not `live`
// (workers/bbs/src/search/doors.ts).
import { asConference, conference, draft, item, letter, mailOf, post, role, rowOf, send, until, word } from './kit.mjs';
import { find } from './play.mjs';
export const line = 32, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { b: 2, c: 1 }, after = [1, 2, 3], minutes = 0.3;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), w = word('albatross'), outer = await conference(b, word('Outer ')),
    inner = await conference(b, word('Nested '), { parent: outer.id }), judged = await conference(c, word('Held '), { hidden: true, supervised: true });
  await role(c, judged, a, 'reader'); await role(c, judged, b, 'contributor');
  // one word in four places: a nested conference, the mail of A, the mail of B, and a post that waits
  const texts = { nested: word('nested '), mail: word('mine '), other: word('theirs '), pending: word('waiting ') };
  const row = await post(b, inner, texts.nested, `One ${w} over the bay.`); await letter(c, [a], texts.mail, `Another ${w}.`);
  await letter(c, [b], texts.other, `A secret ${w}.`); await send(b, draft([asConference(judged)], texts.pending, `A held ${w}.`));
  const held = await until('the held post', () => rowOf(c, judged.id, texts.pending)); t.same(held.state, 'pending', 'the word stands in four places, and the fourth one waits for C');
  // Another post enters the same closed conference after the held one. When A finds its word, the board has had the time to give the held one away.
  const later = word('lighthouse'); await post(c, judged, word('Later '), `A ${later}.`);
  const ask = async (seat, q) => (await seat.ask('GET /api/search', {}, { q, where: 'all' })).hits.map((h) => [h.subject, h.place]).sort();
  const way = `Conferences › ${outer.name} › ${inner.name}`, two = [[texts.nested, way], [texts.mail, 'MailBox']].sort();
  await until('the words of the later post', async () => (await ask(a, later)).length === 1, 4 * a.long);
  await until('the words of the nested post', async () => (await ask(a, w)).length >= 2, 4 * a.long);
  t.same(await ask(a, w), two, 'the board gives A the nested post and the letter of A, each with the place where it lives, and nothing of B or of what waits');
  const theirs = (await ask(b, w)).map(([subject]) => subject);
  t.must(theirs.includes(texts.other) && !theirs.includes(texts.mail), 'the same question of B finds the letter of B, and not the one of A');

  // the same on the screen
  const own = await mailOf(a, texts.mail), things = [{ id: `letter:${own.id}`, short: 'MailBox', whole: 'MailBox', subject: texts.mail, win: 'read' },
    { id: `post:${inner.id}:${row.n}`, short: inner.name, whole: way, subject: texts.nested, win: 'post' }];
  await find(a, w); for (const x of things) await a.see(item(x.id), { win: 'results', ms: a.long }); // it says « Searching… » first
  const rows = async () => (await a.all('[data-item]', { win: 'results', every: true })).map((h) => h.item), order = (await rows()).map((id) => things.find((x) => x.id === id));
  t.same([...await rows()].sort(), things.map((x) => x.id).sort(), 'the window shows these two results and no other');
  for (const x of things) {
    const { text, label } = await a.see(item(x.id), { win: 'results' }); t.must(text.includes(x.short) && label.includes(x.whole), `the row of « ${x.subject} » names its place, and reads it whole`);
    await a.pick(x.id, { win: 'results' }); await a.see('#results-place', { win: 'results', text: `of 2 · ${x.whole}` }); }
  t.must(true, 'the foot of the window says the whole place of the chosen result'); await t.picture(a, 'results');
  const [first, second] = order; await a.open(first.id, { win: 'results', shows: first.win }); await a.see('', { win: first.win, text: first.subject });
  await a.press('next', { win: first.win }); await a.see('', { win: second.win, text: second.subject }); await a.see('#results-place', { win: 'results', text: `2 of 2 · ${second.whole}` });
  t.must(true, 'Next goes from the first result to the second');

  // what waits comes to A with the yes of C, and never before
  t.same(await ask(a, w), two, 'at the end A still finds these two alone'); await c.ask('POST /api/conferences/:id/decide', { id: judged.id }, { n: held.n, yes: true });
  await until('the approved post', async () => (await ask(a, w)).some(([subject, at]) => subject === texts.pending && at === `Conferences › ${judged.name}`), 4 * a.long);
  t.must(true, 'once C approves the fourth one, A finds it too');
  return `« ${w} » is in four places: A finds the two that A may open, and the third one after its approval`;
}
