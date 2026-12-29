// follows: proof
// 70 · Every window and the divider go back to their first place, and a draft stays.
// Red when: `restoreAll` of app/shell/commands.ts leaves the divider as it is, or draws a window again and loses what was typed in it,
// or `sizedBy` of app/shell/rules.ts gives a window the width or the height that it had before the corner moved.
import { INVENTED, until, wait, word } from './kit.mjs';
import { lending, near } from './look.mjs';
import { boxOf, compose, drag, kept } from './play.mjs';
export const line = 70, place = 'live', needs = ['a'], letters = {}, after = [2, 6], minutes = 1.5;
export async function run(t) {
  const [a] = await t.people('a'), keys = ['mail', 'board', 'calendar', 'compose'], body = word('Not lost '),
    divider = () =>
      a.page.eval(() => Math.round(document.querySelector('#w-desktop .divider').getBoundingClientRect().top - document.querySelector('#w-desktop').getBoundingClientRect().top));
  const all = async () => ({ ...Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await boxOf(a, k)]))), divider: [await divider()] }),
    like = (x, y) => Object.keys(x).every((k) => near(x[k], y[k]));
  await lending(a, async () => {
    await a.ask('PUT /api/desk/settings', {}, { remember: true }); await a.press(INVENTED.restorePlaces); await a.tidy();
    // The draft has its row in the MailBox before that window opens: a window whose list is a little too long grows when it opens, and a row more would change its height.
    await compose(a, { subject: word('Kept '), body }); await kept(a, body);
    for (const k of keys.slice(0, 3)) await a.open(`desk:${k}`, { win: 'desktop', shows: k });
    const opened = await all(); await a.press(INVENTED.restorePlaces); await wait(400); const first = await all();
    t.must(like(opened, first), `« Restore Window Positions » leaves a window that never moved where it opened: ${JSON.stringify([opened, first])}`);
    for (const [i, k] of keys.entries()) { await drag(a, k, '.title', 30 + i * 9, 24 + i * 7); await drag(a, k, '.bottom i', -40 - i * 5, -30 - i * 4); }
    const bar = await a.see('.divider', { win: 'desktop' }).catch(() => null);
    if (bar?.spot) await a.page.drag(bar.spot, [bar.spot[0], bar.spot[1] - 60]);
      else { await a.page.eval(() => document.querySelector('#w-desktop .divider').focus()); for (let i = 0; i < 5; i++) await a.key('ArrowUp'); }
    const moved = await all(); t.must([...keys, 'divider'].every((k) => !near(moved[k], first[k])), 'four windows and the divider have another place');
    const sized = keys.map((k) => [first[k].slice(2), moved[k].slice(2)]);
    t.must(sized.every(([was, now]) => was.every((n, i) => Math.abs(n - now[i]) > 5)), `the corner changed the width and the height of the four windows: ${JSON.stringify(sized)}`);
    await t.picture(a, 'moved');
    await a.press(INVENTED.restorePlaces); const back = await until('the first places', async () => { const now = await all(); return like(now, first) && now; }, 3000 * t.place.pace);
    t.must(back, 'every window and the divider go back to their first place and size'); t.must(keys.every((k) => back[k]), 'no window closed');
    await t.picture(a, 'restored');
    t.same(await a.value('body', { win: 'compose' }), body, 'the draft is kept'); await kept(a, body); await wait(1200);
    await a.reload(); for (const k of keys) await a.window(k); t.must(like(await all(), first), 'it is still so after a reload');
    t.same(await a.value('body', { win: 'compose' }), body, 'and the draft too');
    await a.ask('PUT /api/desk/settings', {}, { remember: false }); await a.reload();
    if (!(await a.open_()).includes('mail')) await a.open('desk:mail', { win: 'desktop', shows: 'mail' }); await drag(a, 'mail', '.title', 70, 50);
    t.must(!near(await boxOf(a, 'mail'), first.mail), 'with the memory switched off, A moves a window'); await wait(1200); await a.reload();
    if (!(await a.open_()).includes('mail')) await a.open('desk:mail', { win: 'desktop', shows: 'mail' });
    t.must(near(await boxOf(a, 'mail'), first.mail), 'after a reload it opens at its first place');
  });
  await a.reload().catch(() => {}); return 'four windows and the divider went back at once, and a draft stayed whole';
}
