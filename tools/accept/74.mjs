// follows: proof
// 74 · Names picked in the Directory for a draft.
// Red when: the Directory shows the same rows whatever A types (`q` in app/people/directory.ts), or the names enter another field than the one that A came from.
import { INVENTED, conference, item, until, word } from './kit.mjs';
import { copies, compose, seek } from './play.mjs';
export const line = 74, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { b: 2 }, after = [1, 2, 3], minutes = 0.7;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), conf = await conference(b, word('Wickham ')), body = word('My text '),
    people = [[`person:${(await b.me()).id}`, b.name], [`person:${(await c.me()).id}`, c.name], [`conf:${conf.id}`, conf.name]], subject = word('Three ');
  await conference(b, word('Willow ')); // « wi » finds it and « wick » does not, so the list grows shorter whoever else is on the board
  const rows = async () => (await a.all('[data-item^="person:"], [data-item^="conf:"]', { win: 'directory' })).map((h) => h.item),
    off = () =>
      a.page.eval((g) => { const e = document.querySelector(`#w-directory [data-go="${g}"]`); return !!e && (e.disabled || e.getAttribute('aria-disabled') === 'true'); },
        INVENTED.select);
  const pickAll = async () => {
    for (const [id, name] of people) { if (id.startsWith('person:')) await seek(a, name); else await a.type('q', name, { win: 'directory' });
      await a.see(item(id), { win: 'directory' }); await a.pick(id, { win: 'directory' }); }
    await a.press(INVENTED.select, { win: 'directory' }); };
  const entered = async () =>
    until('the three names',
      async () => {
        const seen = await a.page.eval(() =>
          [...document.querySelectorAll('[data-win="compose"] .names .name')].map((e) =>
            ({ field: e.closest('.names').querySelector('input')?.name, text: e.innerText.trim() })));
        return people.every(([, n]) => seen.some((s) => s.text.includes(n))) && seen; });
  await compose(a, { subject, body }); await copies(a); await a.click('[name="cc"]', { win: 'compose' }); await a.press('directory', { win: 'compose' });
  await a.window('directory');
  const sizes = [];
  for (const part of ['w', 'wi', 'wick']) { await a.type('q', part, { win: 'directory' });
    await until('the list',
      async () => { const list = await rows();
        return list.length > 0 &&
          (await a.all('[data-item]', { win: 'directory' })).every((h) => h.text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(part)); });
    sizes.push((await rows()).length); }
  t.must(sizes[0] >= sizes[1] && sizes[1] >= sizes[2] && sizes[0] > sizes[2] && sizes[2] >= 2, `the list grows shorter as A types: ${sizes.join(', ')}`);
  await a.type('q', 'zzqqzz', { win: 'directory' }); await until('nobody', async () => !(await rows()).length);
  t.must(/no |nobody|none|nothing/i.test(await a.text('directory')), 'when nobody matches, the window says so'); t.must(await off(), 'and Select is unavailable');
  await t.picture(a, 'nobody');
  await pickAll(); const seen = await entered(); t.same([...new Set(seen.map((s) => s.field))], ['cc'], 'two people and a conference enter the field that A came from');
  t.same([await a.value('body', { win: 'compose' }), await a.value('subject', { win: 'compose' })], [body, subject], 'the text of the draft did not change');
  await t.picture(a, 'draft');
  await a.tidy(); await a.open('desk:directory', { win: 'desktop', shows: 'directory' }); await pickAll(); await a.window('compose'); const fresh = await entered();
  t.same([...new Set(fresh.map((s) => s.field))], ['to'], 'from the Desktop, the same act starts a new message to them');
  t.same(await a.value('body', { win: 'compose' }), '', 'and that message is empty');
  await a.press('close', { win: 'compose' }); await a.press('discard').catch(() => {}); return `three names picked twice, and a list of ${sizes.join(', ')} lines as A typed`;
}
