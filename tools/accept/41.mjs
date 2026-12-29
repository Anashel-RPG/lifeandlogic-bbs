// follows: proof
// 41 · Three looks, one board: the same windows, the same commands, the same draft, and the choice follows the person.
// Red when: a command leaves the menus of one look (`menusOf` in workers/bbs/app/shell/tables.ts), or acts in one look alone,
// or an unread row loses its pennant (`how.flag` in workers/bbs/app/kit/icons.ts).
import { INVENTED, LOOKS, asConference, conference, draft, field, item, letter, mailOf, post, role, rowOf, send, until, wait, word } from './kit.mjs';
import { compose, find, historyOf, kept, menusOf, mine, openConference, openPost, postItem } from './play.mjs';
export const line = 41, place = 'live', needs = ['a', 'b'], letters = {}, makes = { b: 1 }, after = [2, 3, 4], minutes = 0.9;
/** The commands that place the windows stand in « View » in one look and in « Window » in the two others. Stripes rolls a window up, and the two others put it at the foot. */
const PLACES = ['arrange', 'cycle', 'move-window', 'restore-positions', 'size-window', 'stack', 'tile', 'zoom'], SMALL = { stripes: 'shade', office: 'min', early: 'min' };
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(b, word('Looks '), { hidden: true, supervised: true }), win = `conf-${conf.id}`, first = (await mine(a)).look;
  await role(b, conf, a, 'contributor'); const read = await post(b, conf, word('Read ')), fresh = await post(b, conf, word('Unread ')), waits = word('My wait ');
  await send(a, draft([asConference(conf)], waits, 'Held.')); t.same((await until('the held post', () => rowOf(a, conf.id, waits))).state, 'pending', 'a post of A waits for a yes');
  const subject = word('Letter '), body = `Across three looks. ${word('draft')}`, four = ['mail', 'calendar', win, 'compose'], row = postItem(conf, fresh);
  await letter(b, [a], subject); const mail = await mailOf(a, subject);
  await until('the words in the search', async () => (await a.ask('GET /api/search', {}, { q: fresh.subject, where: 'all' })).hits.length, 4 * a.long);
  // four windows, and a message that is not finished
  await openConference(a, conf); await openPost(a, conf, read); await a.unread(postItem(conf, read), false, { win });
  await a.press('close', { win: 'post' }); await a.press('close', { win: 'board' });
  for (const k of ['mail', 'calendar']) await a.open(`desk:${k}`, { win: 'desktop', shows: k }); await compose(a, { subject: word('Draft '), body }); await kept(a, body);

  /** The words of the four windows, once nothing moves in them. */
  const content = async () => { for (let i = 0, last = ''; ; i++) {
    const now = await a.page.eval((keys) => keys.map((k) => document.querySelector(`:is(#w-${k}, [data-win="${k}"]) .content`)?.innerText.replace(/\s+/g, ' ').trim().toLowerCase()), four);
    if (String(now) === last || i > 20) return now; last = String(now); await wait(700); } };
  /** Every line of every menu, while the message is at the front: its name, what it does, and whether it can act. */
  const commands = async (look) => {
    await a.click(field('subject'), { win: 'compose' }); const all = await menusOf(a), has = (go) => all.some((l) => l.go === go), aside = [...PLACES, 'shade', 'min'];
    t.same([PLACES.filter((go) => !has(go)), ['shade', 'min'].filter(has)], [[], [SMALL[look]]], `${look}: the menus hold each command that places a window`);
    return [...new Set(all.filter((l) => !aside.includes(l.go)).map((l) => `${l.go} · ${l.name} · ${l.off ? 'closed' : 'open'}`))].sort(); };
  const change = async (look) => { await a.press('settings'); await a.window('settings'); await a.choose(INVENTED.look, look, { win: 'settings' }); await a.ok('settings');
    await a.shut('settings'); await until(look, () => a.page.eval((l) => !!document.querySelector(`#stage.${l}`), look)); };
  /** What a person does every day, done on the screen. Each command shows its effect, and the last ones put back what the first ones changed. */
  const act = async (look) => {
    await a.pick(postItem(conf, read), { win }); await a.press('next', { win }); await a.see('', { win: 'post', text: fresh.subject }); // the calendar has a « next » of its own
    await a.unread(row, false, { win });
    await a.press('close', { win: 'post' }); await a.pick(row, { win }); await a.press('flag'); await a.unread(row, true, { win });
    t.must((await historyOf(a, a.name)).includes(a.name), `${look}: Next Unread opens the message, Unread puts its mark back, and History names its reader`);
    await a.press('close', { win: 'history' }); await find(a, fresh.subject); await a.see(item(row), { win: 'results', ms: a.long });
    for (const k of ['results', 'search']) if ((await a.open_()).includes(k)) await a.press('close', { win: k });
    await a.press('calendar'); await until('the calendar at the front', async () => (await a.window('calendar')).active); await a.press('session'); await a.window('session');
    await a.press('close', { win: 'session' }); t.must(true, `${look}: Search finds it, Calendar brings its window to the front, and Session Status opens`);
    // a second message beside the first one
    const papers = async () => (await a.all('.window[data-win="compose"]', { every: true })).length, note = word(`From ${look} `); await a.press('compose');
    await until('a second message', async () => (await papers()) === 2); await a.type('to', b.name, { win: 'compose', add: true }); await a.key('Enter');
    await a.type('subject', note, { win: 'compose' }); await a.type('body', 'Sent in one look.', { win: 'compose' }); await a.press('send', { win: 'compose' });
    await until('its leaving', async () => (await papers()) === 1); await until('the letter for B', () => mailOf(b, note)); await a.see('', { win: 'mail', text: note });
    t.must(true, `${look}: a message is written, sent, and kept in the MailBox`); };
  /** A shape or a word tells each state, beside its colour. */
  const states = async (look) => {
    for (const [id, at, yes] of [[row, win, true], [postItem(conf, read), win, false], [`letter:${mail.id}`, 'mail', true]]) {
      const { state, label } = await a.see(item(id), { win: at }), flags = (await a.all(`${item(id)} .signal`, { win: at })).filter((x) => x.box[2] > 4).length;
      t.same([state.includes('unread'), /^unread/i.test(label), flags], [yes, yes, yes ? 1 : 0],
        `${look}: ${yes ? 'an unread row has its pennant and its word' : 'a read row has neither'}, on ${at.replace(/-.*/, '')}`); }
    const held = await a.see('[data-state~="pending"]', { win, text: waits }); t.must(/waiting for approval/i.test(held.text), `${look}: « waiting for approval » is written on the row`);
    await a.net(false); const sign = await a.see(INVENTED.offline, { ms: 2 * a.long }); t.must(/offline/i.test(sign.text), `${look}: « offline » is written on the screen`);
    await a.net(true); await a.gone(INVENTED.offline, { ms: 3 * a.long }); };

  try {
    await change('stripes'); const all = await commands('stripes'); t.must((await content()).every(Boolean) && all.length > 60, `four windows are open, and the menus hold ${all.length} commands`);
    for (const look of [...LOOKS.filter((l) => l !== 'stripes'), 'stripes']) {
      const was = await content(); await change(look); for (const k of four) await a.window(k);
      t.same(await content(), was, `${look}: the four windows have the same content`); t.same(await commands(look), all, `${look}: the menus hold the same commands, and the same ones can act`);
      await t.picture(a, look); await states(look); await act(look);
      t.same(await a.value('body', { win: 'compose' }), body, `${look}: the draft is kept`); }
    await change('early'); t.same((await kept(a, body)).body, body, 'the board holds the draft too');
    const other = await t.seat('a', 'second'); t.same((await other.me()).look, 'early', 'the choice followed A to another computer');
    t.must(await other.page.eval(() => !!document.querySelector('#stage.early')), 'and its screen has that look');
  } finally { await a.ask('PUT /api/desk/settings', {}, { look: first }); }
  return 'four windows, a draft and every command went through the three looks, and the choice followed A';
}
