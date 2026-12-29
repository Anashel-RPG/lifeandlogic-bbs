// follows: proof
// 35 · B blocks A: nothing new arrives, nothing shows, A does not know, and the operator is still heard.
// Red when: what somebody blocked sends is kept (`this.blocks(…)` in `receive`, workers/bbs/src/mail/person.ts, in `asked`, workers/bbs/src/chat/person.ts, and in `#hear`,
// workers/bbs/src/dates/person.ts), or the board is stopped with them (`board` in the same `receive`: the operator who writes the notice is A).
import { INVENTED, asPerson, conference, draft, id, item, letter, mailsOf, post, room, rowOf, send, talk, until, word } from './kit.mjs';
import { linesOf, openConference, openMail, openRoom, postItem, saidIn, seek } from './play.mjs';
export const line = 35, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { c: 1 }, after = [1, 2, 3], minutes = 0.3;
const DAY = 86_400_000;
/** One letter, one invitation to a private room and one to a meeting, from this person to `him`. `sees`: all that the board tells the one who sent them. */
async function reach(seat, him) {
  const date = id(), it = { letter: word('Letter '), meeting: word('Meeting '), date: `${date}.${(await seat.me()).id}`,
    room: (await room(seat, word('Private '), { hidden: true })).id }, starts = Date.now() + DAY, { made } = seat.place;
  const { state } = await send(seat, draft([asPerson(him)], it.letter, 'Do you read me?')), asked = await seat.door('POST /api/rooms/:id/invite', { id: it.room }, { person: him.id });
  made.dates.push(date); made.of[date] = seat.who;
  await seat.ask('PUT /api/dates/:id', { id: date }, { id: date, title: it.meeting, place: 'The pier', note: '', starts, ends: starts + 3600_000, day: null, zone: 'America/Toronto', colour: 1,
    invite: [him.id] });
  const own = await until('the sent copy', async () => (await mailsOf(seat, it.letter, 'out'))[0]);
  const acts = await until('the arrival in the History',
    async () => { const { rows } = await seat.ask('GET /api/mail/:id/history', { id: own.id }); return rows.some((x) => x.act === 'delivered') && rows; });
  return { ...it, sees: { state, asked: [asked.status, asked.json], acts: acts.map((x) => [x.act, x.who.id, x.note ?? '']), guests: (await seat.ask('GET /api/dates/:id', { id: date })).guests,
    profile: await seat.ask('GET /api/people/:id', { id: him.id }) } };
}
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), [me, him] = [await a.me(), await b.me()], before = word('Earlier '); await letter(a, [b], before);
  const conf = await conference(c, word('Shared ')), r = await room(c, word('Talk '));
  /** What B has of the three, in every place where they could be: the letter, the invitation to the room, the meeting, and the letter that brings the meeting.
   *  A meeting enters the calendar at the yes, so B asks for it by its own number, as the letter does. */
  const meets = async (date) => { const { status } = await b.door('GET /api/dates/:id', { id: date }); if (![200, 404].includes(status)) throw new Error(`the meeting answered ${status} to B`);
    return Number(status === 200); };
  const has = async (it) => {
    const mails = [...(await b.ask('GET /api/mail')).rows, ...(await b.ask('GET /api/mail', {}, { folder: 'trash' })).rows].map((m) => m.subject);
    return [mails.filter((s) => s === it.letter).length, (await b.ask('GET /api/invitations')).rows.filter((i) => i.room === it.room).length,
      await meets(it.date), mails.filter((s) => s.includes(it.meeting)).length]; };
  const ALL = [1, 1, 1, 1], NONE = [0, 0, 0, 0], comes = (whose, it) => until(`the letter and the two invitations of ${whose}`, async () => String(await has(it)) === String(ALL));
  const first = await reach(a, him); await comes('A', first); t.must(true, 'before the block, the letter and the two invitations of A reach B');

  await b.tidy(); await b.open('desk:directory', { shows: 'directory' }); await seek(b, a.name);
  await b.open(`person:${me.id}`, { win: 'directory', shows: 'person' }); await b.press('block');
  await until('the block', async () => (await b.ask('GET /api/people/blocked')).rows.some((p) => p.id === me.id));
  try {
    // the three of C leave after the three of A: once they are here, the ones of A have had their time
    const second = await reach(a, him), other = await reach(c, him); await comes('C', other);
    t.same(await has(second), NONE, 'after the block, the new letter and the two new invitations of A do not reach B, and those of C do');
    t.same(second.sees, first.sees, 'A is told the same as before the block: the letter is sent and delivered, the invitations are sent, and the profile of B says nothing');
    const hidden = await post(a, conf, word('Hidden '), word('unseen ')), shown = await post(c, conf, word('Shown ')); await b.tidy(); await openConference(b, conf);
    await b.see(item(postItem(conf, shown)), { win: `conf-${conf.id}` });
    t.same(await b.all('', { win: `conf-${conf.id}`, text: hidden.subject }), [], 'the posts of A are hidden for B'); t.must(await rowOf(c, conf.id, hidden.subject), 'and C still has them');
    await openRoom(b, r); const [mine, theirs] = [word('from a '), word('from c ')]; await talk(a, r.id, mine); await talk(c, r.id, theirs);
    await b.see(INVENTED.lineOfTalk, { win: `room-${r.id}`, text: theirs }); t.same((await linesOf(b, r)).filter((l) => l.includes(mine)), [], 'the chat lines of A are hidden for B');
    t.same((await saidIn(c, r)).map((l) => l.text), [mine, theirs], 'and C still reads them'); await t.picture(b, 'blocked');
    // A is the operator too: the word of the board still comes, by both ways
    const text = word('Notice of the operator '); await a.ask('POST /api/ops/notices', {}, { text, mail: true });
    await b.see('', { text, ms: b.long }); t.must(true, 'the notice of the operator shows on the page of B');
    const notice = await until('the notice in the MailBox', async () => {
      for (const { id: one } of (await b.ask('GET /api/mail')).rows.filter((x) => x.way === 'in' && x.id.startsWith('notice-'))) {
        const it = await b.ask('GET /api/mail/:id', { id: one }); if (it.body.includes(text)) return it; }
      return null; });
    t.same([notice.from.id, notice.body], ['board', text], 'the same notice is a letter from the board, with its whole text');
    await b.tidy(); await openMail(b, notice, text); await t.picture(b, 'notice');
    t.same((await mailsOf(b, before)).length, 1, 'the letter that A sent before the block is still there');
  } finally {
    await b.tidy().catch(() => {}); await b.press('blocked').catch(() => {});
    await b.pick(`person:${me.id}`, { win: 'blocked' }).then(() => b.press('unblock'), () => b.ask('DELETE /api/people/:id/block', { id: me.id }, {}));
  }
  await until('the end of the block', async () => !(await b.ask('GET /api/people/blocked')).rows.some((p) => p.id === me.id));
  return 'letters, invitations, posts and lines of A stopped for B alone, A was told nothing, and the notice came through';
}
