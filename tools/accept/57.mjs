// follows: proof, undo
// 57 · An older commit goes back live, then the one of this run. No row is lost.
// Red when: a step of workers/bbs/src/later.ts changes a table that the older commit reads, or the same commit is put live twice.
import { conference, draft, id, letter, post, room, talk, word } from './kit.mjs';
export const line = 57, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3, 40], makes = { a: 1 }, minutes = 3, alone = true;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(a, word('Way back ')), r = await room(a, word('Way back ')), subject = word('Way back '), rows = [];
  await letter(a, [b], subject); rows.push(await post(b, conf, word('Before '))); await talk(a, r.id, word('before ')); const d = draft([], 'Half', word('half '), { id: id() });
  await b.ask('PUT /api/drafts/:id', { id: d.id }, d);
  // A MailBox of a whole run is longer than a page, and a new message pushes the oldest one of the first page to the second.
  const every = async (s, door) => { const found = []; for (let next = null; ;) { const page = await s.ask(door, {}, next ? { next } : {}); found.push(...page.rows); if (!(next = page.next)) return found; } };
  const all = async () => { const parts = {};
    for (const s of [a, b]) { parts[`${s.who} mail`] = (await every(s, 'GET /api/mail')).map((x) => x.id).sort();
      parts[`${s.who} drafts`] = (await every(s, 'GET /api/drafts')).map((x) => [x.id, x.body]).sort(); const desk = await s.ask('GET /api/desk');
      parts[`${s.who} settings`] = [desk.settings]; parts[`${s.who} shortcuts`] = desk.shortcuts; parts[`${s.who} marks`] = desk.marks; parts[`${s.who} folders`] = (await s.ask('GET /api/mail/folders')).rows.map((x) => x.id); }
    parts.board = (await a.ask('GET /api/desk/board')).conferences.map((c) => [c.id, c.last]);
    parts.posts = (await a.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows.map((x) => [x.n, x.subject]);
    parts.room = (await a.ask('GET /api/rooms/:id', { id: r.id }, {})).lines.map((l) => l.id); parts.log = (await a.ask('GET /api/ops/log', {}, {})).rows.length; return parts; };
  const first = await t.place.health(), was = await all();
  // The last number of a conference grows with the post written in between, so it is compared as a number. The mark of its author grows too: what was read stays read.
  const kept = (m, now) => now.some((x) => x.conference === m.conference && x.upto >= m.upto && m.read.every((n) => n <= x.upto || x.read.includes(n)) && m.unread.every((n) => x.unread.includes(n)));
  const lost = (now) => Object.keys(was).filter((k) => (k === 'board' ? was.board.some(([c, last]) => !now.board.some(([x, n]) => x === c && n >= last))
    : k.endsWith(' marks') ? was[k].some((m) => !kept(m, now[k]))
    : Array.isArray(was[k]) ? was[k].some((x) => !JSON.stringify(now[k]).includes(JSON.stringify(x))) : now[k] < was[k]));
  const old = await t.release('before');
  t.same(lost(await all()), [], 'under the older commit, no row is missing'); rows.push(await post(b, conf, word('During ')));
  t.must(rows[1].n > rows[0].n, 'and the board works');
  const back = await t.release('again'); t.same(back.commit, first.commit, 'the commit of this run is live again');
  const now = await all(); t.same(lost(now), [], 'rows lost: 0'); t.must(now.posts.some(([n]) => n === rows[1].n), 'the post written in between is there too');
  return `${[first, old, back].map((x) => x.commit.slice(0, 10)).join(' → ')}, rows lost: 0`;
}
