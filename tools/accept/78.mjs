// follows: proof
// 78 · The details of an event under the week.
// Red when: a third press on an event leaves its details (`choose` in app/dates/calendar.ts), or the node of the details loses `aria-live`.
import { INVENTED, id, item, until, wait, word } from './kit.mjs';
export const line = 78, place = 'live', needs = ['a'], letters = {}, after = [2], minutes = 0.5;
export async function run(t) {
  const [a] = await t.people('a'), day = new Date(); day.setUTCHours(18, 0, 0, 0);
  if ([5, 6, 0].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate() + ((3 - day.getUTCDay() + 7) % 7));
  const events = [0, 1].map((i) =>
    ({ id: id(), title: word('Event '), place: word('Hall '), note: word('Bring a map '), starts: +day + i * 7200_000, ends: +day + i * 7200_000 + 3600_000, day: null,
      zone: 'America/Toronto', colour: 1, invite: [] }));
  for (const e of events) { a.place.made.dates.push(e.id); await a.ask('PUT /api/dates/:id', { id: e.id }, e); }
  await a.open('desk:calendar', { win: 'desktop', shows: 'calendar' }); await a.press(INVENTED.week, { win: 'calendar' });
  if (!(await a.all(item(`date:${events[0].id}`), { win: 'calendar' })).length) await a.press('next', { win: 'calendar' });
  const zone = (await a.ask('GET /api/desk')).settings.zone,
    clock = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }).format(at).match(/\d+:\d\d/)[0],
    details = () => a.all(INVENTED.details, { win: 'calendar', every: true }).then((l) => l.find((d) => d.text) ?? null), windows = (await a.open_()).sort();
  const places = () => a.page.eval((css) => {
    const [week, words, room] = ['.week', css, '.content'].map((one) => document.querySelector(`#w-calendar ${one}`).getBoundingClientRect());
    return { week: Math.round(week.bottom), words: [words.top, words.bottom].map(Math.round), room: Math.round(room.bottom) }; }, INVENTED.details);
  /** The week makes room for the details half a second after the press, so that nothing moves between the two presses of a double click. */
  const rest = async () => { let was; return until('a week that stands still',
    async () => { const now = await places(), same = JSON.stringify(now) === was; was = JSON.stringify(now); return same && now; }, 3000 * t.place.pace, 600); };
  const shows = async (e, no) => { const d = await until('the details', async () => { const now = await details(); return now?.text.includes(e.title) && now; });
    t.must([clock(e.starts), e.place, a.name, e.note].every((w) => d.text.includes(w)), `« ${e.title} »: its time, its place, its author and its note show`);
    t.must(!no || !d.text.includes(no.title), 'and the other event is gone'); t.same((await a.open_()).sort(), windows, 'in the same window');
    const at = await rest(); t.must(at.words[0] >= at.week - 1 && at.words[1] <= at.room + 1, `under the week, and whole: ${JSON.stringify(at)}`); await t.picture(a, no ? 'second' : 'first'); };
  const mouse = (e) => a.pick(`date:${e.id}`, { win: 'calendar' }); await mouse(events[0]); await shows(events[0]); await mouse(events[1]); await shows(events[1], events[0]);
  await mouse(events[1]); await until('the end of the details', async () => !(await details())); t.must(true, 'pressed again, the same event closes them');
  const reach = async (e) => { for (let i = 0; i < 120; i++) { if ((await a.focus()).item === `date:${e.id}`) return; await a.key(i < 80 ? 'Tab' : 'ArrowDown'); }
    t.must(false, 'the keyboard reaches the event'); };
  await a.page.eval(() => document.querySelector('#w-calendar').focus());
  for (const [i, e] of events.entries()) { await reach(e); await a.key('Enter'); await shows(e, i ? events[0] : null);
    t.same((await a.focus()).item, `date:${e.id}`, 'the focus stays on the event');
    const read = await a.page.eval((css) => { const d = document.querySelector(`#w-calendar ${css}`), live = d?.closest('[aria-live]') ?? d?.querySelector('[aria-live]');
      return `${live ? live.innerText : ''} ${document.querySelector('#say')?.textContent ?? ''}`; },
      INVENTED.details);
    t.must(read.includes(e.title), 'and the details are read aloud'); }
  await a.key('Enter'); await until('the end of the details', async () => !(await details())); await wait(200); t.must(true, 'the keyboard closes them too');
  return 'two events, one after the other, then none, with the mouse and with the keyboard';
}
