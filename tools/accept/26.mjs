// follows: proof
// 26 · The operator reads the file, then says yes or no.
// Red when: a refused post gives its author neither the reason nor the text (`#giveBack` in workers/bbs/src/mail/person.ts).
import { conference, download, draft, asConference, item, png, print, role, rowOf, send, timed, until, upload, word } from './kit.mjs';
import { openConference, postItem } from './play.mjs';
export const line = 26, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { a: 1 }, after = [1, 2, 3], minutes = 0.2;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), conf = await conference(a, word('Judged '), { supervised: true, everyone: 'reader' }); await role(a, conf, b, 'contributor');
  const bytes = await png();
  const put = async (start) => { const subject = word(start), body = word('text '), file = await upload(b, `${word('p')}.png`, bytes);
    await send(b, draft([asConference(conf)], subject, body, { files: [file.id] })); return { ...(await until(subject, () => rowOf(b, conf.id, subject))), body }; };
  const yes = await put('Good '), no = await put('Bad '), win = `conf-${conf.id}`; await openConference(c, conf); await openConference(a, conf);
  await a.open(postItem(conf, yes), { win, shows: 'post' }); await a.see('', { win: 'post', text: yes.body });
  const [file] = (await a.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: yes.n })).attached;
  t.same(print((await download(a, file.path)).bytes), print(bytes), 'A inspects the file before the decision');
  t.must((await download(c, file.path)).status >= 400, 'and C has no access yet'); await t.picture(a, 'judge');
  await a.press('approve'); const ms = await timed(() => c.gone(`${item(postItem(conf, yes))}[data-state~="pending"]`, { win, ms: 5000 * t.place.pace }));
  await c.open(postItem(conf, yes), { win, shows: 'post' }); await c.see('', { win: 'post', text: yes.body });
  t.same(print((await download(c, file.path)).bytes), print(bytes), `C opens the post and the file, ${Math.round(ms)} ms after the yes`);
  const why = `Please add a source. ${word('why')}`; await a.press('close', { win: 'post' }); await a.open(postItem(conf, no), { win, shows: 'post' }); await a.press('refuse');
  await a.type('why', why); await a.key('Enter');
  const mine = await until('the refusal',
    async () => { const p = await b.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: no.n }); return p.state === 'refused' && p; });
  t.same([mine.why, mine.body], [why, no.body], 'B keeps the text and has the reason');
  const back = await until('the draft that comes back', async () => (await b.ask('GET /api/drafts')).rows.find((d) => d.subject === no.subject));
  t.same([back.returned, back.body, back.files.length], [why, no.body, 1], 'and the message is back among the drafts of B, with the reason, the text and the file');
  await openConference(b, conf); await b.open(postItem(conf, no), { win, shows: 'post' }); await b.see('', { win: 'post', text: why });
  await b.see('', { win: 'post', text: no.body }); t.must(true, 'B reads both on the screen'); await t.picture(b, 'refused');
  await c.refused('GET /api/conferences/:id/posts/:n', { id: conf.id, n: no.n });
  t.must(true, 'C never opens the refused one');
  return `post ${yes.n} opened to the readers at once, and post ${no.n} went back with its reason`;
}
