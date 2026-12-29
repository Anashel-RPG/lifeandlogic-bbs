// follows: proof
// 77 · B chooses to work offline, writes, reloads, and connects.
// Red when: the page sends what waits as soon as it opens again (`Work Offline` is forgotten by a reload), or History gives the hour of the writing.
import { INVENTED, conference, post, until, wait, word } from './kit.mjs';
import { address, compose, itsTurn, openConference, openPost } from './play.mjs';
export const line = 77, place = 'live', needs = ['a', 'b'], letters = {}, makes = { a: 1 }, after = [2, 3], minutes = 2.8;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(a, word('Later ')), text = word('Answer me '), row = await post(a, conf, word('Asked '), text),
    reply = word('my reply '), subject = word('My post '), rows = async () => (await a.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows;
  /** What the page of B sends to write somewhere. A letter that waits must ask nothing of the board. */
  const sent = []; b.page.raw.on('request', (r) => { if (r.method() !== 'GET' && /\/api\/(mail|drafts|conferences)/.test(r.url())) sent.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  const number = async (key) => { if (!(await b.open_()).includes(key)) await b.open(`desk:${key}`, { win: 'desktop', shows: key });
    return Number(/\d+/.exec((await b.see(INVENTED.waiting, { win: key })).text)?.[0]); };
  await openConference(b, conf); await openPost(b, conf, row, text); await b.tidy(); await b.open('desk:offline', { win: 'desktop', shows: 'offline' });
  await b.press(INVENTED.toggle, { win: 'offline' });
  try {
    const sign = await b.see(INVENTED.offline); t.must(/offline/i.test(`${sign.text} ${sign.label}`), 'the board says « offline » in words'); await openConference(b, conf);
    await openPost(b, conf, row, text); await b.press('reply-conference'); await b.window('compose'); await b.type('body', reply, { win: 'compose' });
    await b.press('send', { win: 'compose' }); await b.shut('compose'); const written = Date.now();
    await compose(b, { subject, body: 'Written offline.' }); await address(b, 'to', conf.name); await b.press('send', { win: 'compose' }); await b.shut('compose');
    t.same([await number('offline'), await number('session')], [2, 2], 'the Offline window and Session Status give the same number of waiting messages');
    await wait(3000); t.same([(await rows()).length, sent], [1, []], 'nothing leaves before B connects');
    await t.picture(b, 'waiting');
    await b.reload(); await b.tidy(); t.same([await number('offline'), await number('session')], [2, 2], 'and still after a reload'); await b.see(INVENTED.offline);
    await wait(6000); t.same([(await rows()).length, sent], [1, []], 'the choice of B stays, and nothing has left'); await b.window('offline'); const start = Date.now();
    await b.press(INVENTED.toggle, { win: 'offline' });
    // The second of the two leaves last. The board holds it back when B has just written a lot elsewhere.
    await itsTurn(b, subject);
    const all = await until('the two messages', async () => { const now = await rows(); return now.length === 3 && now; }, 30_000);
    await until('the end of the waiting', async () => !/[1-9]/.test((await b.all(INVENTED.waiting, { win: 'offline' }))[0]?.text ?? '')); await wait(1000);
    t.same((await rows()).length, 3, 'each message left once');
    t.must(all.some((r) => r.parent === row.n) && all.some((r) => r.subject === subject), 'the reply is under its post, and the post in the conference');
    await b.gone(INVENTED.offline); t.same(await number('offline').catch(() => 0), 0, 'nothing waits any more');
    for (const r of all.filter((x) => x.n !== row.n)) {
      const { rows: acts } = await b.ask('GET /api/conferences/:id/posts/:n/history', { id: conf.id, n: r.n }), sent = acts.find((x) => /sent|posted/.test(x.act));
      t.must(sent?.at >= start - 2000 && sent.at > written + 5000, `History gives the time at which it really left: ${new Date(sent.at).toISOString()}`); }
  }
    finally {
      if ((await b.all(INVENTED.offline)).length) { await b.open('desk:offline', { win: 'desktop' }).catch(() => {});
        await b.press(INVENTED.toggle, { win: 'offline' }).catch(() => {}); } }
  return 'two messages waited through a reload, and left once each when B connected';
}
