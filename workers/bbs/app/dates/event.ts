// follows: simple, edge
// One event: its form for the person who may change it, and its facts with the three answers for a guest.
import type { DateRow, NewDate } from '../../src/shapes/dates';
import { call, newId, reachable, troubleOf, whyOf } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { area, bar, button, check, choice, field, form, note, panelhead, values, wrong } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { conferences, me, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { labelled, nameOf } from '../kit/words';
import { namesField } from '../mail/names';
import { noAnswer } from '../people/again';
import { opening } from '../people/opening';
import { cancelDate } from './calendar';
import { answersIn, guestsOf } from './guests';
import { answers, facts } from './invitation';
import { clockOf, dayAt, dayPlus, firstDay, firstHour, follows, isDay, lastDay, minutesAt, minutesOf, whenOf, type Typed } from './plan';
import { placeOf, zoneHere } from './show';
import { REFUSED, W } from './words';

const LONGEST = { title: 120, place: 120, note: 4_000 } as const, AT_ONCE = 4;
/** What this person may do in the calendar of each conference, asked once for each load of the page. */
const rights = new Map<string, Promise<{ readonly approve: boolean; readonly remove: boolean }>>();
const rightsIn = (id: string): Promise<{ readonly approve: boolean; readonly remove: boolean }> => {
  let known = rights.get(id);
  if (!known) rights.set(id, known = call('GET /api/conferences/:id', { id }).then(({ can }) => can, () => { rights.delete(id); return { approve: false, remove: false }; }));
  return known;
};

const startOf = (win: Win, zone: string): Typed => {
  const now = Date.now(), today = dayAt(now, zone), day = isDay(win.given['day']) ? win.given['day'] : today, hour = win.given['hour'],
    starts = hour && minutesOf(hour) !== null ? hour : firstHour(day, today, minutesAt(now, zone));
  return follows({ whole: false, day, starts: '00:00', lastday: day, ends: '01:00' }, { whole: false, day, starts, lastday: day, ends: '01:00' });
};
const typedOf = (row: DateRow, zone: string): Typed => ({
  whole: row.day !== null, day: firstDay(row, zone), starts: row.day ? '09:00' : clockOf(row.starts, zone), lastday: row.day ? lastDay(row, zone) : dayAt(row.ends, zone),
    ends: row.day ? '10:00' : clockOf(row.ends, zone),
});

function drawForm(win: Win, row: DateRow | null, zone: string): Drawn {
  const first = row ? typedOf(row, zone) : startOf(win, zone), id = row?.id ?? newId();
  let was = first, saved = false, busy = false, once = newId(), sent = '';
  const hours = { starts: field('starts', W.starts, first.starts, { type: 'time' }), ends: field('ends', W.ends, first.ends, { type: 'time' }) },
    days = { day: field('day', W.on, first.day, { type: 'date' }), lastday: field('lastday', W.until, first.lastday, { type: 'date' }) };
  // A form that comes from the calendar of one place starts there: nobody quick saves in their own calendar by mistake.
  const from = row ? undefined : conferences().find((c) => c.id === win.given['conference']);
  const place = choice('conference', W.calendarOf, [['', W.mine], ...(from ? [[from.id, from.name] as const] : [])], from?.id ?? ''), list = place.querySelector('select')!, shared = h('small', {}, W.sharedHint);
  // What the board said of the guests is about the names that stood there.
  const guests = namesField(win, 'invite', W.guests, () => { guests.wrong(''); }, guestsOf(row?.by ?? me() ?? { id: null, name: '' }));
  guests.set((row?.guests ?? []).flatMap(({ who }) => (who.id ? [{ kind: 'person' as const, id: who.id, name: nameOf(who) }] : [])), '');
  const save = button('save-date', W.save, { main: true, press: () => void keep() });
  const box = form(
    panelhead('event', row ? row.title : W.fresh, [W.zoneNote(placeOf(zone)), row?.guests.length ? [h('br'), h('span', { data: { answers: row.id } }, answersIn(row.guests, nameOf, labelled))] : null]),
    field('title', W.title, row?.title ?? '', { max: LONGEST.title, required: true }), field('place', W.place, row?.place ?? '', { max: LONGEST.place }),
    days.day, hours.starts, days.lastday, hours.ends, check('whole', W.whole, first.whole),
    choice('colour', W.colour, W.colours.map((name, i) => [String(i), name] as const), String((row?.colour ?? 0) % W.colours.length)),
    row ? null : place, guests.node, area('note', W.note, row?.note ?? '', { max: LONGEST.note }),
    bar(row ? button('delete', W.cancel, { press: () => void drop() }) : null, button('close', W.close), save));
  win.body.append(box);

  const typed = (): Typed => { const v = values(box); return { whole: v['whole'] === true, day: String(v['day']), starts: String(v['starts']), lastday: String(v['lastday']),
    ends: String(v['ends']) }; };
  const put = (name: string, value: string): void => { const node = box.querySelector<HTMLInputElement>(`input[name="${name}"]`); if (node && node.value !== value) node.value = value; };
  const state = (): string => { const { names, typed: letters } = guests.get(); return JSON.stringify([values(box), names.map((a) => a.id), letters]); };
  function dress(): void {
    const { whole } = typed();
    for (const node of [hours.starts, hours.ends]) node.hidden = whole;
    guests.node.hidden = list.value !== '' || row?.conference != null;
    if (list.value) place.append(shared); else shared.remove();
  }
  dress();
  let clean = state();

  on(box, 'input', (e) => {
    const name = (e.target as HTMLInputElement).name;
    if (name === 'day' || name === 'starts') { const next = follows(was, typed()); put('lastday', next.lastday); put('ends', next.ends); }
    // An end before the start, on the same day, is the hour of the next morning.
    if (name === 'ends') { const t = typed(), a = minutesOf(t.starts), b = minutesOf(t.ends);
      if (a !== null && b !== null && b < a && t.lastday === t.day && isDay(t.day)) put('lastday', dayPlus(t.day, 1)); }
    if (isDay(typed().day) && minutesOf(typed().starts) !== null) was = typed();
    if (['title', 'day', 'starts', 'lastday', 'ends'].includes(name)) wrong(box, name, '');
    dress();
  }, win.signal);

  async function calendars(): Promise<void> {
    const all = conferences();
    for (let i = 0; i < all.length && !win.signal.aborted; i += AT_ONCE) {
      const some = all.slice(i, i + AT_ONCE), can = await Promise.all(some.map((c) => rightsIn(c.id)));
      list.append(...some.filter((c, n) => can[n]?.approve && c !== from).map((c) => h('option', { value: c.id }, c.name)));
    }
    if (!from || win.signal.aborted || (await rightsIn(from.id)).approve) return;
    // They may not write there after all. What the person wrote meanwhile is still a change.
    const untouched = state() === clean;
    [...list.options].find((o) => o.value === from.id)?.remove(); dress();
    if (untouched) clean = state();
  }
  if (!row) void calendars();

  /** What stands in the form. Null: a field is wrong, and it says so. */
  function read(): NewDate | null {
    const v = values(box), title = String(v['title']).trim(), when = whenOf(typed(), zone), conference = row ? row.conference : list.value || null;
    if (!title) { wrong(box, 'title', W.wrongTitle); return null; }
    if ('wrong' in when) { wrong(box, when.wrong, { day: W.wrongDay, starts: W.wrongStarts, lastday: W.wrongLast, ends: W.wrongEnds }[when.wrong]); return null; }
    return { id, title, place: String(v['place']).trim(), note: String(v['note']).trim(), ...when, zone, colour: Number(v['colour']),
      invite: conference ? [] : guests.get().names.map((a) => a.id), conference };
  }
  async function keep(): Promise<void> {
    if (busy) return;
    let date = read();
    if (!date) return;
    busy = true;
    try {
      if (!date.conference) {
        win.status('');
        if (!(await guests.settle())) return;
        // The names are found now, and somebody may have written in the form meanwhile.
        date = read();
        if (!date) return;
      }
      const said = JSON.stringify(date);
      // The same words sent again keep their number: a lost answer never makes a second event.
      if (said !== sent) { sent = said; once = newId(); }
      save.disabled = true;
      win.status(W.saving);
      await call('PUT /api/dates/:id', { id }, date, { signal: win.signal, once });
      saved = true;
      say(W.saved(date.title));
      tell('dates');
      await win.close();
    } catch (e) {
      if (win.signal.aborted) return;
      const name = whyOf(e), sentence = (REFUSED as Readonly<Record<string, string>>)[name];
      if (!sentence || !box.querySelector(`[name="${name === 'who' ? 'invite' : name}"]`)) { tellTrouble(win, e, REFUSED); return; }
      win.status('');
      if (name === 'invite' || name === 'who') guests.wrong(sentence); else wrong(box, name, sentence);
    } finally { busy = false; save.disabled = false; }
  }
  async function drop(): Promise<void> {
    if (!row || busy) return;
    busy = true;
    try { if (await cancelDate(win, row)) { saved = true; await win.close(); } } finally { busy = false; }
  }

  return {
    focus: () => { box.querySelector<HTMLInputElement>('input[name=title]')?.focus({ preventScroll: true }); },
    async leaving() {
      if (saved || state() === clean) return true;
      return (await ask({ title: W.unsaved, text: W.unsavedText, choices: [['leave', W.leave], ['stay', W.stay]], danger: 'leave' })) === 'leave';
    },
  };
}

async function fill(win: Win): Promise<Drawn> {
  const { id } = win.given, { signal } = win, zone = zoneHere();
  if (!id) return drawForm(win, null, zone);
  let guest = false;
  const load = (): Promise<DateRow> => call('GET /api/dates/:id', { id }, undefined, { signal });
  const inside = (): boolean => win.body.contains(document.activeElement);
  const gone = (): void => { win.status(''); win.body.replaceChildren(form(h('p', { role: 'alert' }, W.gone), bar(button('close', W.close, { main: true })))); };
  const draw = (now: DateRow): void => {
    const held = inside() ? (document.activeElement as HTMLElement).dataset['go'] : undefined;
    win.title(now.title);
    win.body.replaceChildren(form(panelhead('event', now.title), facts(now),
      ...(now.conference === null ? [answers(win, now, draw, button('close', W.close))] : [note(W.sharedHint), bar(button('close', W.close, { main: true }))])));
    if (held) (win.body.querySelector<HTMLElement>(`[data-go="${held}"]`) ?? win.frame).focus({ preventScroll: true });
  };
  const first = opening({
    signal,
    // Their own event, or a shared one in a conference that they moderate, opens in its form.
    async ask() { const row = await load(); return { row, edits: row.mine || (row.conference !== null && (await rightsIn(row.conference)).remove) }; },
    draw({ row, edits }) {
      guest = !edits;
      if (guest) { draw(row); return; }
      const held = inside();
      win.title(row.title);
      win.body.replaceChildren();
      Object.assign(drawn, drawForm(win, row, zone));
      if (held) drawn.focus?.();
    },
    sorry(e) { if (troubleOf(e)?.code === 'NOT_FOUND') gone(); else noAnswer(win, e, () => void first.load(), REFUSED); } });
  // The shell keeps this one object, so a form that opens late gives it its question and its focus.
  const drawn: Drawn = { wants: ['dates', 'online'], async refresh(word) {
    if (!guest) { await first.heard(word, reachable()); return; }
    if (word !== 'dates') return;
    try { draw(await load()); } catch (e) { if (signal.aborted) return; if (troubleOf(e)?.code === 'NOT_FOUND') gone(); else tellTrouble(win, e, REFUSED); }
  } };
  await first.load();
  return drawn;
}

/** An event of the calendar has its own title when the board has answered. */
export const date: Screen = { kind: 'date', box: [198, 60, 560, 590], title: ({ id }) => (id ? W.one : W.fresh), fill };
