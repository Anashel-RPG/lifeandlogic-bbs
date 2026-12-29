// follows: proof
// 17 · Send pressed twice, and an answer that never comes, make one message.
// Red when: a draft that was sent stays a draft (`this.endDraft(id, letter)` in workers/bbs/src/mail/person.ts): the second question then makes a second letter.
import { go, mailsOf, until, wait, word } from './kit.mjs';
import { compose, kept } from './play.mjs';
export const line = 17, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.2;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), subject = word('Once '), body = word('Only one ');
  const saves = new Set(), of = (r) => new URL(r.url()).pathname; let sends = 0;
  a.page.raw.on('request', (r) => { if (/\/api\/drafts\/[^/]+\/send$/.test(of(r))) sends += 1; else if (r.method() === 'PUT' && /\/api\/drafts\/[^/]+$/.test(of(r))) saves.add(r); });
  for (const end of ['requestfinished', 'requestfailed']) a.page.raw.on(end, (r) => { saves.delete(r); });
  // The board has the draft before the page hears so. This waits for the page too, so that the only lost answer is the one to Send.
  await compose(a, { to: [b.name], subject, body }); await kept(a, body); await until('the answer to the last save of the page', () => !saves.size);
  const { spot } = await a.see(go('send'), { win: 'compose' }); t.must(spot, 'the button Send is in reach');
  a.browser.network.deaf(); await a.page.click(spot, { double: true }); // two presses; the question leaves, and no answer comes back
  await until('the first question', () => sends > 0); await until('the letter of B', () => mailsOf(b, subject, 'in').then((r) => r.length)); await a.net(false); await wait(500);
  // The page does not know that its letter arrived, so it asks again when the network is back. This second question must not make a second letter.
  const before = sends; await a.net(true); await until('the question that the page asks again', () => sends > before); await a.shut('compose', { ms: a.long }); await wait(1500);
  t.same((await mailsOf(b, subject, 'in')).length, 1, 'B has one message'); t.same((await mailsOf(a, subject, 'out')).length, 1, 'A has one sent copy');
  t.same((await a.ask('GET /api/drafts')).rows.filter((d) => d.subject === subject), [], 'no draft is left');
  return `${sends} questions left the browser, and one message exists`;
}
