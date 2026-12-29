// follows: proof
// 19 · History shows what became of a message, each act once, with its time. A message that A marks urgent or bulk has its sign in the MailBox of B.
// Red when: the author never hears that a file was downloaded (`this.#tell(row, 'downloaded', …)` in workers/bbs/src/mail/person.ts),
//   or New Message loses the mark (`priority: rank.value` in workers/bbs/app/mail/compose.ts).
import { go, item, letter, mailOf, png, print, upload, until, word } from './kit.mjs';
import { compose, copies, historyOf, itsTurn, openMail, sendIt } from './play.mjs';
import { readFileSync } from 'node:fs';
export const line = 19, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.3;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), subject = word('Record '), bytes = await png(), file = await upload(a, `${word('chart')}.png`, bytes);
  await letter(a, [b], subject, 'With a chart.', { files: [file.id] });
  const mail = await mailOf(b, subject); await openMail(b, mail); await b.press('close', { win: 'read' }); await openMail(b, mail);
  const coming = b.page.raw.waitForEvent('download', { timeout: b.long + 5000 }); await b.click(go('download'), { win: 'read' }); const got = await coming;
  t.same(print(readFileSync(await got.path())), print(bytes), 'B downloaded the file by its button');
  const sent = await mailOf(a, subject, 'out'),
    acts = await until('the download in History',
      async () => { const { rows } = await a.ask('GET /api/mail/:id/history', { id: sent.id }); return rows.some((r) => r.act === 'downloaded') && rows; });
  const count = (act) => acts.filter((r) => r.act === act).length;
  t.same(['created', 'sent', 'read', 'downloaded'].map(count), [1, 1, 1, 1], 'created, sent, first read once, downloaded, though B opened it twice');
  const at = ['created', 'sent', 'read', 'downloaded'].map((act) => acts.find((r) => r.act === act));
  t.must(at.every((r, i) => r.at > 1.6e12 && (!i || r.at >= at[i - 1].at)), 'each act has its time, in order');
  t.same([at[2].who.name, at[3].who.name], [b.name, b.name], 'B is the one who read and downloaded');
  await openMail(a, sent); const text = await historyOf(a, 'downloaded');
  t.must([/created/i, /sent/i, /read/i, /downloaded/i].every((w) => w.test(text)) && (text.match(/\d{1,2}:\d{2}/g) ?? []).length >= 4,
    'the window of A shows the four acts with their hours');
  const marked = { urgent: word('Storm '), bulk: word('Leaflet ') };
  for (const [mark, title] of Object.entries(marked)) {
    await a.tidy(); await compose(a, { to: [b.name], subject: title, body: 'With a mark.' }); await copies(a); await a.choose('priority', mark, { win: 'compose' }); await sendIt(a);
    await itsTurn(a, title); }
  await b.tidy(); await b.open('desk:mail', { shows: 'mail' });
  const signs = async (title) => { const { id } = await until(`the letter « ${title} »`, () => mailOf(b, title)), { text } = await b.see(item(`letter:${id}`), { win: 'mail', text: title });
    return ['urgent', 'bulk'].filter((mark) => new RegExp(`\\b${mark}\\b`, 'i').test(text)); };
  t.same([await signs(marked.urgent), await signs(marked.bulk), await signs(subject)], [['urgent'], ['bulk'], []],
    'in the MailBox of B, one letter says « urgent », one says « bulk », and the first one says neither');
  return `created, sent, read and downloaded, once each, for « ${subject} », and the marks urgent and bulk are in MailBox`;
}
