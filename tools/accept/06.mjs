// follows: proof
// 6 · Every icon opens a working screen, and the layout of windows belongs to its owner.
// Red when: a page that opens leaves the windows closed (`openAgain` in workers/bbs/app/shell/layout.ts).
import { DESK, until, wait } from './kit.mjs';
import { boxOf } from './play.mjs';
export const line = 6, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.5;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), layoutOfB = async () => JSON.stringify((await b.ask('GET /api/desk')).layouts);
  // The page of B writes its own layout a moment after its last window moved. What A does is measured from there.
  const before = await until('the layout of B at rest', async () => { const one = await layoutOfB(); await wait(2000); return one === (await layoutOfB()) && one; });
  // « Create My BBS » is there until this person has one: the line of the BBSes opens it.
  const icons = (await a.all('[data-item^="desk:"]', { win: 'desktop' })).map((h) => h.item.slice(5)).filter((key) => key !== 'make-home').sort();
  t.same(icons, Object.keys(DESK).sort(), 'the home screen has its icons');
  for (const key of icons) {
    const had = await a.open_(); await a.open(`desk:${key}`, { win: 'desktop' });
    const win = DESK[key] ?? await until('the window of News', async () => (await a.open_()).find((w) => w && !had.includes(w)));
    await a.window(win, key === 'news' ? { text: 'News' } : {}); const [bad] = await a.all('[role=alert], [data-state~="failed"]', { win });
    t.must(!bad && (await a.see('.content', { win })).box[3] > 40, `« ${key} » opens a working screen`);
    await a.press('close', { win }); await a.shut(win);
  }
  const keys = ['mail', 'board', 'calendar']; for (const key of keys) await a.open(`desk:${key}`, { win: 'desktop', shows: DESK[key] });
  const drag = async (win, css, dx, dy) => { const { spot, front, box } = await a.see(css, { win }), from = spot ?? front ?? box;
    await a.page.drag(from, [from[0] + dx, from[1] + dy]); };
  let was = await boxOf(a, 'calendar'); await drag('calendar', '.title', 40, 30); let now = await boxOf(a, 'calendar');
  t.must(Math.abs(now[0] - was[0]) > 5 || Math.abs(now[1] - was[1]) > 5, 'a window moves with its title');
  was = now; await drag('calendar', '.bottom i', -60, -50); now = await boxOf(a, 'calendar');
  t.must(now[2] < was[2] && now[3] < was[3], 'a window takes another size with its corner');
  await a.press('tile'); const tiled = []; for (const key of keys) tiled.push([key, await boxOf(a, key)]);
  const apart = tiled.every(([k, p]) =>
    tiled.every(([l, q]) => k === l || p[0] + p[2] <= q[0] + 2 || q[0] + q[2] <= p[0] + 2 || p[1] + p[3] <= q[1] + 2 || q[1] + q[3] <= p[1] + 2));
  t.must(apart, 'tiled windows do not cover each other');
  await a.press('close', { win: 'board' }); await a.shut('board'); await drag('mail', '.title', 24, 18);
  const left = [await boxOf(a, 'mail'), await boxOf(a, 'calendar')]; await new Promise((done) => { setTimeout(done, 1500); });
  await a.reload(); for (const key of ['mail', 'calendar']) await a.window(key);
  t.must(!(await a.open_()).includes('board'), 'the windows that were open are open again by themselves, and the closed one stays closed');
  const back = [await boxOf(a, 'mail'), await boxOf(a, 'calendar')];
  t.must(left.flat().every((n, i) => Math.abs(n - back.flat()[i]) <= 1), `the layout of A is back after a reload: ${JSON.stringify(back)}`);
  t.same(await layoutOfB(), before, 'the layout of B did not change');
  return `${icons.length} icons opened, windows moved, sized, tiled and closed, and the layout came back to the pixel`;
}
