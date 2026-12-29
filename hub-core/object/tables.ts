// follows: shared, record
/** A table of an object, as SQLite itself sees it. */
export interface Held {
  readonly name: string;
  /** The sentence that made it. */
  readonly made: string;
  /** « index » is a search index. « inner » is a table that the index makes for itself, where nobody else writes. */
  readonly kind: 'table' | 'index' | 'inner';
  /** The index of an inner table. Any other table names itself. */
  readonly of: string;
  /** False when the table was made WITHOUT ROWID. */
  readonly rowid: boolean;
}

export const quoted = (name: string): string => `"${name.replaceAll('"', '""')}"`;

/** Every table of an object, in the order they were made. The platform's own cannot be read, and SQLite's own are left out. */
export function tablesIn(sql: SqlStorage): Held[] {
  const all = sql.exec<{ name: string; made: string; type: string; wr: number }>(
    `SELECT m.name, m.sql AS made, l.type, l.wr FROM sqlite_master AS m JOIN pragma_table_list AS l ON l.name = m.name AND l.schema = 'main'
     WHERE m.type = 'table' AND substr(m.name, 1, 4) <> '_cf_' AND substr(m.name, 1, 7) <> 'sqlite_' ORDER BY m.rowid`,
  ).toArray();
  const indexes = all.filter((t) => t.type === 'virtual').map((t) => t.name).sort((a, b) => b.length - a.length);
  return all.map(({ name, made, type, wr }) => ({
    name, made, rowid: !wr, kind: type === 'virtual' ? 'index' : type === 'shadow' ? 'inner' : 'table',
    of: (type === 'shadow' && indexes.find((i) => name.startsWith(`${i}_`))) || name,
  }));
}
