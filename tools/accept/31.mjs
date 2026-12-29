// follows: proof
// 31 · A closed laptop leaves the room, and finds the missed lines once each.
// Red when: a page that says nothing keeps its place (`now - beat < SILENT` in `standOf`, workers/bbs/src/chat/rule.ts),
// or a line that opens again gives nothing of what was missed (`#missed` in `fetch`, workers/bbs/src/chat/room.ts).
import { INVENTED, item, room, talk, timed, until, wait, word } from './kit.mjs';
import { laidIn, openRoom, saidIn, say } from './play.mjs';
export const line = 31, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 1;
/** Runs in B's page: the longest time in which no script ran. A page that is loaded again loses it. */
const pulse = () => { const it = { last: Date.now(), gap: 0 }; window.pulse = it;
  setInterval(() => { const now = Date.now(); it.gap = Math.max(it.gap, now - it.last); it.last = now; }, 500); };
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), r = await room(a, word('Late ')), win = `room-${r.id}`, him = await b.me(),
    seen = `${INVENTED.guests} ${item(`person:${him.id}`)}, ${INVENTED.guests}${item(`person:${him.id}`)}`;
  for (const s of [a, b]) await openRoom(s, r); await a.see(seen, { win }); const first = word('before '); await say(a, r, first);
  await b.see(INVENTED.lineOfTalk, { win, text: first }); await b.page.eval(pulse); await wait(2000);
  // The lid closes: no script of the page runs any more, and no line says that it ends. The board hears nothing at all.
  b.browser.network.deaf(); await b.page.send('Debugger.enable'); await b.page.send('Debugger.pause');
  const ms = await timed(() => a.gone(seen, { win, ms: 61_000 })); t.must(ms <= 60_000, `B left the list ${Math.round(ms / 1000)} s after the lid was closed`);
  const missed = [];
  for (let i = 0; i < 5; i++) { missed.push(word(`missed ${i} `)); const { wait: next } = await talk(a, r.id, missed[i]); await wait(Math.max(next ?? 0, 400)); }
  // The lid opens: the page goes on first, and its network comes back a moment later.
  await b.page.send('Debugger.resume'); await b.page.send('Debugger.disable'); await wait(2000); await b.net(true);
  for (const text of missed) await b.see(INVENTED.lineOfTalk, { win, text, every: true, ms: 60_000 });
  const beat = await b.page.eval(() => window.pulse);
  t.must(beat?.gap >= ms, `the page of B stood still for ${Math.round(beat?.gap / 1000)} s, then went on where it was`);
  const live = word('after '); await say(a, r, live); await b.see(INVENTED.lineOfTalk, { win, text: live, every: true });
  const board = await saidIn(a, r); t.same(board.map((l) => l.text), [first, ...missed, live], 'the room has the seven lines');
  t.same(await laidIn(b, r), board.map((l) => l.item), 'B sees the five missed lines among them, once each and in their order');
  await a.see(seen, { win, ms: 2 * a.long }); t.must(true, 'B is back in the list'); await t.picture(b, 'back');
  return `B left ${Math.round(ms / 1000)} s after the lid was closed, and found ${missed.length} missed lines, once each`;
}
