// follows: proof
// 23 · Not listed and not available for chat.
// Red when: somebody who chose « not listed » keeps a line in the Directory (`&& listed` in `#line`, workers/bbs/src/people/person.ts).
import { INVENTED, item, letter, mailOf, room, until, word } from './kit.mjs';
import { openMail, openRoom } from './play.mjs';
export const line = 23, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3, 22], minutes = 0.4;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), him = await b.me(), subject = word('Before '), search = () => a.ask('GET /api/people', {}, { q: b.name });
  await letter(b, [a], subject);
  t.must((await search()).rows.some((r) => r.id === him.id), 'before, A finds B');
  const set = async (yes) => { await b.press('settings'); await b.window('settings'); await b.press(INVENTED.moreSettings, { win: 'settings' });
    for (const f of [INVENTED.notListed, INVENTED.chatField]) await b.tick(f, yes, { win: 'settings' }); await t.picture(b, 'settings');
    await b.ok('settings'); await b.shut('settings'); };
  await set(false);
  try {
    await until('the change', async () => !(await search()).rows.some((r) => r.id === him.id)); await a.open('desk:directory', { shows: 'directory' });
    await a.type('q', b.name, { win: 'directory' }); await a.never(item(`person:${him.id}`), { win: 'directory' }); t.must(true, 'A no longer finds B in the Directory');
    const r = await room(a, word('Quiet '), { hidden: true }); await openRoom(a, r); await a.press('invite', { win: `room-${r.id}` }); await a.window('invite');
    await a.never(item(`person:${him.id}`), { win: 'invite' }); await t.picture(a, 'invite');
    t.same((await a.ask('GET /api/people/online')).rows.filter((p) => p.id === him.id), [], 'B is not in the list of people to invite');
    await a.refused('POST /api/rooms/:id/invite', { id: r.id }, { person: him.id }); t.must(true, 'a direct invitation is refused');
    await a.tidy(); await openMail(a, await mailOf(a, subject)); await a.see('', { win: 'read', text: b.name });
    await letter(a, [b], `Re: ${subject}`, 'It still arrives.', { parent: { kind: 'letter', id: (await mailOf(a, subject)).id } });
    t.must(true, 'the old message opens with the name of B, and an answer to it arrives');
  } finally { await b.ask('PUT /api/desk/settings', {}, { listed: true, chat: true, online: true }); }
  return 'B left the Directory and the invitations, and the old letters still work';
}
