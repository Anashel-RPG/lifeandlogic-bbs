// follows: proof
// 1 · A visitor enters as a guest, reads an open conference, and is led to the sign-in and back to the same post.
// Red when: the way back after a sign-in leads to the first page (`wayBack` in workers/bbs/app/sign/rules.ts gives « / » for every address).
import { INVENTED, conference, post, until, wait, word } from './kit.mjs';
import { asVisitor, openConference, openPost } from './play.mjs';
export const line = 1, place = 'live', needs = ['a', 'c', 'v'], letters = { c: 1 }, after = [2], makes = { a: 1 }, minutes = 0.2;
export async function run(t) {
  const a = await t.seat('a'), title = word('Lantern '), body = `The lamp of the pier is lit. ${word('mark')}`;
  const open = await conference(a, word('Open pier '), { visitors: 'reader' }), row = await post(a, open, title, body);
  // The edge gives a visitor the list of the conferences as it was three seconds ago at most.
  await until('the conference in the list of a visitor', async () => (await t.place.call('/api/desk/board')).text.includes(open.id), a.long); await wait(3500);
  const v = await t.seat('c', 'computer', { signed: false }); // the visitor who will become account C, in a browser that has no session
  await asVisitor(v);
  await v.window('splash', { ms: v.long }); t.must(true, 'the visitor sees the splash');
  t.same((await v.ask('GET /api/hello')).me, null, 'this browser has no account');
  await v.press(INVENTED.guest); await v.window('desktop');
  await openConference(v, open); await openPost(v, open, row, body); t.must(true, 'the visitor reads the post of the open conference');
  await t.shot(v, 'visitor');
  const seen = await v.page.eval(() => `${document.documentElement.outerHTML}\n${document.body.innerText}`), page = (await t.place.call(`/c/${open.id}/${row.n}`)).text;
  t.same(`${seen}${page}`.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g), null, 'no email address in the page nor in the public copy of the post');
  // The address of the board itself, and the page where its operator answers, are public.
  const said = `${seen}${page}`.toLowerCase().replaceAll(new URL(t.site).host, '').replaceAll(/https:\/\/[\w.-]+\/contact\b/g, '');
  t.same(t.words('names').filter((name) => said.includes(name.toLowerCase())), [], 'no private name in the page nor in the public copy');
  await v.press('reply', { win: 'post' }); await v.window('login'); t.must(true, 'Reply asks the visitor to sign in');
  const letter = await v.askLink({ from: null });
  await v.goto(letter.link); await v.join();
  await v.see('', { win: 'post', text: body, ms: v.long }); t.must(true, 'after the sign-in, the same post is on the screen');
  return `the visitor read « ${title} », pressed Reply, signed in as C and came back to post ${row.n}`;
}
