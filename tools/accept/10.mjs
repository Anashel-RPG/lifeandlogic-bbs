// follows: proof
// 10 · Next in Thread stays inside one discussion, even when another one has the same title.
// Red when: an answer begins a discussion of its own (`parent?.thread ?? next` in workers/bbs/src/conf/posts.ts).
import { conference, post, until, word } from './kit.mjs';
import { itsTurn, openConference, openPost, sendIt } from './play.mjs';
export const line = 10, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], makes = { b: 1 }, minutes = 0.5;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(b, word('Thread ')), title = word('Aerial '),
    texts = { one: word('first '), answer: word('answer '), other: word('other ') };
  const one = await post(a, conf, title, texts.one);
  await openConference(b, conf); await openPost(b, conf, one, texts.one);
  await b.press('reply-conference'); await b.window('compose'); await b.type('body', texts.answer, { win: 'compose' }); await sendIt(b); await itsTurn(b, `Re: ${title}`);
  const answer = await until('the answer', async () => (await a.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows.find((r) => r.parent === one.n));
  const other = await post(b, conf, title, texts.other);
  t.must(answer.thread === one.thread && other.thread !== one.thread && other.parent === null && other.subject === one.subject, 'two discussions carry the same title');
  await openConference(a, conf); await openPost(a, conf, one, texts.one);
  await a.press('next-thread'); await a.see('', { win: 'post', text: texts.answer }); t.must(true, 'Next in Thread goes to the answer of B');
  await a.press('next-thread', { ms: 3000 }).catch((error) => { if (!/closed|not find/.test(error.message)) throw error; });
  await a.never('', { win: 'post', text: texts.other, for: 1000 }); await a.see('', { win: 'post', text: texts.answer });
  t.must(true, 'after the last answer, it does not enter the other discussion');
  await a.press('prev-thread'); await a.see('', { win: 'post', text: texts.one }); t.must(true, 'Previous in Thread comes back to the first post');
  await a.press('close', { win: 'post' }); await openPost(a, conf, other, texts.other);
  await a.press('next-thread', { ms: 3000 }).catch((error) => { if (!/closed|not find/.test(error.message)) throw error; });
  await a.never('', { win: 'post', text: texts.answer, for: 1000 }); t.must(true, 'the second discussion does not lead to the first one');
  return `posts ${one.n} and ${answer.n} are one thread, and post ${other.n} with the same title is another`;
}
