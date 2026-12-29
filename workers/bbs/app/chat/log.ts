// follows: rule
// The lines of one room as this person reads them: each one once, in the order of their numbers. No page, no network and no clock here.
import type { Num, PersonRef } from '../../src/shapes/base';
import type { Line } from '../../src/shapes/chat';

/** `last`: the last number that the board gave. A line of mine that was only answered does not move it, or the lines before it would never be asked for. */
export interface Log { readonly lines: readonly Line[]; readonly last: number; readonly more: boolean }
export const EMPTY: Log = { lines: [], last: 0, more: false };

/** The same line may come twice: the later one wins. `more` is about what is older than the first line. */
export function laid(log: Log, lines: readonly Line[], more?: boolean): Log {
  const all = new Map(log.lines.map((l) => [l.n, l]));
  // A line that the operator folded comes again under its old number when it is opened.
  for (const l of lines) all.set(l.n, l);
  return { lines: [...all.values()].sort((a, b) => a.n - b.n), last: Math.max(log.last, ...lines.map((l) => l.n)), more: more ?? log.more };
}
export const removed = (log: Log, n: number): Log => ({ ...log, lines: log.lines.map((l) => (l.n === n ? { ...l, kind: 'gone' as const, text: '' } : l)) });
/** A window that stays open for days keeps the end of the talk. The older lines are asked for again. */
export const trimmed = (log: Log, most: number): Log => (log.lines.length <= most * 1.5 ? log : { ...log, lines: log.lines.slice(-most), more: true });

/** A line that I wrote and that the room has not said yet. `slow`: it waits long enough to say so. */
export interface Own { readonly id: string; readonly text: string; readonly at: number; readonly slow: boolean }
export type Row =
  | { readonly kind: 'day'; readonly key: string; readonly text: string }
  | { readonly kind: 'line'; readonly key: string; readonly n: number | null; readonly who: PersonRef; readonly text: string; readonly at: number; readonly mine: boolean; readonly waits: boolean }
  | { readonly kind: 'moves'; readonly key: string; readonly came: readonly PersonRef[]; readonly left: readonly PersonRef[] }
  | { readonly kind: 'gone'; readonly key: string; readonly numbers: readonly number[] }
  | { readonly kind: 'hidden'; readonly key: string; readonly numbers: readonly number[] };

interface Reader { readonly me: PersonRef; readonly blocked: ReadonlySet<Num>; /** The hidden lines that this person asked to see. */ readonly shown: ReadonlySet<number>;
  readonly dayOf: (at: number) => string }
/** What the window shows, from the first line to the last. Comings, removed lines and hidden lines that follow each other make one row. */
export function rowsOf(log: Log, own: readonly Own[], { me, blocked, shown, dayOf }: Reader): readonly Row[] {
  const rows: Row[] = [], said = new Set(log.lines.map((l) => l.id));
  let day = '';
  const isHidden = (l: Line): boolean => l.who.id !== null && blocked.has(l.who.id) && !shown.has(l.n);
  for (const l of log.lines) {
    const today = dayOf(l.at), before = rows.at(-1);
    if (day && today !== day) rows.push({ kind: 'day', key: `day-${today}`, text: today });
    day = today;
    const prior = rows.at(-1) === before ? before : undefined;
    if (l.kind === 'came' || l.kind === 'left') {
      // My own comings say nothing to me.
      if (isHidden(l) || l.who.id === me.id) continue;
      const was = prior?.kind === 'moves' ? prior : null, not = (list: readonly PersonRef[]) => list.filter((p) => p.id !== l.who.id || p.name !== l.who.name);
      const came = not(was?.came ?? []), left = not(was?.left ?? []);
      const next: Row = { kind: 'moves', key: was?.key ?? `moves-${l.n}`, came: l.kind === 'came' ? [...came, l.who] : came, left: l.kind === 'left' ? [...left, l.who] : left };
      if (was) rows[rows.length - 1] = next; else rows.push(next);
      continue;
    }
    const kind = l.kind === 'gone' ? 'gone' as const : isHidden(l) ? 'hidden' as const : null;
    if (!kind) { rows.push({ kind: 'line', key: l.id, n: l.n, who: l.who, text: l.text, at: l.at, mine: l.who.id === me.id, waits: false }); continue; }
    if (prior?.kind === kind) rows[rows.length - 1] = { ...prior, numbers: [...prior.numbers, l.n] };
    else rows.push({ kind, key: `${kind}-${l.n}`, numbers: [l.n] });
  }
  for (const o of own) if (!said.has(o.id)) rows.push({ kind: 'line', key: o.id, n: null, who: me, text: o.text, at: o.at, mine: true, waits: o.slow });
  return rows;
}
/** The new lines that a person who reads older ones is told about. */
export const newsIn = (lines: readonly Line[], log: Log, me: Num | null, blocked: ReadonlySet<Num>): number =>
  lines.filter((l) => l.kind === 'said' && l.n > log.last && l.who.id !== me && !(l.who.id !== null && blocked.has(l.who.id))).length;

/** Me first, then the others by name. The board may name the same person for each of their screens. */
export function hereOf(here: readonly PersonRef[], me: Num | null): readonly PersonRef[] {
  const each = [...new Map(here.map((p) => [p.id ?? p.name, p])).values()];
  return each.sort((a, b) => Number(b.id === me) - Number(a.id === me) || a.name.localeCompare(b.name));
}

/** What an answer does to the first line of the row. « again »: it keeps its place and leaves later, with the same id. « back »: the text returns to the person. */
export function afterSending({ kind, code }: { readonly kind: string; readonly code: string }, failed: number): 'again' | 'back' {
  if (kind === 'offline' || kind === 'slow') return 'again';
  if (kind === 'refused') return code === 'WAIT' || code === 'SIGN_IN' ? 'again' : 'back';
  return failed < 6 ? 'again' : 'back';
}
/** The id of « Invite » to a new room. The same people keep it, so an answer that was lost makes one room and invites each person once. After a refusal, the next press is another act. */
export function inviteId(newId: () => string): { readonly of: (people: readonly Num[]) => string; readonly refused: () => void } {
  let who = '', id = '';
  return { of(people) { const now = [...people].sort().join(); if (now !== who || !id) { who = now; id = newId(); } return id; }, refused() { id = ''; } };
}
/** Longer at each failure, and half a minute at most. */
export const restAfter = (failed: number): number => Math.min(30_000, 1_000 * 2 ** Math.max(0, failed - 1));
/** A long text leaves in several lines, cut at a space when there is one. */
export function cut(text: string, most: number): readonly string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > most) {
    const space = rest.lastIndexOf(' ', most), at = space > most / 2 ? space : most;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  return rest ? [...out, rest] : out;
}
