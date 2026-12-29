// follows: proof
// 13 · A name that two people share asks which one. A name that nobody has cannot be sent.
// Red when: a part of a name is taken for the first person that it fits (`several` in `meant`, workers/bbs/app/mail/pick.ts).
import { INVENTED, mailsOf, until, word } from './kit.mjs';
import { address, compose, sendIt } from './play.mjs';
export const line = 13, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.3;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), shared = a.name.split(' ')[1], subject = word('Which '), [me, other] = [await a.me(), await b.me()];
  t.must(b.name.endsWith(shared), `« ${shared} » belongs to two people`);
  await compose(a, { subject, body: 'For one of the two.' }); await address(a, 'to', shared.toLowerCase());
  for (const p of [me, other]) await a.see(`${INVENTED.chooser} [data-item="person:${p.id}"]`, { text: p.name }); t.must(true, 'the two people are shown as a choice');
  await a.pick(`person:${other.id}`); await a.gone(INVENTED.chooser); await a.see('', { win: 'compose', text: other.name }); await sendIt(a);
  await until('the letter of the chosen person', async () => (await mailsOf(b, subject, 'in')).length > 0);
  t.same([(await mailsOf(b, subject, 'in')).length, (await mailsOf(a, subject, 'in')).length], [1, 0], 'only the chosen person receives it');
  const nobody = word('Nobody '), body = `This text stays. ${word('kept')}`, second = word('Never ');
  await a.tidy(); await compose(a, { to: [nobody], subject: second, body });
  await a.press('send', { win: 'compose', ms: 3000 }).catch((error) => { if (!/closed/.test(error.message)) throw error; });
  await a.see('[role=alert], [data-state~="unknown"]', { win: 'compose' }); t.must(true, 'the window says that nobody has this name');
  await a.never('[data-win="mail"]', { text: second, for: 1000 }); t.same(await mailsOf(a, second, 'out'), [], 'nothing was sent');
  t.same([await a.value('body', { win: 'compose' }), await a.value('subject', { win: 'compose' })], [body, second], 'the text and the title are kept');
  return `« ${shared} » offered two people, and « ${nobody} » was not sent`;
}
