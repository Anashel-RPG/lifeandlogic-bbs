// follows: proof
// 12 · A draft started on the computer waits on the phone, with its text and its files.
// Red when: closing a message asks nothing (`ask` in `leaving`, workers/bbs/app/mail/compose.ts).
import { INVENTED, png, until, word } from './kit.mjs';
import { compose, kept } from './play.mjs';
export const line = 12, place = 'live', needs = ['a'], letters = {}, after = [2, 3], minutes = 0.6;
export async function run(t) {
  const a = await t.seat('a'), subject = word('Unsent '), body = `Half a thought. ${word('draft')}`, name = `${word('photo')}.png`;
  await compose(a, { subject, body }); await a.file([t.keep(name, await png())], { win: 'compose' });
  await a.see('', { win: 'compose', text: name });
  const saved = await until('the file of the draft', async () => { const d = await kept(a, body); return d.attached.find((f) => f.name === name && f.ready) && d; });
  await t.place.shut('a', 'computer'); t.must(true, 'the browser of the computer is closed with no question answered');
  const phone = await t.seat('a', 'phone'); await phone.open('desk:mail', { shows: 'mail' });
  const row = await phone.see(`[data-item="draft:${saved.id}"]`, { win: 'mail' });
  t.must(row.state.includes('unsent') && row.text.includes(subject), 'the draft is in the MailBox of the phone, marked unsent');
  t.must(/unsent/i.test(`${row.text} ${row.label}`), 'the word « unsent » is read');
  await phone.open(`draft:${saved.id}`, { win: 'mail', shows: 'compose' });
  t.same([await phone.value('subject', { win: 'compose' }), await phone.value('body', { win: 'compose' })], [subject, body], 'the title and the text are there');
  await phone.see('', { win: 'compose', text: name }); t.must(true, 'the file is there');
  const ask = async () => { await phone.click(INVENTED.back); for (const act of ['send', 'keep', 'discard']) await phone.see(`[data-go="${act}"]`, { win: 'question' }); };
  await ask(); t.must(true, 'closing asks to send, to keep or to discard'); await phone.press('keep'); await phone.shut('compose');
  t.must((await phone.ask('GET /api/drafts')).rows.some((d) => d.id === saved.id), 'Keep keeps it'); await phone.open(`draft:${saved.id}`, { win: 'mail', shows: 'compose' });
  await ask(); await phone.press('discard'); await phone.shut('compose');
  await until('the end of the draft', async () => !(await phone.ask('GET /api/drafts')).rows.some((d) => d.id === saved.id)); t.must(true, 'Discard takes it away');
  return `« ${subject} » and ${name} were on the phone, unsent, after the computer was closed`;
}
