// follows: proof
// 8 · A conference, one inside it, and a private one that B cannot even suspect.
// Red when: the private one answers « closed » where a number that never existed answers « not found » (`if (!can.list) return refuse('NOT_FOUND')` in workers/bbs/src/conf/conference.ts).
import { face, noted, until, word } from './kit.mjs';
import { openConference } from './play.mjs';
export const line = 8, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], makes = { a: 3 }, minutes = 0.5;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), names = [word('Harbour '), word('Inner '), word('Closed ')], about = `A place to speak of boats. ${word('about')}`;
  const make = async (name, inside, hidden) => {
    await a.tidy(); await a.open('desk:board', { shows: 'board' }); if (inside) await a.open(`conf:${inside.id}`, { win: 'board', shows: `conf-${inside.id}` });
    await a.press('new-conference'); await a.window('new-conference'); await a.type('name', name, { win: 'new-conference' });
    await a.type('about', about, { win: 'new-conference' });
    if (hidden) await a.tick('hidden', true, { win: 'new-conference' }); await a.ok('new-conference'); await a.shut('new-conference');
    // A row of the tree holds the rows inside it, so the shortest text is the conference itself.
    const id = await until(`« ${name} »`, async () => (await a.all('[data-item^="conf:"]', { text: name })).sort((p, q) => p.text.length - q.text.length)[0]?.item.slice(5));
    noted(a, id); return { id, name };
  };
  const outer = await make(names[0]), inner = await make(names[1], outer), closed = await make(names[2], null, true);
  await openConference(b, inner, outer); t.must(true, 'B browses the first one and the one inside it');
  await b.press('about'); await b.see('', { win: 'about', text: about }); t.must(true, 'B reads About');
  const traces = [];
  for (const [name, ask] of [['the tree', () => b.door('GET /api/desk/board')], ['the Desktop', () => b.door('GET /api/desk')],
    ['the search', () => b.door('GET /api/search', {}, { q: names[2].split(' ')[1], where: 'all' })],
    ['the addresses', () => b.door('GET /api/address', {}, { q: names[2] })], ['the public page', () => t.place.call('/conferences')],
      ['the site map', () => t.place.call('/sitemap.xml')]]) {
    const { text } = await ask(); if (text.includes(closed.id) || text.includes(names[2])) traces.push(name);
  }
  t.same(traces, [], 'B finds no trace of the private one: tree, Desktop, search, addresses, public pages');
  await b.tidy(); await b.open('desk:board', { shows: 'board' }); await b.never(`[data-item="conf:${closed.id}"]`);
  const never = closed.id.replace(/.$/, (last) => (last === '1' ? '2' : '1')); // the same form, and nobody ever had it
  for (const path of ['GET /api/conferences/:id', 'GET /api/conferences/:id/posts', 'GET /api/conferences/:id/talks', 'GET /api/conferences/:id/find', 'GET /api/conferences/:id/announcements', 'GET /api/conferences/:id/rights', 'GET /api/conferences/:id/library', 'GET /c/:id'])
    t.same(face(await b.door(path, { id: closed.id }), closed.id), face(await b.door(path, { id: never }), never),
      `${path} answers B for the private one exactly as for one that never existed`);
  t.same((await b.door('GET /api/conferences/:id', { id: closed.id })).status, 404, 'that answer is « not found »');
  t.must((await a.door('GET /api/conferences/:id', { id: closed.id })).status === 200, 'A still opens it');
  return `« ${names[0]} » and « ${names[1]} » are open to B, and « ${names[2]} » answers like a link that never existed`;
}
