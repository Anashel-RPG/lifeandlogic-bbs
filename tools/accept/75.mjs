// follows: proof
// 75 · A changes their profile, and every window says the new name.
// Red when: app/people/profile.ts saves the name and nobody asks for the news (`askHello`, `askDesk` and `tell`), or an empty name closes the window.
import { INVENTED, conference, item, letter, mailOf, post, until, word } from './kit.mjs';
import { openConference, openPost } from './play.mjs';
export const line = 75, place = 'live', needs = ['a', 'b'], letters = {}, makes = { b: 1 }, after = [2, 3, 13, 22, 74], minutes = 1, alone = true;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), me = await a.me(), first = await a.ask('GET /api/people/:id', { id: me.id }), conf = await conference(b, word('Renamed ')),
    old = await post(a, conf, word('Older ')), next = `Zelda ${word('Q').toUpperCase().slice(0, 6)}`, place_ = word('Port '), about = word('I like maps '),
    session = (await a.ask('GET /api/sessions')).rows.find((s) => s.here);
  await b.open('desk:directory', { shows: 'directory' }); await b.type('q', a.name, { win: 'directory' }); await b.see(item(`person:${me.id}`), { win: 'directory' });
  await a.open('desk:mail', { win: 'desktop', shows: 'mail' }); await openConference(a, conf); await a.open('desk:session', { win: 'desktop', shows: 'session' });
  const fill = async (name) => { await a.type('name', name, { win: 'profile' }); await a.type('location', place_, { win: 'profile' });
    await a.type('about', about, { win: 'profile' }); await a.press(INVENTED.saveProfile, { win: 'profile' }); };
  await a.press('profile'); await a.window('profile');
  for (const [name, what] of [['', 'an empty name'], [b.name, 'the name of somebody else'], [b.name.toUpperCase(), 'the same name in capitals']]) { await fill(name);
    const no = await a.see('[role=alert], .wrong', { win: 'profile' }); t.must(no.text.length > 8, `${what} is refused in words: « ${no.text.slice(0, 70)} »`);
    t.same([await a.value('name', { win: 'profile' }), await a.value('location', { win: 'profile' }), await a.value('about', { win: 'profile' })], [name, place_, about],
      'and what A typed stays');
    t.same((await a.me()).name, me.name, 'nothing changed'); }
  await t.picture(a, 'refused');
  let loads = 0; for (const s of [a, b]) s.page.raw.on('load', () => { loads += 1; });
  try {
    await fill(next);
    await until('the new name in the windows of A',
      async () => { const names = await a.page.eval(() => [...document.querySelectorAll('[data-member]')].map((e) => e.innerText.trim()));
        return names.length >= 3 && names.every((n) => n.includes(next)) && names; },
      5000 * t.place.pace);
    t.must(true, 'the new name shows at once in the windows of A'); await t.picture(a, 'renamed');
    await b.type('q', next, { win: 'directory' }); await b.see(item(`person:${me.id}`), { win: 'directory', text: next, ms: 10_000 * t.place.pace });
    t.must(true, 'B finds it in the Directory'); const row = await post(a, conf, word('Newer ')); t.same(row.from.name, next, 'the next message of A carries it');
    const subject = word('Letter '); await letter(a, [b], subject); t.must(JSON.stringify(await mailOf(b, subject)).includes(next), 'the next letter too');
    const now = (await a.ask('GET /api/sessions')).rows.find((s) => s.here);
    t.same([now?.id, loads, (await b.me()).name], [session?.id, 0, b.name], 'nobody signed in again, and no page was loaded again');
    await b.tidy(); await openConference(b, conf); await openPost(b, conf, old); await b.click('.byline', { win: 'post' }); await b.see('.pairs', { win: 'person' });
    await until('the new words in the profile', async () => { const text = await b.text('person'); return [next, place_, about].every((w) => text.includes(w)); }, 8000);
    t.must(true, 'an older message still opens the same profile, with its new words');
    await t.picture(b, 'profile');
  } finally { await a.ask('PUT /api/people/me', {}, { name: me.name, location: first.location, about: first.about }); }
  await until('the first name again', async () => (await a.me()).name === me.name);
  return `« ${me.name} » became « ${next} » in every window, for A and for B, then took the first name back`;
}
