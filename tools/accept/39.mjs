// follows: proof
// 39 · Without a network: what was open can be read, answers wait, and each one leaves once.
// Red when: a reply that the board refuses keeps its place in the row and never comes back (`trouble.code === 'WAIT' …` in `after`, workers/bbs/app/kit/turns.ts),
// or the line of a chat stays open without a network (`shut` in workers/bbs/app/chat/talk.ts).
import { INVENTED, conference, go, item, post, role, room, until, word } from './kit.mjs';
import { itsTurn, openConference, openPost, openRoom } from './play.mjs';
export const line = 39, place = 'live', needs = ['a', 'b'], letters = {}, makes = { a: 2 }, after = [2, 3], minutes = 0.4;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), stays = await conference(a, word('Stays ')), falls = await conference(a, word('Falls ')),
    texts = [word('text one '), word('text two ')], rows = [await post(a, stays, word('One '), texts[0]), await post(a, falls, word('Two '), texts[1])],
    r = await room(a, word('Shut '));
  await openRoom(b, r); const line = async () => (await b.all('[name="line"]', { win: `room-${r.id}`, every: true }))[0]?.disabled;
  await until('the open field of the chat', async () => (await line()) === false, b.short); t.must(true, 'B can write in the chat');
  for (const [i, c] of [stays, falls].entries()) { await openConference(b, c); await openPost(b, c, rows[i], texts[i]); } await b.net(false);
  const sign = await b.see(INVENTED.offline, { ms: 2 * b.long }); t.must(/offline/i.test(`${sign.text} ${sign.label}`), 'the board says « offline » by itself');
  await b.press('close', { win: 'post' }).catch(() => {}); await openPost(b, stays, rows[0], texts[0]); t.must(true, 'B reads what was already open');
  t.same(await line(), true, 'the chat is closed'); const replies = [word('reply one '), word('reply two ')];
  for (const [i, c] of [stays, falls].entries()) { await openPost(b, c, rows[i], texts[i]); await b.press('reply-conference'); await b.window('compose');
    await b.type('body', replies[i], { win: 'compose' }); if (!i) await t.picture(b, 'reply'); await b.press('send', { win: 'compose' }); await b.shut('compose'); }
  await b.press('offline'); await b.see('[data-waiting]', { win: 'offline', text: '2' });
  t.same((await b.all('[data-item^="waiting:"]', { win: 'offline' })).map((x) => x.state.includes('waiting')), [true, true], 'the two replies wait');
  t.must((await b.all(go('close'), { win: 'offline' })).length > 0, 'the window can be left'); await t.picture(b, 'offline');
  await role(a, falls, b, 'reader');
  const count = async (c) => (await a.ask('GET /api/conferences/:id/posts', { id: c.id }, {})).rows.filter((x) => x.parent !== null).length;
  t.same([await count(stays), await count(falls)], [0, 0], 'nothing has left yet');
  await b.net(true); await itsTurn(b, `Re: ${rows[0].subject}`, 40_000); await until('the first reply', async () => (await count(stays)) === 1, 40_000);
  const back = await until('the returned draft', async () => (await b.ask('GET /api/drafts')).rows.find((d) => d.body.includes(replies[1])), 40_000);
  // What came back waits for the person. The row is empty for the network, so nothing leaves any more by itself.
  await b.see('[data-waiting]', { win: 'offline', text: '0', ms: 40_000 });
  t.same([await count(stays), await count(falls)], [1, 0], 'the first one was sent once, and the second one was refused');
  await b.tidy(); await b.open('desk:mail', { shows: 'mail' }); const mark = await b.see(item(`draft:${back.id}`), { win: 'mail', ms: b.long });
  t.must(mark.state.includes('returned') && /not sent/i.test(mark.text), 'it came back as a draft, and MailBox says « not sent »');
  await b.open(`draft:${back.id}`, { win: 'mail', shows: 'compose' }); const { text: told } = await b.see('[role=status], [role=alert]', { win: 'compose', text: falls.name });
  t.must(/not sent/i.test(told), `the draft says its reason: ${told}`); t.must((await b.value('body', { win: 'compose' })).includes(replies[1]), 'and it holds the text of B');
  await t.picture(b, 'returned'); await b.gone(INVENTED.offline); t.must(true, 'the word « offline » is gone');
  t.same([await count(stays), await count(falls)], [1, 0], 'and at the end each reply is still where it was, once');
  return 'two replies were written offline: one left once, the other came back with its reason';
}
