// follows: proof
// 67 · Four choices of Settings: Cancel leaves them, Save applies them at once, and they follow their owner.
// Red when: `useIcons` (app/kit/icons.ts) changes the icons and leaves the flags, or `START` (src/desk/settings.ts) opens with one click for a new member,
// when Save leaves one of the four choices behind (`changeOf` of app/desk/rules.ts), or a window that moved comes back where it was with the memory switched off (app/shell/layout.ts).
import { INVENTED, asConference, download, draft, go, item, letter, print, send, until, upload, wait, word } from './kit.mjs';
import { near } from './look.mjs';
import { film, player, wav } from './media.mjs';
import { boxOf, drag } from './play.mjs';
export const line = 67, place = 'live', needs = ['a', 'b', 'c'], letters = {}, after = [2, 3, 4, 65], minutes = 2;
const FOUR = ['icons', 'single', 'autoplay', 'remember'], four = (s) => Object.fromEntries(FOUR.map((k) => [k, s[k]]));
/** The drawings on the screen: the set, the name and the arrival of each icon, and whether it belongs to the Desktop, then the set and the name of each unread flag. */
const drawn = (seat) =>
  seat.page.eval(() => { const of = (from) => /\/icons\/([\w-]+)\/([\w-]+)\.png/.exec(from)?.slice(1) ?? [from, ''], shown = (e) => e.getBoundingClientRect().width > 0;
    return { icons: [...document.querySelectorAll('#stage .glyph > img')].filter(shown).map((e) => [...of(e.src), e.complete && e.naturalWidth > 0, !!e.closest('#w-desktop')]),
      flags: [...document.querySelectorAll('#stage .signal')].filter(shown).map((e) => of(getComputedStyle(e).backgroundImage)) }; });
/** The same, once every drawing is there and all of them are of that set. */
const worn = (seat, set) => until(`every drawing of the set ${set}`, async () => { const d = await drawn(seat);
  return d.icons.length > 11 && d.icons.every(([s, , there]) => s === set && there) && d.flags.every(([s, name]) => s === set && name === 'flag') && d; }, 3000 * seat.place.pace, 40);
/** What is not as it must be: a drawing of another set, one of the Desktop that was there and is gone, or fewer flags than before. The window of an invitation comes and goes with its own. */
const odd = (was, now, set) => { const all = [...now.icons, ...now.flags], names = new Set(all.map((one) => one[1]));
  return [...all.filter((one) => one[0] !== set).map((one) => `${one[0]}/${one[1]}`),
    ...was.icons.filter((one) => one[3]).map((one) => one[1]).filter((name) => !names.has(name)).map((name) => `${name} is gone`),
    ...(now.flags.length < was.flags.length ? [`${was.flags.length} flags became ${now.flags.length}`] : [])]; };
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), settings = async (s) => (await s.ask('GET /api/desk')).settings, first = await settings(a), his = four(await settings(b)), sent = [];
  const { ICON_SETS: sets } = await import('../../workers/bbs/src/shapes/base.ts'), other = sets.find((s) => s !== sets[0]); t.same(sets.length, 5, 'there are five sets');
  await letter(b, [a], word('Flag ')); const library = (await a.ask('GET /api/desk/board')).conferences.find((x) => x.kind === 'library'), plays = {};
  for (const [kind, end, bytes] of [['sound', 'wav', wav(6)], ['movie', 'mp4', await film(a, 6)]]) {
    const name = `${word('auto')}.${end}`, file = await upload(a, name, bytes); await send(a, draft([asConference(library)], name, `A ${kind}.`, { files: [file.id] }));
    plays[kind] = await until(name, async () => (await a.ask('GET /api/conferences/:id/library', { id: library.id }, {})).rows.find((r) => r.file.name === name)); }
  const ticked = { icons: other, single: true, autoplay: true, remember: false };
  const fill = async (set, yes) => { await a.press('settings'); await a.window('settings'); await a.choose('icons', set, { win: 'settings' });
    for (const k of ['single', 'autoplay', 'remember']) await a.tick(k, yes[k], { win: 'settings' }); };
  a.page.raw.on('request', (r) => { if (r.method() === 'PUT' && r.url().endsWith('/api/desk/settings')) sent.push(r.postData()); });
  try {
    await newcomer(t, c, plays.sound.file.id);
    await a.ask('PUT /api/desk/settings', {}, { icons: sets[0], single: false, autoplay: false, remember: true }); await a.reload(); await a.tidy();
    const start = four(await settings(a)), was = await worn(a, sets[0]); t.must(was.flags.length > 0, `${was.icons.length} icons and ${was.flags.length} unread flags are on the screen`);
    // The button of the form. The box of the title asks first whether to leave without saving.
    await fill(other, ticked); await a.click(`.bar ${go(INVENTED.dismiss)}`, { win: 'settings' }); await a.shut('settings');
    t.same(odd(was, await drawn(a), sets[0]), [], 'Cancel changes no drawing on the screen'); await a.reload();
    t.same([sent, four(await settings(a)), odd(was, await worn(a, sets[0]), sets[0])], [[], start, []], 'nor a choice on the board, and nothing was sent');
    for (const set of [...sets.slice(1), sets[0]]) { await fill(set, { single: false, autoplay: false, remember: true });
      await a.press(INVENTED.saveSettings, { win: 'settings' }); const pressed = Date.now(); await a.shut('settings'); const now = await worn(a, set), took = Date.now() - pressed;
      t.same(odd(was, now, set), [], `« ${set} »: the ${now.icons.length} icons and the ${now.flags.length} flags changed, ${took} ms after Save`);
      await t.picture(a, set); }
    for (const one of ['mail', 'flag']) t.same(new Set(await Promise.all(sets.map(async (set) => print((await download(a, `/icons/${set}/${one}.png`)).bytes)))).size, 5,
      `the five sets give five different pictures for « ${one} »`);
    await fill(other, ticked); await a.press(INVENTED.saveSettings, { win: 'settings' }); await a.shut('settings');
    await until('the board after Save', async () => (await settings(a)).autoplay); t.same(four(await settings(a)), ticked, 'the board has the four choices as A ticked them');
    await a.click(item('desk:mail'), { win: 'desktop' }); await a.window('mail'); const row = await a.see('[data-item^="letter:"]', { win: 'mail' });
    await a.click(item(row.item), { win: 'mail' }); await a.window('read'); t.must(true, 'one click opens an icon and a row'); await a.tidy();
    for (const [kind, { file }] of Object.entries(plays)) {
      await a.press('files'); await a.window('files'); await a.click(item(`file:${file.id}`), { win: 'files' }); await a.window(kind);
      await until(`the ${kind} that starts by itself`, async () => { const p = await player(a, kind); return p && !p.paused && p.at > 0; }, a.long);
      t.must(true, `one click opens a ${kind}, which starts by itself`); await a.press('close', { win: kind }); }
    await a.tidy(); await forgets(t, a);
    const far = await t.seat('a', 'second'); await far.reload(); await far.tidy();
    t.same(four(await settings(far)), ticked, 'the four choices follow A to another computer');
    await worn(far, other); await far.click(item('desk:mail'), { win: 'desktop' }); await far.window('mail'); await far.tidy();
    t.must(true, 'the same drawings are there, and one click opens');
    t.same(four(await settings(b)), his, 'those of B did not change'); await b.reload(); await worn(b, his.icons);
    t.must(true, 'and the screen of B has its own drawings');
  } finally {
    await a.ask('PUT /api/desk/settings', {}, four(first));
    for (const { n } of Object.values(plays)) await a.ask('POST /api/conferences/:id/remove', { id: library.id }, { n, why: 'End of the test.' }); }
  return `five sets, one click, a film and a sound that start by themselves, and windows that forget their place, for A alone`;
}
/** With the memory of windows switched off, a window that A moved opens at its first place after a reload. */
async function forgets(t, a) {
  const mail = async () => { if (!(await a.open_()).includes('mail')) { await a.click(item('desk:mail'), { win: 'desktop' }); await a.window('mail'); } return boxOf(a, 'mail'); };
  const first = await mail(); await drag(a, 'mail', '.title', 70, 50); t.must(!near(await mail(), first), 'A moves a window'); await wait(1200); await a.reload();
  t.must(near(await mail(), first), 'and after a reload it opens at its first place, because A switched the memory of windows off'); await a.tidy();
}
/** Somebody who never opened Settings: one click selects, two open, and nothing plays before Play. */
async function newcomer(t, c, file) {
  const { single, autoplay } = (await c.ask('GET /api/desk')).settings; t.same([single, autoplay], [false, false], 'a new member has made no choice yet');
  await c.reload(); await c.tidy(); await c.pick('desk:mail', { win: 'desktop' }); await c.see(`${item('desk:mail')}.selected`, { win: 'desktop' });
  await c.never('', { win: 'mail', for: 800 }); t.must(true, 'their one click only selects'); await t.picture(c, 'selected');
  await c.open('desk:mail', { win: 'desktop', shows: 'mail' }); t.must(true, 'two clicks open'); await c.tidy();
  await c.open('desk:files', { win: 'desktop', shows: 'files' }); await c.open(`file:${file}`, { win: 'files', shows: 'sound' });
  await until('the sound that can play', async () => (await player(c, 'sound'))?.ready >= 3, c.long);
  for (const end = Date.now() + 1500; Date.now() < end;) { const p = await player(c, 'sound'); if (!p.paused || p.at > 0) t.must(false, 'nothing plays before Play'); }
  t.must(true, 'nothing plays before Play'); await c.tidy();
}
