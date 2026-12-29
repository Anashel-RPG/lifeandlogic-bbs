// follows: shape, rule, ceiling
// What a date is, wherever it is kept: its fields, the way a door reads them, its line in a table, and how a period is read.
import type { Fields } from '#hub-core/door/input';
import { Refused } from '#hub-core/door/refusal';
import { CONFERENCE } from '../ask';
import type { Num } from '../shapes/base';
import type { DateRow } from '../shapes/dates';
import { DAY, HOUR, knownZone } from './clock';

/** The most dates that one person makes, that one conference shows, the guests of one date, the days that one date lasts, and the lines of one answer. */
export const MOST = { mine: 5000, shared: 500, guests: 50, days: 100, page: 500 } as const;
export const PERIOD = 400 * DAY;

/** What the author wrote. */
export interface What {
  readonly title: string; readonly place: string; readonly note: string; readonly starts: number; readonly ends: number; readonly day: string | null; readonly zone: string; readonly colour: number;
}
export const COLUMNS = 'title, place, note, starts, ends, day, zone, colour';
export const valuesOf = (w: What) => [w.title, w.place, w.note, w.starts, w.ends, w.day, w.zone, w.colour] as const;
/** The columns of `What`, in a table of a person and in one of a conference. */
export const FIELDS_SQL = `title TEXT NOT NULL, place TEXT NOT NULL, note TEXT NOT NULL, starts INTEGER NOT NULL, ends INTEGER NOT NULL, day TEXT, zone TEXT NOT NULL, colour INTEGER NOT NULL`;
export type WhatRow = { title: string; place: string; note: string; starts: number; ends: number; day: string | null; zone: string; colour: number };
export const whatOf = ({ title, place, note, starts, ends, day, zone, colour }: What): What => ({ title, place, note, starts, ends, day, zone, colour });
/** Whether a guest must hear of it: a colour is the author's own. */
export const differs = (a: What, b: What): boolean => (['title', 'place', 'note', 'starts', 'ends', 'day', 'zone'] as const).some((key) => a[key] !== b[key]);

/** The page makes the first part. After the point comes the home of the date: its author's number, or a conference. */
export const DATE_ID = /[\w-]{4,64}(\.(p_[a-z0-9]{32}|c-[a-z0-9]{4,40}))?/;
export const PERSON = /p_[a-z0-9]{32}/;
export function placeOf(id: string): { readonly bare: string; readonly home: string | null; readonly conference: string | null } {
  const [bare = '', home = null] = id.split('.', 2);
  return { bare, home, conference: home && CONFERENCE.test(home) ? home : null };
}

/** A date as a page sends it. Everything that decides is right, or the answer names the field. */
export function readDate(f: Fields): { readonly what: What; readonly invite: readonly Num[]; readonly conference: string | null } {
  const wrong = (field: string) => new Refused('BAD_REQUEST', field), title = f.text('title', 120), zone = f.match('zone', /[\w+/:-]{1,64}/), day = f.given('day') ? f.day('day') : null;
  if (!title) throw wrong('title');
  if (!knownZone(zone)) throw wrong('zone');
  const from = f.whole('starts', 0, 8e12), to = f.whole('ends', 0, 8e12), first = day ? Date.parse(`${day}T00:00:00Z`) : from;
  // A whole day is counted in days. In the author's own zone, one of them can have 23 or 25 hours.
  const ends = day ? first + Math.max(1, Math.round((to - from) / DAY)) * DAY : to;
  if (to < from || ends - first > MOST.days * DAY) throw wrong('ends');
  if (first < 0) throw wrong('day');
  const invite = [...new Set(f.each('invite', (list, at) => list.match(at, PERSON)))], conference = f.given('conference') ? f.match('conference', CONFERENCE) : null;
  if (invite.length > MOST.guests || (conference && invite.length)) throw wrong('invite');
  return { what: { title, place: f.text('place', 200), note: f.text('note', 4000), starts: first, ends, day, zone, colour: f.whole('colour', 0, 7) }, invite, conference };
}

/** A part of a calendar. `after` is the last line that the page has. */
export interface Period { readonly from: number; readonly to: number; readonly after: { readonly starts: number; readonly id: string } | null }
export function readPeriod(f: Fields): Period {
  const from = f.whole('from', -8e12, 8e12), to = f.whole('to', -8e12, 8e12);
  if (to <= from || to - from > PERIOD) throw new Refused('BAD_REQUEST', 'to');
  const [starts, id] = f.given('next') ? f.match('next', new RegExp(`\\d{1,13}~${DATE_ID.source}`)).split('~') : [];
  return { from, to, after: id ? { starts: Number(starts), id } : null };
}
/** A whole day is the 24th for every reader. Somewhere on earth it begins 14 hours before universal time, and it ends 12 hours after. */
const EARLY = 14 * HOUR, LATE = 12 * HOUR;
export const inPeriod = (d: Pick<DateRow, 'starts' | 'ends' | 'day' | 'id'>, { from, to, after }: Period): boolean => {
  const starts = d.day ? d.starts - EARLY : d.starts, ends = d.day ? d.ends + LATE : d.ends;
  return starts < to && (ends > from || starts >= from) && (!after || d.starts > after.starts || (d.starts === after.starts && d.id > after.id));
};
export const inOrder = (a: DateRow, b: DateRow): number => a.starts - b.starts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** The least and the most that `starts` can be in a period: the index reads nothing else. */
export const boundsOf = ({ from, to, after }: Period): readonly [number, number] => [Math.max(from - MOST.days * DAY - LATE, after?.starts ?? -8e15), to + EARLY];
