// follows: rule, need, shape
// The census of the night: what of it may come in, and what the pages « Objects » and « Files » show of it.
import type { Fields } from '#hub-core/door/input';
import { KINDS, PURPOSES, SHELVES, SOURCES } from '../../bbs/src/ops/piles';
import type { TelemetryClass, TelemetryFiles, TelemetryNight, TelemetryPile } from '../../bbs/src/shapes/ops';
import { classOf, OTHER, type Work } from './hear';
import lists from './lists.json';

export type NightRow = TelemetryNight & { readonly day: string };
/** They have no copy. A PrintIndex stands for one print, and a Tries for one network, one person or a group of addresses: nobody knows how many there are. */
const UNKNOWN: readonly string[] = ['PrintIndex', 'Tries'];

/** One line of a night. Each word is one of ours, and a class that is not in our list is counted under « other ». */
export function rowIn(f: Fields): TelemetryNight {
  const list = f.oneOf('list', ['objects', 'files', 'copies']), n = f.whole('n', 0, Number.MAX_SAFE_INTEGER), held = f.whole('held', 0, Number.MAX_SAFE_INTEGER);
  if (list === 'files') return { list, place: f.oneOf('place', PURPOSES), kind: f.oneOf('kind', KINDS), n, held };
  return { list, place: list === 'objects' ? f.oneOf('place', SOURCES) : f.oneOf('place', SHELVES), kind: classOf(f.match('kind', /\w{1,40}/)), n, held };
}

/** A line for each class, a quiet one too. `night`: the lines of the last night, none before the first one. */
export function classesOf(did: readonly (Work & { readonly name: string })[], night: readonly NightRow[]): TelemetryClass[] {
  const line = (name: string): TelemetryClass => {
    const { calls = 0, read = 0, wrote = 0 } = did.find((one) => one.name === name) ?? {}, there = night.filter((row) => row.list === 'objects' && row.kind === name);
    const known = night.length > 0 && !UNKNOWN.includes(name), sum = (of: 'n' | 'held'): number | null => (known ? there.reduce((all, row) => all + row[of], 0) : null);
    return { name, many: sum('n'), held: sum('held'), calls, read, wrote };
  };
  const other = line(OTHER);
  return [...lists.classes.map(line), ...(other.many || other.calls ? [other] : [])];
}

const heaviest = (a: TelemetryPile, b: TelemetryPile): number => b.bytes - a.bytes || b.n - a.n || (a.name < b.name ? -1 : 1);
/** `night`: the last night. `all`: one line for each bucket and each night, the oldest first. */
export function filesOf(night: readonly NightRow[], all: readonly Omit<NightRow, 'place' | 'kind'>[]): TelemetryFiles {
  const pile = (name: string, rows: readonly NightRow[]): TelemetryPile => rows.reduce((sum, { n, held }) => ({ name, n: sum.n + n, bytes: sum.bytes + held }), { name, n: 0, bytes: 0 });
  const files = night.filter((row) => row.list === 'files'), copies = night.filter((row) => row.list === 'copies'), day = night[0]?.day ?? null;
  const kinds = (rows: readonly NightRow[]): TelemetryPile[] => [...new Set(rows.map((row) => row.kind))].map((kind) => pile(kind, rows.filter((row) => row.kind === kind))).sort(heaviest);
  const of = (one: string, list: string) => all.find((row) => row.day === one && row.list === list);
  return {
    page: 'files', night: day, buckets: day === null ? [] : [pile('files', files), pile('copies', copies)],
    purposes: day === null ? [] : PURPOSES.map((name) => pile(name, files.filter((row) => row.place === name))).filter(({ name, n }) => n > 0 || name !== OTHER),
    types: kinds(files.filter((row) => row.kind !== 'none')), copies: kinds(copies),
    nights: [...new Set(all.map((row) => row.day))].map((one) => {
      const kept = of(one, 'files'), copied = of(one, 'copies');
      return { day: one, files: kept?.n ?? 0, copies: copied?.n ?? 0, filesBytes: kept?.held ?? 0, copiesBytes: copied?.held ?? 0 };
    }),
  };
}
