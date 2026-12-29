// follows: proof
// 69 · Rolled up, minimized, zoomed, then whole again.
// Red when: a window that comes back from `shaded` or from `small` is drawn again, and loses what was typed in it (`comeBack` in app/shell/windows.ts).
import { LOOKS, letter, mailOf, until, word } from './kit.mjs';
import { lending, near, wear } from './look.mjs';
import { boxOf, compose, kept, openMail } from './play.mjs';
export const line = 69, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 6;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), body = word('Still here '), title = () => a.see('.title', { win: 'mail' }), tiny = async (win) => (await boxOf(a, win))[3] <= 32,
    small = () => tiny('mail'), subject = word('Rolled up '), text = `The words of a letter. ${word('text ')}`;
  await letter(b, [a], subject, text); const mail = await mailOf(a, subject);
  await lending(a, async () => {
    await a.ask('PUT /api/desk/settings', {}, { remember: true });
    for (const look of LOOKS) {
      await wear(a, look); await a.tidy(); await compose(a, { subject: word('Draft '), body }); const { id } = await kept(a, body);
      await a.open('desk:mail', { win: 'desktop', shows: 'mail' }); const first = await boxOf(a, 'mail');
      const down = look === 'stripes' ? 'shade' : 'min', ways = [() => a.press(down, { win: 'mail' })];
      if (look === 'stripes') ways.push(async () => { const { spot } = await title(); await a.page.click(spot, { double: true }); });
      for (const [i, way] of ways.entries()) {
        await way(); await until('the small window', small); const { text } = await title();
        t.must(/mail/i.test(text), `${look}: its title stays on the screen (${i ? 'double-click on the title' : `« ${down} »`})`);
        if (!i) await t.picture(a, `${look}-small`);
        if (look === 'stripes') { await way(); await until('the whole window', async () => !(await small())); } else await a.open('desk:mail', { win: 'desktop' });
        t.must(near(await until('the first place', async () => { const b = await boxOf(a, 'mail'); return near(b, first) && b; }), first),
          `${look}: the same place and size come back`);
      }
      await a.press(down, { win: 'mail' }); await until('the small window', small); await a.open('desk:mail', { win: 'desktop', shows: 'mail' });
      await until('the whole window', async () => near(await boxOf(a, 'mail'), first)); t.must(true, `${look}: opening the item again shows the same window whole`);
      // The window of a letter and the window of a draft, each opened again by its row in MailBox.
      await openMail(a, mail, text);
      for (const [win, row, holds] of [['read', `letter:${mail.id}`, async () => (await a.text('read')).includes(text)],
        ['compose', `draft:${id}`, async () => (await a.value('body', { win: 'compose' })) === body]]) {
        const was = await boxOf(a, win); await a.press(down, { win }); await until(`the small window « ${win} »`, () => tiny(win));
        if (win === 'compose') await t.picture(a, `${look}-draft-small`);
        await a.open(row, { win: 'mail' }); await until(`the whole window « ${win} »`, async () => near(await boxOf(a, win), was));
        t.must((await a.open_()).filter((w) => w === win).length === 1 && await holds(), `${look}: its row opens the same window « ${win} », whole, with its text`);
      }
      await a.press('zoom', { win: 'mail' });
      const board = await a.page.eval(() => { const r = (document.querySelector('#windows') ?? document.querySelector('#stage')).getBoundingClientRect();
        return [r.width, r.height]; });
      const big = await until('the zoom', async () => { const b = await boxOf(a, 'mail'); return b[2] > first[2] && b[3] > first[3] && b; });
      t.must(big[2] >= board[0] - 4 && big[3] >= board[1] * 0.85, `${look}: a zoomed window fills the board: ${big[2]} × ${big[3]}`);
      await t.picture(a, `${look}-zoomed`);
      await until('the layout that is kept', async () => Object.entries((await a.ask('GET /api/desk')).layouts).some(([key, all]) => key.startsWith(look) && all.mail?.zoomed));
      await a.reload(); await a.window('mail'); t.must(near(await boxOf(a, 'mail'), big, 2), `${look}: a window left zoomed is zoomed after a reload`);
      t.same(await a.value('body', { win: 'compose' }), body, `${look}: and the draft is there`);
      await a.press('zoom', { win: 'mail' }); await until('the way back', async () => near(await boxOf(a, 'mail'), first));
      t.must(true, `${look}: the second press gives back the exact place and size`);
      // the keyboard alone, by the menus
      for (const name of [down, down === 'min' ? null : down, 'zoom', 'zoom'].filter(Boolean)) { const was = JSON.stringify(await boxOf(a, 'mail')); await byKeys(t, a, name);
        await until(`« ${name} » with the keyboard`, async () => JSON.stringify(await boxOf(a, 'mail')) !== was);
        if (name === 'min') { await a.page.eval(() => document.querySelector('#w-desktop [data-item="desk:mail"]').focus()); await a.key('Enter');
          await until('the whole window', async () => near(await boxOf(a, 'mail'), first)); } }
      t.must(near(await boxOf(a, 'mail'), first), `${look}: the keyboard does all of it`); await a.tidy(); await a.ask('DELETE /api/drafts/:id', { id }, {});
    }
  });
  return 'one window rolled up, minimized, zoomed and whole again, in three looks, with the mouse and with the keyboard';
}
/** A command of the menus, with the keyboard alone: a heading has the focus, then the arrows. */
export async function byKeys(t, seat, name) {
  await seat.page.eval(() => document.querySelector('[data-menu]').focus()); await seat.key('Enter');
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < 40; k++) { if (await seat.page.eval((n) => document.activeElement?.matches(`#menu [data-go="${n}"]`), name)) { await seat.key('Enter'); return; }
      await seat.key('ArrowDown'); }
    await seat.key('ArrowRight'); // in an open menu, this arrow opens the next one
  }
  t.must(false, `the keyboard finds « ${name} » in the menus`);
}
