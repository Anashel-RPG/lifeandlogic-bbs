// follows: proof
// 29 · Two people talk in two rooms at once.
// Red when: the lines of a room stand in another order than their numbers (`a.n - b.n` in `laid`, workers/bbs/app/chat/log.ts),
// or a new line takes somebody who reads to the end (`atEnd` in `lay`, workers/bbs/app/chat/talk.ts).
import { INVENTED, room, talk, together, under, until, wait, word } from './kit.mjs';
import { laidIn, openRoom, saidIn, say } from './play.mjs';
export const line = 29, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.7;
/** Runs in both pages: when Enter is pressed on a line, when each line first stands in a room, and which one ever stood there twice. The two pages have the clock of the same computer. */
const clocks = () => {
  const said = {}, seen = {}, twice = []; window.talkTimes = { said, seen, twice };
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.name === 'line') said[e.target.value] = Date.now(); }, true);
  new MutationObserver(() => {
    for (const log of document.querySelectorAll('.chatlog')) {
      const texts = [...log.querySelectorAll('.line p')].map((p) => p.textContent); for (const text of texts) seen[text] ??= Date.now();
      twice.push(...texts.filter((text, i) => texts.indexOf(text) !== i));
    }
  }).observe(document.body, { childList: true, subtree: true });
};
/** Runs in the page of a reader. `to`: how far down the talk they go. It gives the height that is out of sight, and the first line that shows whole, with its place. */
const reading = ({ win, to }) => {
  const log = document.querySelector(`#w-${win} .chatlog`), most = log.scrollHeight - log.clientHeight; if (typeof to === 'number') log.scrollTop = Math.round(most * to);
  const top = log.getBoundingClientRect().top, first = [...log.querySelectorAll('[data-key]')].find((e) => e.getBoundingClientRect().top >= top);
  return { most, at: [first?.dataset.key, Math.round(first?.getBoundingClientRect().top - top)] };
};
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), both = [a, b], rooms = [await room(a, word('North ')), await room(b, word('South '))], [one, two] = rooms,
    [na, nb] = [`person:${(await a.me()).id}`, `person:${(await b.me()).id}`];
  const here = async (seat, r) => [...new Set((await seat.all(`${INVENTED.guests} [data-item^="person:"], ${INVENTED.guests}[data-item^="person:"]`,
    { win: `room-${r.id}`, every: true })).map((h) => h.item))].sort();
  const shows = (seat, r, who, ms) => until(`the names of ${who.length} in « ${r.name} » for ${seat.called}`, async () => String(await here(seat, r)) === String([...who].sort()), ms);
  for (const s of both) for (const r of rooms) await openRoom(s, r);
  for (const s of both) for (const r of rooms) await shows(s, r, [na, nb]); t.must(true, 'each of the two rooms shows A and B');

  // both talk at the same time, in the two rooms in turn
  for (const s of both) await s.page.eval(clocks); const said = rooms.map(() => ({ a: [], b: [] }));
  const speak = (from, to) => async () => {
    for (let i = 0; i < 8; i++) {
      const text = `${from.who}${i} ${word('line')}`; await say(from, rooms[i % 2], text); said[i % 2][from.who].push(text);
      await to.see(INVENTED.lineOfTalk, { win: `room-${rooms[i % 2].id}`, text, every: true }); await wait(700);
    } };
  await together(speak(a, b), speak(b, a));
  const told = []; for (const s of both) told.push(await s.page.eval(() => window.talkTimes));
  const texts = said.flatMap((r) => [...r.a, ...r.b]), times = texts.flatMap((text) => told.map(({ seen }) => seen[text] - (told[0].said[text] ?? told[1].said[text]))),
    slow = under(times, 1);
  t.must(times.length === 32 && times.every(Number.isFinite) && slow <= 2000, `16 lines, for both: the slowest one stood on the screen ${slow} ms after Enter`);
  t.same(told.map((x) => x.twice), [[], []], 'no line ever stood twice in a room, not even for a moment');
  for (const [i, r] of rooms.entries()) {
    const board = await saidIn(a, r);
    for (const who of ['a', 'b']) t.same(board.map((l) => l.text).filter((x) => x.startsWith(who)), said[i][who], `the board has each line of ${who.toUpperCase()} once, in the order of the talk`);
    for (const s of both) {
      const lines = await until('the numbers of the lines', async () => { const all = await laidIn(s, r); return all.every(Boolean) && all; });
      t.same(lines, board.map((l) => l.item), `${s.called} sees the same lines, once each, in the order of the board`);
    } }
  await t.picture(a, 'rooms');

  // who is there, when somebody leaves one room of the two
  await b.press('close', { win: `room-${two.id}` }); await shows(a, two, [na], 2 * a.long); await shows(a, one, [na, nb]);
  t.must(true, 'B closes the second room: A is alone there, and both are still in the first one');

  // an older line stays under the eyes of who reads it, in the middle of the talk and at its beginning
  const fill = (from) => async () => { for (let i = 0; i < 15; i++) { const { wait: next } = await talk(from, one.id, `filler ${from.who}${i}`); await wait(Math.max(next ?? 0, 300)); } };
  await together(fill(a), fill(b)); const win = `room-${one.id}`, look = (to) => b.page.eval(reading, { win, to });
  await b.see(INVENTED.lineOfTalk, { win, text: 'filler a14', every: true }); await b.see(INVENTED.lineOfTalk, { win, text: 'filler b14', every: true });
  for (const [to, where] of [[0.5, 'in the middle'], [0, 'at the beginning']]) {
    const { most } = await look(to); t.must(most > 50, 'the room has more lines than its window shows'); await wait(300); const before = await look();
    for (let i = 0; i < 3; i++) { const text = word('while you read '), { wait: next } = await talk(a, one.id, text);
      await b.see(INVENTED.lineOfTalk, { win, text, every: true }); await wait(next ?? 0); }
    await wait(500); t.same((await look()).at, before.at, `three lines come, and what B reads ${where} of the talk does not move`); }
  await t.picture(b, 'reading');
  return `16 lines in two rooms, each once and in order, the slowest in ${slow} ms`;
}
