// follows: proof, door
// 76 · The sign-in card and its other side, in the practice place.
// Red when: app/sign/sent.ts shows the link of the letter, or opens « Send another letter » before its time.
import { INVENTED, go, until, wait } from './kit.mjs';
export const line = 76, place = 'practice', needs = [], letters = {}, after = [], minutes = 1.5;
export async function run(t) {
  const place = await t.own(), a = await t.seat('a', 'computer', { place, signed: false }), wrong = 'wrong@example.test', right = place.settings.people.a.email,
    since = place.letters.now(), got = async (address) => (await place.practice.letters(address, { since })).length;
  await a.goto('/'); await a.press('login'); await a.window('login'); await t.picture(a, 'card'); t.same(await a.value('email', { win: 'login' }), '', 'the card starts empty');
  const ask = async (address) => { await a.type('email', address, { win: 'login' }); await a.ok('login'); return (await a.window('sent', { ms: a.long })).text; };
  const other = async (address, text) => {
    t.must(text.includes(address), `the other side shows « ${address} »`); t.must(/mail ?box|inbox|email/i.test(text), 'it says to look in the mail box');
    t.must((await a.all(go(INVENTED.another), { win: 'sent' })).length === 1, 'it offers another address');
    t.must((await a.all(go(INVENTED.again), { win: 'sent' })).length === 1, 'and a new letter'); t.must(/\d+\s*(s|sec|min)|in a minute/i.test(text), 'with the time to wait');
    const page = await a.page.eval(() => document.documentElement.outerHTML),
      links = (await place.practice.letters(address, { since })).map((l) => /#([^\s"<]+)/.exec(l.text)?.[1]).filter(Boolean);
    t.must(links.every((l) => !page.includes(l)) && !/sign-in#/.test(page) && !(await a.all('iframe', { every: true })).length, 'it shows no link and no copy of the letter');
  };
  await other(wrong, await ask(wrong)); await until('the first letter', async () => (await got(wrong)) === 1, 15_000); await a.press(INVENTED.another, { win: 'sent' });
  await a.window('login'); await other(right, await ask(right)); await until('the letter of the right address', async () => (await got(right)) === 1, 15_000);
  t.must(await a.page.eval((g) => { const e = document.querySelector(`#w-sent [data-go="${g}"]`); return e.disabled || e.getAttribute('aria-disabled') === 'true'; },
    INVENTED.again),
    'a new letter waits its time'); await t.picture(a, 'sent');
  // A person waits the minute, and the button opens by itself on the card that nobody touched.
  await a.press(INVENTED.again, { win: 'sent', ms: 90_000 });
  await until('one more letter', async () => (await got(right)) === 2, 15_000); await wait(1500);
  t.same([await got(wrong), await got(right)], [1, 2], 'each address receives its own letters only');
  for (const address of [wrong, right])
    t.must((await place.practice.letters(address, { since })).every((l) => [l.to].flat().join() === address), `${address} is alone on its letters`);
  await a.press(INVENTED.another, { win: 'sent' }); await a.window('login');
  const [cancel] = await a.all(`${go(INVENTED.cancel)}, ${go('splash')}, ${go('close')}`, { win: 'login' }); t.must(cancel?.spot, 'the card has Cancel');
  await a.page.click(cancel.spot); await a.window('splash'); t.must(true, 'Cancel goes back to the splash'); await t.picture(a, 'splash');
  return '1 letter for the wrong address, 2 for the right one, and no secret on the card';
}
