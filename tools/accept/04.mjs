// follows: proof
// 4 · The network is cut three times during one sign-in: when the letter is asked, and twice after the board has heard the link and before its answer arrives.
// Each lost answer leaves a session that nobody holds. After the retry one session is there, the one of this browser, for the same account.
// Red when: the same link leaves the session that nobody has used (`if (unused) this.#end(id)` in workers/bbs/src/sign/person.ts),
//   or Cancel lets the question go when the network is back (`stop()` in `cancel`, workers/bbs/app/sign/login.ts).
import { INVENTED, go, until } from './kit.mjs';
import { asVisitor } from './play.mjs';
export const line = 4, place = 'live', needs = ['a'], letters = { a: 1 }, after = [2], minutes = 0.3;
const SAYS = '[data-state~="waiting"], [data-state~="offline"], [role=alert]', link = (url) => url.pathname === '/sign-in';
export async function run(t) {
  const first = await t.seat('a'), me = await first.me(), rows = async () => (await first.ask('GET /api/sessions')).rows, before = (await rows()).map((r) => r.id);
  const a = await t.seat('a', 'second', { signed: false }); await asVisitor(a); let asked = 0;
  a.page.raw.on('request', (r) => { if (new URL(r.url()).pathname === '/sign-in/ask') asked += 1; });
  const says = async (when) => { const { text } = await a.see(SAYS, { win: 'login', ms: a.long }); t.must(text.length > 10, `${when}, the window says « ${text.slice(0, 90)} »`); };

  if (!(await a.open_()).includes('login')) await a.press('login');
  await a.type('email', a.email, { win: 'login' }); await a.net(false); await a.ok('login'); await says('the letter is asked with no network');
  await a.press(INVENTED.cancel, { win: 'login' }); await a.gone(SAYS, { win: 'login' });
  t.same(await a.value('email', { win: 'login' }), a.email, 'Cancel stops the wait, and the address that was typed stays');
  const had = asked; await a.net(true); await a.said('online again', { ms: a.long }); t.same(asked, had, 'the network is back, and what was cancelled does not leave by itself');

  const letter = await a.askLink({ from: null });
  /** Opens the link and loses the answer: the network goes deaf just before the question leaves. The board opens a session, and gives its number to nobody. */
  const lose = async (...known) => {
    await a.page.raw.route(link, (route) => { if (route.request().method() === 'POST') a.browser.network.deaf(); return route.continue(); });
    a.page.goto(letter.link).catch(() => {});
    const { id } = await until('the session of the lost answer', async () => (await rows()).find((r) => !known.includes(r.id)), a.long); await a.page.raw.unroute(link);
    t.same((await a.ask('GET /api/hello')).me, null, 'the board opened a session, and this browser does not have it'); return id;
  };
  const one = await lose(...before); await says('the link is open and no answer comes');
  await a.press(INVENTED.cancel, { win: 'login' }); await a.shut('login'); t.must(true, 'Cancel closes the window while the board is silent');
  await a.net(true); const two = await lose(...before, one), fresh = async () => (await rows()).map((r) => r.id).filter((id) => !before.includes(id));
  t.same(await fresh(), [two], 'the same link opens again, and the session of the first lost answer is gone');
  await a.net(false); await a.see('[role=alert]', { win: 'login', ms: a.long }); await says('the network is gone'); await a.see(go(INVENTED.retry), { win: 'login' });
  // The page tries again by itself when it finds the network, so the button may leave before the person presses it.
  await a.net(true); const by = await a.press(INVENTED.retry, { win: 'login', ms: 2000 }).then(() => 'by its button', () => 'by itself');
  await a.see('#w-join, #w-desktop', { ms: a.long }); const now = await a.me();
  t.same([now.id, now.standing], [me.id, 'member'], `the retry, ${by}, signs in the account that was there, and no second one exists`); await a.inside();
  t.same(await fresh(), [now.session], 'one new session, the one of this browser: nothing stays of the two lost answers');
  t.must((await rows()).every((r) => r.device && r.signedIn && r.ends > r.signedIn), 'each session of the list is whole: device, beginning and end');
  return `cut at the letter and twice at the link, then signed in ${by} as the same account, with one new session`;
}
