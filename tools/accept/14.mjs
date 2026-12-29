// follows: proof
// 14 · Four ways to answer, each with its people, and titles that count. The plain Reply answers in the conference of a post, and the author of a letter.
// Red when: the answers of answers do not count (`count > 1 ? … : 'Re'` in workers/bbs/src/mail/rules.ts),
//   or the plain Reply on a letter goes to everybody who had it (`row.way === 'out' ? 'all' : 'sender'` in workers/bbs/app/mail/commands.ts).
import { INVENTED, conference, letter, mailOf, mailsOf, post, until, word } from './kit.mjs';
import { itsTurn, openConference, openMail, openPost, sendIt } from './play.mjs';
export const line = 14, place = 'live', needs = ['a', 'b', 'c'], letters = {}, after = [1, 2, 3], makes = { c: 1 }, minutes = 0.6;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), conf = await conference(c, word('Answers ')), title = word('Signal '), said = `Who hears the bell at noon? ${word('quoted')}`,
    first = await post(a, conf, title, said), author = `person:${(await a.me()).id}`, there = `conf:${conf.id}`;
  const posts = async () => (await c.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows;
  /** B opens it, presses one command, reads who is in « To », quotes and sends. */
  const answer = async (open, command, quoted) => {
    const text = word('answer '); await b.tidy(); await open(); await b.press(command); await b.window('compose');
    const to = await until('a name in « To »', async () => { const all = await b.all(INVENTED.inTo, { win: 'compose' }); return all.length > 0 && all.map((n) => n.item); });
    if (!(await b.value('body', { win: 'compose' })).includes(quoted)) await b.press('quote', { win: 'compose' });
    const body = await until('the quote', async () => { const now = await b.value('body', { win: 'compose' }); return now.includes(quoted) && now; });
    const subject = await b.value('subject', { win: 'compose' }); t.must(true, `${command}: the quote is in the answer`);
    await b.type('body', `${body}\n${text}`, { win: 'compose' }); await sendIt(b); await itsTurn(b, subject); return { subject, text, to };
  };
  const onPost = (row) => async () => { await openConference(b, conf); await openPost(b, conf, row); };
  const mails = async (who, subject) => (await mailsOf(who, subject, 'in')).length;
  const one = await answer(onPost(first), 'reply-sender', said); t.same([one.subject, one.to], [`Re: ${title}`, [author]], 'the first answer is « Re », and « To » has A alone');
  await until('the letter to A', () => mails(a, one.subject));
  t.same([await mails(a, one.subject), await mails(c, one.subject), (await posts()).length], [1, 0, 1], 'to the sender only: A has it, C and the conference do not');
  const two = await answer(onPost(first), 'reply-conference', said); t.same([two.subject, two.to], [`Re: ${title}`, [there]], 'an answer to the first post is « Re », to the conference alone');
  const second = await until('the post', async () => (await posts()).find((r) => r.subject === two.subject));
  t.same([await mails(a, two.subject), await mails(c, two.subject)], [1, 0], 'to the conference only: no letter leaves');
  const three = await answer(onPost(second), 'reply-all', two.text); t.same(three.subject, `Re(2): ${title}`, 'an answer to an answer is « Re(2) »');
  const third = await until('the second post', async () => (await posts()).find((r) => r.subject === three.subject));
  t.same(third.parent, second.n, 'to all: the conference has it, under the post that it answers');
  t.same(await mails(c, three.subject), 0, 'to all: C, who wrote nothing, has no letter');
  const four = await answer(onPost(third), 'reply', three.text); t.same([four.subject, four.to], [`Re(3): ${title}`, [there]], 'Reply on a post: the next one is « Re(3) », to the conference alone');
  const fourth = await until('the third post', async () => (await posts()).find((r) => r.subject === four.subject)); t.same(fourth.parent, third.n, 'Reply on a post: the conference has it');
  const back = await answer(onPost(first), 'reply-all', said); await until('the letter to A', async () => (await mails(a, back.subject)) === 2);
  t.same([back.to, await mails(c, back.subject)], [[there, author], 0], 'to all, on the post of A: the conference and A are in « To », A has a letter and C has none');
  await until('the last post', async () => (await posts()).length === 5); t.must(true, 'the conference has the first post and its four answers');
  const note = word('Note '); await letter(a, [b, c], note);
  const own = await answer(async () => openMail(b, await mailOf(b, note)), 'reply', note);
  t.same([own.subject, own.to], [`Re: ${note}`, [author]], 'Reply on a letter that C had too: « To » has A alone');
  await until('the answer to the letter', () => mails(a, own.subject)); t.same(await mails(c, own.subject), 0, 'Reply on a letter: A has it and C does not');
  return 'Re, Re(2), Re(3), and each answer reached its people alone. Reply went to the conference of a post and to the author of a letter';
}
