// follows: proof, door
// 48 · Code written by a person is text, and the policy of the page would stop it anyway.
// Red when: LETTERS of src/people/names.ts takes « < » in the name of a member, a window draws the name of a room as markup, src/policy.ts allows 'unsafe-inline',
// or `wrote` of src/public/html.ts gives the text of a post without passing by `words`.
import { INVENTED, conference, go, id, item, letter, mailOf, post, room, until, upload, word } from './kit.mjs';
import { openConference, openMail, openPost, openRoom, postItem, seek } from './play.mjs';
export const line = 48, place = 'live', needs = ['a', 'b'], letters = {}, makes = { a: 1 }, after = [2, 3], minutes = 1.5;
/** The code that stands in a page itself: scripts and styles without an address, and the attributes that hold code. A browser reads the page, so a text that shows code counts for nothing. */
const inline = (page, html) => page.evaluate((text) => { const d = new DOMParser().parseFromString(text, 'text/html');
  return [...d.querySelectorAll('script:not([src]), style')].map((e) => e.outerHTML.slice(0, 80))
    .concat([...d.querySelectorAll('*')].flatMap((e) => [...e.attributes].filter((x) => /^on|^style$/i.test(x.name)).map((x) => `${e.tagName} ${x.name}`))); }, html);
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), mark = word('x'), code = `<img src=x onerror="window.${mark}=1"><script>window.${mark}=1</script>`, me = await a.me(),
    conf = await conference(a, `${code.slice(0, 24)} ${mark}`, { about: code, visitors: 'reader' }), said = [];
  b.page.raw.on('dialog', (d) => { said.push(d.message()); d.dismiss().catch(() => {}); });
  // A file whose first words are code is refused as a page (line 49), so its name alone holds some here.
  const file = await upload(a, `<b onclick=x>${mark}.txt`, Buffer.from(`Plain words. ${code}`)), row = await post(a, conf, `<i>${mark}</i> ${code}`.slice(0, 80), code, { files: [file.id] }),
    subject = `<svg onload=x> ${mark}`;
  await letter(a, [b], subject, `${code} javascript:alert(1) https://example.com/${mark}`);
  await a.ask('PUT /api/people/me', {}, { name: me.name, location: code.slice(0, 50), about: code });
  const date = id(), day = Date.now() + 60_000; a.place.made.dates.push(date);
  await a.ask('PUT /api/dates/:id', { id: date },
    { id: date, title: `<u>${mark}</u>`, place: code.slice(0, 50), note: code, starts: day, ends: day + 1800_000, day: null, zone: 'America/Toronto', colour: 1,
      invite: [(await b.me()).id] });
  await openConference(b, conf); await b.see('.title', { win: `conf-${conf.id}`, text: conf.name }); await openPost(b, conf, row, code);
  await b.see('', { win: 'post', text: `<b onclick=x>${mark}.txt` });
  t.must(true, 'a post, its title and its file name show as they were typed'); await b.see(item(postItem(conf, row)), { win: `conf-${conf.id}`, text: `<i>${mark}</i>` });
  await b.tidy(); await openMail(b, await mailOf(b, subject), code);
  const links = await b.page.eval(() => [...document.querySelectorAll('#w-read .text a')].map((l) => [l.protocol, l.rel]));
  t.must(links.length > 0 && links.every(([p, rel]) => /^https?:$/.test(p) && /noopener/.test(rel) && /ugc/.test(rel)),
    'a link of a letter is a web address, with the marks of a link from outside');
  await b.tidy(); await b.open('desk:directory', { shows: 'directory' }); await seek(b, a.name);
  await b.open(`person:${me.id}`, { win: 'directory', shows: 'person' }); await b.see('', { win: 'person', text: code }); await b.tidy();
  t.must(true, 'a profile too, with its place and its text');

  // The names. A thing has the name that somebody gives it, and it shows as it was typed. The name of a person has letters alone, so one with code is refused, and it stays in its field as text.
  const tag = `<b onclick=x>${mark}</b>`, hall = await room(a, tag), { id: folder } = await b.ask('POST /api/mail/folders', {}, { name: tag, parent: null });
  await openRoom(b, hall); await b.see('.title', { win: `room-${hall.id}`, text: tag }); await b.tidy();
  await b.open('desk:mail', { shows: 'mail' }); await b.see(item(`folder:${folder}`), { win: 'mail', text: tag }); await b.tidy();
  await b.ask('DELETE /api/mail/folders/:id', { id: folder }, { sure: true });
  t.must(true, 'the names of a conference, a room and a folder show as they were typed');
  await a.press('profile'); await a.type('name', tag, { win: 'profile' }); await a.press(INVENTED.saveProfile, { win: 'profile' }); await a.see('[aria-invalid="true"]', { win: 'profile' });
  t.same([await a.value('name', { win: 'profile' }), (await a.me()).name], [tag, me.name], 'the name of a member takes no code: the window says so, and the member keeps the name that they had');
  await t.picture(a, 'name'); await a.click(`.bar ${go(INVENTED.dismiss)}`, { win: 'profile' }); await a.shut('profile'); // Cancel
  const named = await a.door('PUT /api/people/me', {}, { name: tag, location: '', about: code });
  t.same([named.status, named.json?.why], [400, 'letters'], 'and the board refuses it by itself, without the page');
  // a guest has the date in the calendar once they accept: its letter comes first
  const asked = await until('the invitation', async () => (await b.ask('GET /api/mail')).rows.find((r) => r.subject.includes(`<u>${mark}</u>`)));
  await openMail(b, asked, `<u>${mark}</u>`); await b.press('accept', { win: 'read' });
  const { id: theirs } = await until('the date of B', async () => (await b.ask('GET /api/dates', {}, { from: day - 86_400_000, to: day + 86_400_000 })).rows.find((r) => r.id.startsWith(date)));
  await b.tidy(); await b.open('desk:calendar', { shows: 'calendar' }); await b.press('week', { win: 'calendar' });
  await b.see('', { win: 'calendar', text: `<u>${mark}</u>` }); await b.pick(`date:${theirs}`, { win: 'calendar' }); await b.see('', { win: 'calendar', text: code });
  t.must(true, 'a date shows its title, its place and its note as they were typed, in its letter and in the calendar'); await t.picture(b, 'calendar');
  t.same([await b.page.eval((m) => window[m] ?? null, mark), said], [null, []], 'nothing of it ran');
  const empty = await b.browser.context.newPage(); await empty.goto('about:blank');
  const pages = ['/', '/sign-in', `/c/${conf.id}`, `/c/${conf.id}/${row.n}`, '/about', '/terms', '/privacy', '/conferences', '/help'], member = { cookie: await b.cookie() };
  for (const [path, headers] of [...pages.map((path) => [path, {}]), ['/', member], [`/c/${conf.id}`, member]]) {
    const page = await t.place.call(path, { headers }), policy = page.headers['content-security-policy'] ?? '',
      rules = Object.fromEntries(policy.split(';').map((r) => r.trim().split(/\s+/)).map(([k, ...v]) => [k, v.join(' ')]));
    t.same(page.status, 200, `${path} answers`);
    t.must(rules['default-src'] && !/unsafe-inline|unsafe-eval|\*|data:/.test(`${rules['script-src'] ?? rules['default-src']} ${rules['style-src'] ?? rules['default-src']}`) &&
      'require-trusted-types-for' in rules,
      `${path}: the policy allows no inline script and no inline style`);
    t.same(await inline(empty, page.text), [], `${path}: and the page holds none`);
    t.must(!page.text.includes(code), `${path}: no code of a member as code`);
    t.must(/no-transform/.test(page.headers['cache-control'] ?? ''), `${path}: the zone adds nothing to it`);
  }
  t.must((await inline(empty, `<p style="x" onclick="y"></p><script>1</script>`)).length === 3, 'and this reading sees such code where there is some'); await empty.close();
  await a.ask('PUT /api/people/me', {}, { name: me.name, location: '', about: '' });
  return `a post, a letter, a profile, a date and the names of four things show their code as text, and ${pages.length} pages allow no inline code`;
}
