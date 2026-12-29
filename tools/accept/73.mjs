// follows: proof
// 73 · A list sorted by its headings, longer than the screen, while a message arrives. In the practice place both lists are longer than a page of the board too.
// Red when: MailBox forgets the chosen letter that a new order puts on a later page (`wanted` in app/mail/list.ts),
// the board sorts the rows that the page has and not the whole list (`ORDER BY` in src/conf/posts.ts or in src/mail/box.ts goes back to the date),
// or « By thread » of the menu no longer gives the usual order back (`sort` in app/conf/acts.ts).
import { INVENTED, conference, go, item, letter, mailOf, post, rowOf, together, until, word } from './kit.mjs';
import { byMenu, openConference } from './play.mjs';
export const line = 73, place = 'both', needs = ['a', 'b'], letters = {}, makes = { b: 1 }, after = [2, 3], minutes = { live: 1.5, practice: 3 };
const NAMES = { who: /name|from|sender/i, size: /size/i, subject: /subject/i, at: /date|time/i };
const flat = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), DAY = 86_400_000;
export async function run(t) {
  const own = t.where === 'practice' ? await t.own() : null, more = own ? { place: own } : {}, a = await t.seat('a', 'computer', more), b = await t.seat('b', 'computer', more);
  // A member of more than a day sends thirty messages at once, then one each ten seconds: the clock of the practice place goes over the wait.
  if (own) await own.practice.clock.move(DAY + 1);
  const conf = await conference(b, word('Sorted ')), mark = word('s'), many = own ? 60 : 16, some = own ? 60 : 8;
  const each = async (count, act) => { for (let i = 0; i < count; i += 4) { if (own && i && i % 40 === 0) await own.practice.clock.move(400_000);
    await together(...Array.from({ length: Math.min(4, count - i) }, (_, j) => () => act(i + j))); } };
  const title = (i) => `${String.fromCharCode(97 + (i * 7) % 26)} ${mark} ${i}`, of = (i) => (i % 2 ? [a, b] : [b, a]);
  await each(many, (i) => post(of(i)[0], conf, title(i), 'x'.repeat(20 + (i * 371) % 9000))); if (own) await own.practice.clock.move(600_000);
  await each(some, (i) => letter(of(i)[0], [of(i)[1]], title(i), 'y'.repeat(20 + (i * 497) % 7000)));
  const posts = [];
  for (let before; ;) { const page = await a.ask('GET /api/conferences/:id/posts', { id: conf.id }, before ? { before } : {});
    posts.push(...page.rows.map((r) => ({ item: `post:${conf.id}:${r.n}`, who: r.from.name, size: r.size, subject: r.subject, at: r.at })));
    if (!page.rows.length || Math.min(...page.rows.map((r) => r.n)) <= 1) break; before = Math.min(...page.rows.map((r) => r.n)); }
  const mails = [];
  for (let next; ;) { const page = await a.ask('GET /api/mail', {}, { next });
    mails.push(...page.rows.map((r) => ({ item: `${r.way === 'draft' ? 'draft' : 'letter'}:${r.id}`, who: r.who, size: r.size, subject: r.subject, at: r.at }))); next = page.next;
    if (!next) break; }
  for (const [name, rows, least] of [['the conference', posts, many], ['MailBox', mails, some]])
    t.must(new Set(rows.map((r) => r.item)).size === rows.length && rows.length >= least, `${name} has ${rows.length} rows`);
  const compare = { who: (x, y) => flat(x.who).localeCompare(flat(y.who), 'en'), size: (x, y) => x.size - y.size,
    subject: (x, y) => flat(x.subject).localeCompare(flat(y.subject), 'en'), at: (x, y) => x.at - y.at };
  let slowest = 0, turned = 0;
  /** Every row that a person meets while they go down to the end of the list, and those that are shown as chosen. The list has `least` rows: its next page may take the time of a step to come. */
  const top = (win) => a.page.eval((w) => { for (const e of document.querySelectorAll(`#w-${w} :is(.content, .scroll)`)) e.scrollTop = 0; }, win);
  const whole = async (win, kind, least) => { const met = [], chosen = new Set(); await top(win);
    for (let still = 0, since = Date.now(); still < 4 || (met.length < least && Date.now() - since < a.short);) {
      const now = await a.page.eval(([w, k]) => [...document.querySelectorAll(`#w-${w} :is([data-item^="${k}:"], [data-item^="draft:"])`)].map((e) =>
        [e.dataset.item, e.classList.contains('selected') && e.getAttribute('aria-selected') === 'true']), [win, kind]), had = met.length;
      for (const [i, yes] of now) { if (!met.includes(i)) met.push(i); if (yes) chosen.add(i); }
      if (met.length === had) still += 1; else { if (had) slowest = Math.max(slowest, Date.now() - since); still = 0; since = Date.now(); }
      await a.page.eval((w) => { for (const e of [document.querySelector(`#w-${w} .content`), ...document.querySelectorAll(`#w-${w} .content *`)])
        if (e.scrollHeight > e.clientHeight + 4) e.scrollTop += e.clientHeight * 0.8; }, win);
      await new Promise((d) => { setTimeout(d, 120); }); }
    return { met, chosen: [...chosen] }; };
  const head = async (win, key) => { const found = (await a.all(INVENTED.heads, { win })).find((h) => NAMES[key].test(h.text || h.label));
    t.must(found, `« ${win.split('-')[0]} » has a heading for ${key}`); return found; };
  const order = (win) => a.page.eval((w) => [...document.querySelectorAll(`#w-${w} [aria-sort="ascending"], #w-${w} [aria-sort="descending"]`)]
    .map((e) => [e.innerText.trim(), e.getAttribute('aria-sort')]), win);
  /** Presses a heading, and gives the order that it says. */
  const sorted = async (win, key, not) => { await a.page.click((await head(win, key)).spot);
    return (await until('the order in use', async () => { const o = await order(win); return o.length === 1 && NAMES[key].test(o[0][0]) && o[0][1] !== not && o[0]; }))[1]; };
  const lists = [['mail', 'letter', mails, () => a.open('desk:mail', { win: 'desktop', shows: 'mail' }), async (subject) => { await letter(b, [a], subject);
    return `letter:${(await mailOf(a, subject)).id}`; }],
  [`conf-${conf.id}`, 'post', posts, () => openConference(a, conf), async (subject) => { await post(b, conf, subject); return `post:${conf.id}:${(await rowOf(b, conf.id, subject)).n}`; }]];
  for (const [win, kind, rows, open, arrive] of lists) {
    // The chosen row is the last one by its title: in that order it stands on the last page.
    await a.tidy(); await open(); const chosen = rows.filter((r) => r.subject.includes(mark)).sort(compare.subject).at(-1).item,
      usual = (await whole(win, kind, rows.length)).met;
    await a.page.eval((one) => document.querySelector(`[data-item="${one}"]`).scrollIntoView({ block: 'center' }), chosen); await a.pick(chosen, { win });
    for (const key of Object.keys(NAMES)) {
      let way;
      for (const press of [1, 2]) {
        way = await sorted(win, key, way);
        // The heading turns at the press, and the rows follow with the answer of the board. The list is read again until they did, and the longest time is said.
        const byId = new Map(rows.map((r) => [r.item, r])), sign = way === 'ascending' ? 1 : -1, from = Date.now(); let list, got, wrong, at;
        do { at = Date.now() - from; list = await whole(win, kind, rows.length); got = list.met.map((i) => byId.get(i)).filter(Boolean);
          wrong = got.findIndex((r, i) => i > 0 && compare[key](got[i - 1], r) * sign > 0); } while (wrong > 0 && at < a.short);
        t.same(got.length, rows.length, `${kind} by ${key}: the whole list is there`); turned = Math.max(turned, at);
        t.must(wrong < 0, `${kind} by ${key}, ${way}: the whole list is in order, beyond the rows on the screen${wrong < 0 ? '' : `, and row ${wrong + 1} is not: ${got[wrong].item}`}`);
        t.same(list.chosen, [chosen], `${kind} by ${key}, ${way}: the chosen row stays chosen, and no other`); if (press === 2) await t.picture(a, `${kind}-${key}`);
      }
    }
    if (kind === 'post') {
      await byMenu(a, 'sort'); await a.click(go('thread'), { win: 'question' }); await until('the usual order', async () => !(await order(win)).length);
      t.same((await whole(win, kind, rows.length)).met, usual, 'post: « Sort » of the menu, then « By thread », gives back the order that the conference opened with');
    }
    // A new message takes its place in the order that is in use.
    if (await sorted(win, 'subject') !== 'ascending') await sorted(win, 'subject', 'descending');
    // The heading turns at the press and the rows follow with the board's answer: a row that is pressed before would be another one.
    const first = flat(rows.toSorted(compare.subject)[0].subject);
    await until('the rows follow the heading', async () => { await top(win); const one = await a.page.eval(([w, k]) => document.querySelector(`#w-${w} :is([data-item^="${k}:"], [data-item^="draft:"])`)?.dataset.item, [win, kind]);
      return flat(rows.find((r) => r.item === one)?.subject ?? '-') === first; });
    // The row that has the focus is the one just after its place, and moves down by one.
    const subject = `aa ${mark} new`, next = rows.toSorted(compare.subject).find((r) => compare.subject(r, { subject }) > 0).item;
    await top(win); await a.pick(next, { win });
    // Beside its preview, a message that shows is read: the count follows before it is noted.
    await until('the chosen row is read', async () => kind !== 'post' || !/unread/.test(await a.page.eval((one) => document.querySelector(`[data-item="${one}"]`)?.dataset.state ?? '', next)) || !(await a.page.eval(() => !!document.querySelector('.window.active .reading:not([hidden])'))));
    const focus = async () => { const { win: at, item: row } = await a.focus(); return [at, row]; }, held = await focus(),
      unread = async () => Number(/(\d+)\s*unread/i.exec(await a.text(win))?.[1] ?? 0), was = await unread();
    t.same(held[1], next, `${kind}: a row has the focus`); const came = await arrive(subject); await a.see(item(came), { win }); rows.push({ item: came, subject });
    const { met, chosen: still } = await whole(win, kind, rows.length), names = met.map((i) => rows.find((r) => r.item === i)).filter(Boolean);
    t.must(met.includes(came) && names.every((r, i) => !i || compare.subject(names[i - 1], r) <= 0), `${kind}: the new message takes its place in the order`);
    t.same([await focus(), still], [held, [next]], `${kind}: without moving the focus or the choice`); await until(`${was + 1} unread in the window`, async () => (await unread()) === was + 1);
    t.must(true, `${kind}: the unread count of the window follows`); await t.picture(a, `${kind}-arrived`);
  }
  return `${posts.length} posts and ${mails.length} letters sorted four ways, both ways, and one more that found its place in each list. `
    + `The next rows of a list came in ${slowest} ms at most, and a new order stood there ${turned} ms after its heading turned, at the latest`;
}
