// follows: proof
// 33 · An event between two time zones, accepted once and refused once, and an event made from an empty hour of the calendar.
// Red when: an event is drawn on the clock of its author (`zoneHere` in workers/bbs/app/dates/show.ts), or stays after a « no » (`answer = 'yes'` in workers/bbs/src/dates/person.ts).
import { INVENTED, item, until, word } from './kit.mjs';
import { openMail } from './play.mjs';
export const line = 33, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 1.4;
const ZONES = { a: 'America/Toronto', b: 'Asia/Tokyo' };
const show = (at, zone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', day: 'numeric' }).formatToParts(at).reduce((o, p) =>
    ({ ...o, [p.type]: p.value }),
    {});
/** The hour as a clock of 24 hours writes it, or as one of 12 hours does with its half of the day. « 6:30 » alone could be the morning. */
const clock = ({ hour, minute }) => new RegExp(`\\b${hour}:${minute}\\b(?! ?[ap]\\.?m)|\\b${Number(hour) % 12 || 12}:${minute} ?${Number(hour) < 12 ? 'a' : 'p'}\\.?m\\b`, 'i');
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), old = {};
  for (const s of [a, b]) { old[s.who] = (await s.ask('GET /api/desk')).settings.zone; await s.ask('PUT /api/desk/settings', {}, { zone: ZONES[s.who] }); await s.reload();
    await s.tidy(); }
  try {
    const day = new Date(Date.now() + 36 * 3600_000); day.setUTCHours(23, 30, 0, 0);
    const local = show(day, ZONES.a), date = new Intl.DateTimeFormat('en-CA', { timeZone: ZONES.a }).format(day);
    const make = async (title) => {
      await a.tidy(); await a.open('desk:calendar', { shows: 'calendar' }); await a.press(INVENTED.addDate); await a.window('date');
      await a.type('title', title, { win: 'date' }); await a.type('place', 'The pier', { win: 'date' });
      await a.choose('day', date, { win: 'date' }); await a.choose('starts', `${local.hour}:${local.minute}`, { win: 'date' }); await a.type('invite', b.name, { win: 'date' });
      await a.key('Enter'); await a.ok('date'); await a.shut('date');
      const made = await until('the event',
        async () => (await a.ask('GET /api/dates', {}, { from: +day - 3 * 86_400_000, to: +day + 3 * 86_400_000 })).rows.find((r) => r.title === title));
      a.place.made.dates.push(made.id); return made;
    };
    const title = word('Concert '), made = await make(title); t.same(made.starts, +day, 'the event starts at the moment that A chose');
    const mail = await until('the letter', async () => (await b.ask('GET /api/mail')).rows.find((r) => r.subject.includes(title)));
    await openMail(b, mail, title); await b.press('accept', { win: 'read' });
    await until('the yes', async () => (await a.ask('GET /api/dates/:id', { id: made.id })).guests.some((g) => g.answer === 'yes'));
    t.must(true, 'B received it in MailBox and accepted');
    // a guest has the event under another id, that begins with the one of its author
    const near = { from: +day - 3 * 86_400_000, to: +day + 3 * 86_400_000 },
      rowsOf = async (s, name) => (await s.ask('GET /api/dates', {}, near)).rows.filter((r) => r.title === name);
    const theirs = (await until('the event in the calendar of B', async () => (await rowsOf(b, title))[0])).id, idOf = { a: made.id, b: theirs };
    t.must(theirs.startsWith(made.id), 'B has the same event');
    for (const s of [a, b]) for (const scale of [INVENTED.day, INVENTED.week, INVENTED.month]) {
      await s.tidy(); await s.open('desk:calendar', { shows: 'calendar' }); await s.press(scale, { win: 'calendar' }); const at = show(day, ZONES[s.who]);
      const mine = `date:${idOf[s.who]}`; await turnTo(t, s, mine);
      const cell = await s.see(item(mine), { win: 'calendar' }), words = `${cell.text} ${cell.label}`;
      t.must(words.includes(title) && clock(at).test(words), `${s.called} sees it at ${at.hour}:${at.minute} in the ${scale}: ${words.replace(title, '…').slice(0, 90)}`);
      const on = await s.page.eval((id) => document.querySelector(`#w-calendar [data-item="${id}"]`)?.closest('[data-day]')?.dataset.day, mine);
      t.same(on, new Intl.DateTimeFormat('en-CA', { timeZone: ZONES[s.who] }).format(day), `on the right day of the ${scale}`); await t.picture(s, `${scale}-${s.who}`);
    }
    await fromEmptyHour(t, a);
    const second = word('Meeting '), other = await make(second);
    await openMail(b, await until('the second letter', async () => (await b.ask('GET /api/mail')).rows.find((r) => r.subject.includes(second))), second);
    await b.press('decline', { win: 'read' });
    await until('the no', async () => (await a.ask('GET /api/dates/:id', { id: other.id })).guests.some((g) => g.answer === 'no')); await a.tidy();
    await a.open('desk:calendar', { shows: 'calendar' }); await turnTo(t, a, `date:${other.id}`); await a.open(`date:${other.id}`, { win: 'calendar' }); await a.see('', { text: 'declined' });
    t.must(true, 'A sees that B declined'); await t.picture(a, 'declined');
    t.same(await rowsOf(b, second), [],
      'the calendar of B stays empty of it');
    return `« ${title} » shows at ${show(day, ZONES.a).hour}:30 for A and at ${show(day, ZONES.b).hour}:30 for B, in day, week and month`;
  } finally { for (const s of [a, b]) await s.ask('PUT /api/desk/settings', {}, { zone: old[s.who] }).catch(() => {}); }
}
/** The event is two days away at most. At the end of a week or of a month it stands on the next page. */
async function turnTo(t, s, date) {
  const here = async () => (await s.all(item(date), { win: 'calendar' })).length > 0;
  for (let i = 0; i < 3 && !(await until('the event', here, 3000 * t.place.pace).catch(() => false)); i++) await s.press('next', { win: 'calendar' });
}
/** Two presses on an empty hour of the week open a new event at that hour, and the event stands there once it is saved. */
async function fromEmptyHour(t, a) {
  await a.tidy(); await a.open('desk:calendar', { shows: 'calendar' }); await a.press(INVENTED.week, { win: 'calendar' }); await a.see('td[data-hour]', { win: 'calendar' });
  // Nine is what a new event proposes by itself on another day, so the hour that is pressed is another one.
  const empty = (await a.all('td[data-hour]:empty:not([data-hour="9"])', { win: 'calendar' })).filter((c) => c.spot).at(-1); t.must(empty, 'the week has an empty hour');
  const { day, hour } = await a.page.eval((at) => ({ ...document.elementFromPoint(...at).closest('td').dataset }), empty.spot), title = word('Rowing ');
  await a.page.click(empty.spot, { double: true }); await a.window('date');
  t.same([await a.value('day', { win: 'date' }), await a.value('starts', { win: 'date' })], [day, `${hour.padStart(2, '0')}:00`], `two presses on ${day} at ${hour} h open a new event at that hour`);
  await a.type('title', title, { win: 'date' }); await a.ok('date'); await a.shut('date'); const noon = Date.parse(`${day}T12:00:00Z`), { made } = a.place;
  const { id } = await until('the event of the empty hour', async () => (await a.ask('GET /api/dates', {}, { from: noon - 86_400_000, to: noon + 86_400_000 })).rows.find((r) => r.title === title));
  made.dates.push(id); made.of[id] = a.who; await a.see(item(`date:${id}`), { win: 'calendar' });
  const cell = await a.page.eval((one) => ({ ...document.querySelector(`#w-calendar [data-item="${one}"]`).closest('td').dataset }), `date:${id}`);
  t.same([cell.day, cell.hour], [day, hour], 'the event stands at that hour of the calendar');
}
