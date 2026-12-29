// follows: proof
// 7 · A shortcut to a conference shows the same unread state as the original.
// Red when: a shortcut does not follow the marks of its conference (`unreadOf(conference.id)` in workers/bbs/app/desk/things.ts).
import { INVENTED, conference, post, until, word } from './kit.mjs';
import { openConference, openPost, postItem } from './play.mjs';
export const line = 7, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], makes = { b: 1 }, minutes = 0.3;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(b, word('Shortcut ')), row = await post(b, conf, word('Tide '));
  // Another step can leave the Desktop window over the whole screen: the shortcuts stand behind it.
  await a.press('restore-positions');
  await a.open('desk:board', { shows: 'board' }); await a.unread(`conf:${conf.id}`, true, { win: 'board' });
  await a.pick(`conf:${conf.id}`, { win: 'board' }); await a.press(INVENTED.shortcut);
  const cut = await until('the shortcut', async () => (await a.ask('GET /api/desk')).shortcuts.find((s) => s.target === conf.id)), id = `shortcut:${cut.id}`;
  await a.unread(id, true, { win: 'ground' }); t.must(true, 'the shortcut and the original are both unread');
  await a.press('close', { win: 'board' }); await a.open(id, { win: 'ground', shows: `conf-${conf.id}` }); await openPost(a, conf, row);
  t.must(true, 'A reads through the shortcut');
  await a.unread(id, false, { win: 'ground' }); await a.open('desk:board', { shows: 'board' }); await a.unread(`conf:${conf.id}`, false, { win: 'board' });
  t.must(true, 'both are read after the reading');
  await a.pick(postItem(conf, row), { win: `conf-${conf.id}` }); await a.press('flag');
  await a.unread(id, true, { win: 'ground' }); await a.unread(`conf:${conf.id}`, true, { win: 'board' }); t.must(true, 'both are unread again after Mark Unread');
  await a.pick(id, { win: 'ground' }); await a.press(INVENTED.unshortcut); await a.gone(`[data-item="${id}"]`, { win: 'ground' });
  t.same((await a.ask('GET /api/desk')).shortcuts.filter((s) => s.target === conf.id), [], 'the shortcut is gone from the board too');
  await a.tidy(); await openConference(a, conf); await a.see(`[data-item="${postItem(conf, row)}"]`, { win: `conf-${conf.id}` });
  t.must(true, 'the original is still reachable, with its post');
  return `one state on « ${conf.name} » and on its shortcut, read then unread, and the original stays`;
}
