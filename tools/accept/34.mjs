// follows: proof
// 34 · Four reports, four receipts, four decisions, four answers.
// Red when: a reported item comes alone (`around` in `postFor`, workers/bbs/src/conf/posts.ts, and in `lineFor`, workers/bbs/src/chat/room.ts),
// or a decision is written and changes nothing (`wanted` in `decide`, workers/bbs/src/ops/desk.ts).
import { INVENTED, conference, field, letter, mailOf, post, room, talk, until, word } from './kit.mjs';
import { console_, openConference, openMail, openPost, openRoom, saidIn, seek } from './play.mjs';
export const line = 34, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { c: 1 }, after = [1, 2, 3], minutes = 0.5;
/** What the person who reported reads first in the answer. The reason of the operator follows it. */
const SAYS = { nothing: 'We read this item and left it in place.', remove: 'This item is removed from the board.' };
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), conf = await conference(c, word('Reported ')), r = await room(a, word('Loud ')), him = await c.me(), host = (await a.me()).name,
    [opening, rude, answer, near, loud, far, mail, about] = ['opening', 'rude', 'answer', 'near', 'loud', 'far', 'mail', 'about'].map((k) => word(`${k} text `)), subject = word('Rude letter ');
  // the post and the line of C stand between two texts of A, in one discussion and in one room
  const top = await post(a, conf, word('Opening '), opening), under = { parent: { kind: 'post', conference: conf.id, n: top.n } };
  const row = await post(c, conf, word('Rude '), rude, under); await post(a, conf, word('Answer '), answer, under);
  for (const [who, text] of [[a, near], [c, loud], [a, far]]) await talk(who, r.id, text);
  await letter(c, [b], subject, mail); await c.ask('PUT /api/people/me', {}, { name: him.name, location: '', about });

  // B reports each one from the window where it is read
  const known = new Set((await b.ask('GET /api/reports')).rows.map((s) => s.id)), slips = {};
  // The window asks the board what is reported, and shows its fields after the answer.
  const report = async (kind) => { await b.press('report'); await b.window('report'); await b.see(field('reason'), { win: 'report' }); await b.choose('reason', 'harass', { win: 'report' });
    await b.type('note', `Look at this ${kind}.`, { win: 'report' }); await b.ok('report');
    const slip = await until('the receipt', async () => (await b.ask('GET /api/reports')).rows.find((s) => !known.has(s.id))); known.add(slip.id); slips[kind] = slip;
    await b.see('', { text: slip.number }); t.must(true, `B has the receipt ${slip.number} for the ${kind}`); await t.picture(b, `receipt-${kind}`); };
  await openConference(b, conf); await openPost(b, conf, row, rude); await report('post'); await b.tidy();
  const own = await mailOf(b, subject); await openMail(b, own, mail); await report('mail'); await b.tidy();
  await openRoom(b, r); await b.click(INVENTED.lineOfTalk, { win: `room-${r.id}`, text: loud }); await report('line'); await b.tidy();
  await b.open('desk:directory', { shows: 'directory' }); await seek(b, c.name);
  await b.open(`person:${him.id}`, { win: 'directory', shows: 'person' }); await report('profile');

  // A opens each case, decides, and B hears of it. `left`: whether B can still read the item afterwards.
  const cases = {
    post: { text: rude, around: [opening, answer], verdict: 'remove', left: async () => {
      const got = await b.door('GET /api/conferences/:id/posts/:n', { id: conf.id, n: row.n }); if (![200, 404].includes(got.status)) throw new Error(`the post answered ${got.status}`);
      return got.text.includes(rude); } },
    mail: { text: mail, around: [], verdict: 'nothing', left: async () => (await b.ask('GET /api/mail/:id', { id: own.id })).body.includes(mail) },
    line: { text: loud, around: [near, far], verdict: 'remove', left: async () => (await saidIn(b, r)).some((l) => l.text === loud) },
    profile: { text: about, around: [], verdict: 'nothing', left: async () => (await b.ask('GET /api/people/:id', { id: him.id })).about === about },
  };
  for (const [kind, { text, around, verdict, left }] of Object.entries(cases)) {
    const slip = slips[kind], why = word(`answer to the ${kind} `); t.must(await left(), `B reads the ${kind} before the decision`);
    const found = await until('the case', async () => (await a.ask('GET /api/ops/cases', {}, { state: 'open' })).rows.find((x) => x.number === slip.number));
    t.same((await a.ask('GET /api/ops/cases/:id', { id: found.id })).item.around, around.map((x, i) => ({ who: host, text: x, ...(i && { after: true }) })),
      around.length ? `the ${kind} comes with what stands before it and after it` : `the ${kind} comes alone: nothing private of anybody else is shown`);
    await a.tidy(); await console_(a, 'console'); await a.open(`case:${found.id}`, { win: 'console', shows: 'case' });
    for (const x of [text, ...around]) await a.see('', { win: 'case', text: x });
    t.must(true, `A sees the ${kind} in its context`); await t.picture(a, `case-${kind}`);
    await a.choose(INVENTED.verdict, verdict, { win: 'case' }); await a.type('why', why, { win: 'case' }); await a.ok('case');
    const { answer: told } = await until('the answer', async () => { const s = (await b.ask('GET /api/reports')).rows.find((x) => x.id === slip.id); return s.state === 'closed' && s.answer && s; });
    t.same(told, `${SAYS[verdict]} ${why}`, `the answer to the ${kind} says the decision and its reason`);
    await until(verdict === 'remove' ? 'the end of the item' : 'the item, still there', async () => (await left()) === (verdict !== 'remove'));
    t.must(true, verdict === 'remove' ? `B cannot read the ${kind} any more` : `B still reads the ${kind}`);
    await b.tidy(); await b.press('reports'); await b.window('reports'); await b.see('', { win: 'reports', text: why }); t.must(true, `B reads the result for the ${kind} on the screen`);
    await t.picture(b, `answer-${kind}`);
  }
  await c.ask('PUT /api/people/me', {}, { name: him.name, location: '', about: '' });
  return `receipts ${Object.values(slips).map((s) => s.number).join(', ')}, each one judged in its context and answered`;
}
