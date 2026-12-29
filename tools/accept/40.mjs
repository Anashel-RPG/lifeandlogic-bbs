// follows: proof, release
// 40 · A new version goes live while A is writing and B is chatting.
// Red when: the new version does not know the sessions of the older one (`cookie` in workers/bbs/src/gates.ts), or its page does not find the windows that the older page left
// (`layoutKey` in workers/bbs/app/shell/rules.ts).
// The page that lives through the change is the older one. When it forgets a flag, a line or a text, or loads itself again at once (`offer` in workers/bbs/app/shell/news.ts),
// this line is red at the next release.
import { conference, post, room, until, wait, word } from './kit.mjs';
import { compose, laidIn, openConference, openRoom, postItem, saidIn } from './play.mjs';
export const line = 40, place = 'live', needs = ['a', 'b'], letters = {}, makes = { b: 1 }, after = [2, 3, 37], minutes = 10, alone = true;
/** One line, as a person says it. The field is closed while the board does not answer, and what stands in it waits for the next Enter. */
async function tell(b, win, text) {
  const field = async () => (await b.all('[name="line"]', { win }))[0], open = () => until('the open field of the room', async () => (await field())?.disabled === false, 180_000);
  for (let tries = 0; tries < 20; tries++) {
    await open(); await b.type('line', text, { win }).catch(() => {}); if ((await field())?.text !== text) continue;
    await b.key('Enter'); if ((await field())?.text === '') return;
  }
  throw new Error(`B cannot say « ${text} »`);
}
export async function run(t) {
  // The story begins under an older version, so the one that comes brings a page that is new.
  await t.release('before'); const [a, b] = await t.people('a', 'b'), r = await room(b, word('Moving ')), conf = await conference(b, word('Flagged ')), posts = [];
  for (const x of ['Untouched ', 'Marked ', 'Between ']) posts.push(await post(b, conf, word(x)));
  const [win, talk] = [`conf-${conf.id}`, `room-${r.id}`], start = word('I am writing '), typed = [], said = [], beat = t.place.practice ? 900 : 3000; let turns = 0, going = true, loads = 0;
  let changing = false, between = null;
  for (const s of [a, b]) { for (const old of await s.all('#notice button', { text: 'Close the notice' })) if (old.spot) await s.page.click(old.spot); await openRoom(s, r); }
  await openConference(a, conf); await compose(a, { subject: word('Through '), body: start });
  const version = () => a.page.eval(() => document.querySelector('meta[name="release"]')?.content), sessions = [(await a.me()).session, (await b.me()).session], old = await version(),
    // A person raises the number of the release when each open page has to take the new one, and the pages then say so. With the same number, none is asked.
    raised = async () => (await a.page.eval(async () => (await fetch('/release.json', { cache: 'no-store' })).json())).release > Number.parseInt(old, 10),
    shown = async () => { const all = []; for (const p of posts) all.push((await a.state(postItem(conf, p), { win })).includes('unread')); return all; },
    kept = async () => { const m = (await a.ask('GET /api/desk')).marks.find((x) => x.conference === conf.id) ?? { upto: 0, read: [], unread: [] };
      return posts.map(({ n }) => (n > m.upto ? !m.read.includes(n) : m.unread.includes(n))); };
  t.same([await shown(), await kept()], [[true, true, true], [true, true, true]], 'the three posts are unread for A'); for (const s of [a, b]) s.page.raw.on('load', () => { loads += 1; });

  // A writes, and turns the same flag from time to time. B talks. Both go on until some time after the change.
  // In the practice place the board is away for some seconds between two versions. A turns the flag of another post in that moment, once, so no later turn hides a loss.
  const silent = async () => !t.place.practice || !(await t.place.health().catch(() => null)),
    turn = async (row, unread) => { await a.pick(postItem(conf, row), { win }); await a.press('flag'); await a.unread(postItem(conf, row), unread, { win }); };
  const writing = (async () => { for (let i = 0; going; i++) { await a.type('body', ` ${i}`, { win: 'compose', add: true }); typed.push(i);
    for (const end = Date.now() + beat; Date.now() < end; await wait(50)) if (changing && between === null && await silent()) { await turn(posts[2], false); between = await silent(); }
    if (i % 8 === 4) { await turn(posts[1], turns % 2 === 1); turns += 1; } } })();
  const talking = (async () => { for (let i = 0; going; i++) { const text = word(`line ${i} `); await tell(b, talk, text); said.push(text); await wait(1.5 * beat); } })();
  const change = async () => { await until('the first words', () => typed.length > 5 && said.length > 3 && turns, 120_000);
    changing = true; await t.release('again'); changing = false; const at = [typed.length, said.length, turns];
    await until('more words after the change', () => typed.length > at[0] + 2 && said.length > at[1] + 2 && turns > at[2], 120_000); t.must(true, 'A was typing and B was talking, before and after');
    t.must(between, t.place.practice ? 'A turned a flag while the board was away' : 'A turned a flag while the new version was on its way');
    if (await raised()) { await a.see('#notice button', { text: 'Load it now', ms: 90_000 }); t.must(true, 'the page of A says that a new version is ready'); } };
  for (const one of [writing, talking]) one.catch(() => {});
  try { await Promise.race([change(), writing, talking]); } finally { going = false; } await writing; await talking;

  const text = await a.value('body', { win: 'compose' }); t.same(text, `${start} ${typed.join(' ')}`, `the text of A is whole: ${typed.length} pieces`);
  await until('the saved draft', async () => (await a.ask('GET /api/drafts')).rows.some((d) => d.body === text), 2 * a.long);
  const lines = await saidIn(b, r); t.same(lines.map((l) => l.text), said, `the board has the ${said.length} lines of B, once each and in their order`);
  for (const s of [a, b]) { await until(`the last line for ${s.called}`, async () => (await laidIn(s, r)).at(-1) === lines.at(-1).item, 2 * s.long);
    t.same(await laidIn(s, r), lines.map((l) => l.item), `${s.called} sees each of them once, in the same order`); }
  const flags = [true, turns % 2 === 0, false]; t.same(await shown(), flags, `the flags of A are as A left them, after ${turns} turns and that one`);
  await until('the same flags on the board', async () => String(await kept()) === String(flags)); t.must(true, 'and the board has the same');
  t.same([(await a.me()).session, (await b.me()).session], sessions, 'nobody had to sign in again'); t.same(loads, 0, 'no page was loaded again under their hands');

  // The version that came has another page. A loads it at the moment that A chooses.
  await t.picture(a, 'after'); if (await raised()) await a.click('#notice button', { text: 'Load it now' }); else await a.reload();
  await until('the new page', () => loads > 0, 2 * a.long);
  for (const key of [talk, win, 'compose']) await a.window(key, { ms: 2 * a.long }); t.must(await version() !== old, 'the page of A is the new one, and its windows are back');
  await until('the text of A, in the new page', async () => (await a.value('body', { win: 'compose' })) === text, 2 * a.long);
  t.same([await shown(), (await a.me()).session], [flags, sessions[0]], 'with the text, the flags and the same session'); await t.picture(a, 'loaded');
  return `${typed.length} pieces of text, ${said.length} lines and ${turns} turns of a flag went through the change of version`;
}
