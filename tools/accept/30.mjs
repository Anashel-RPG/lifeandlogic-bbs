// follows: proof
// 30 · An invitation refused in silence, one accepted, and a door closed to everybody else.
// Red when: a private room opens to whoever has its number (`#holds(who)` in `#enter`, workers/bbs/src/chat/room.ts),
// or the room hears of a « no » (`answer` in workers/bbs/src/chat/person.ts joins on `yes` alone).
import { INVENTED, face, item, until, wait, word } from './kit.mjs';
import { linesOf } from './play.mjs';
export const line = 30, place = 'live', needs = ['a', 'b', 'c'], letters = {}, after = [1, 2, 3], minutes = 0.3;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), name = word('Two of us '), him = await b.me(); await a.open('desk:chat', { shows: 'chat' });
  const made = a.hear('/api/rooms'); await a.press('new-room', { win: 'chat' }); await a.type('name', name); await a.tick('hidden', true); await a.key('Enter');
  const r = (await made)?.json; t.must(r?.id && r.hidden, 'A opens a private room'); a.place.made.rooms.push(r.id); const win = `room-${r.id}`; await a.window(win);
  const here = async () => (await a.ask('GET /api/rooms/:id', { id: r.id }, {})).here.map((p) => p.id);
  const invite = async () => { await a.press('invite', { win }); await a.window('invite'); await a.pick(`person:${him.id}`, { win: 'invite' }); await a.ok('invite');
    await b.window('invited', { ms: b.long }); await b.see('', { win: 'invited', text: name }); await t.picture(b, 'invited'); };
  await invite(); const before = JSON.stringify([await linesOf(a, r), await here()]), text = await a.text(win); await b.press('decline', { win: 'invited' });
  await b.shut('invited'); await wait(2500);
  t.same(JSON.stringify([await linesOf(a, r), await here()]), before, 'the refusal says nothing in the room'); t.same(await a.text(win), text, 'the window of A did not change');
  await a.never('[role=alert], [role=status]', { text: b.name, for: 800 });
  await b.refused('GET /api/rooms/:id', { id: r.id }, {}); t.must(true, 'after a refusal, the room is closed to B'); await a.press('close', { win: 'invite' }).catch(() => {});
  await invite(); await b.press('accept', { win: 'invited' }); await b.window(win);
  await a.see(`${INVENTED.guests} ${item(`person:${him.id}`)}, ${INVENTED.guests}${item(`person:${him.id}`)}`, { win });
  await until('B in the room', async () => (await here()).includes(him.id)); t.must(true, 'the second yes adds B'); await t.picture(a, 'private');
  // A room that never existed: a number of the same shape. Its line is asked as a page does, and as a plain address.
  const never = r.id.replace(/[a-z0-9]{8,}$/, (s) => [...s].reverse().join('')); t.must(never !== r.id && never.startsWith('r-'), 'C also asks for a room that never existed');
  for (const [path, how] of [['GET /api/rooms/:id'], ['GET /api/rooms/:id/line'], ['GET /api/rooms/:id/line', { line: true }]])
    t.same(face(await c.door(path, { id: r.id }, undefined, how), r.id), face(await c.door(path, { id: never }, undefined, how), never), `${path} answers C as for a room that never existed`);
  await c.refused('POST /api/rooms/:id/lines', { id: r.id }, { id: word('x'), text: 'hello' });
  const up = await c.door('GET /api/rooms/:id/line', { id: r.id }, undefined, { line: true }); t.must(up.status !== 101, 'C cannot open its line, nor speak there');
  t.must(!(await c.door('GET /api/desk/board')).text.includes(r.id), 'the list of rooms of C does not name it');
  return `« ${name} »: one silent refusal, one yes, and C finds no room`;
}
