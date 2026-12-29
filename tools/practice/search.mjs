// follows: proof, rule
// Looks for a text in everything that place.dump() gave: the names, the rows, the entries and the bytes of the files.
const text = new TextDecoder('utf-8'), folded = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** [{ where, piece, object, table }], or `bucket` and `key` for a file. A text is found whatever its capitals and its accents. A regex is used as it is. */
export function search({ objects, files }, what) {
  const found = [], wanted = typeof what === 'string' ? folded(what) : null;
  if (wanted === '') throw new RangeError('an empty text is everywhere');
  const at = (s) => { if (wanted !== null) return folded(s).indexOf(wanted); const m = new RegExp(what.source, what.flags.replace(/[gy]/g, '')).exec(s); return m ? m.index : -1; };
  let of = {};
  const look = (where, value) => {
    if (value === null || value === undefined) return;
    if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return look(where, text.decode(value));
    if (value instanceof Map || value instanceof Set) return look(where, [...value]);
    if (typeof value === 'object' && !(value instanceof Date)) { for (const [k, v] of Object.entries(value)) { look(`${where}.${k}`, v);
      if (!Array.isArray(value)) look(`${where} (name of a field)`, k); } return; }
    const s = String(value), i = at(s);
    if (i >= 0) found.push({ where, piece: s.slice(Math.max(0, i - 30), i + 60), ...of });
  };
  for (const o of objects) {
    const name = `${o.class} ${o.name ?? o.id}`;
    of = { object: name };
    look(`${name} · its name`, o.name);
    for (const [table, rows] of Object.entries(o.tables)) rows.forEach((row, n) =>
      { of = { object: name, table }; for (const [column, value] of Object.entries(row)) look(`${name} · ${table}[${n}].${column}`, value); });
    for (const [key, value] of Object.entries(o.entries)) { of = { object: name, table: `entry ${key}` }; look(`${name} · the name of an entry`, key); look(`${name} · entry ${key}`, value); }
  }
  for (const f of files) { of = { bucket: f.bucket, key: f.key }; look(`${f.bucket} · the name of a file`, f.key); look(`${f.bucket} ${f.key} · about`, f.about);
    look(`${f.bucket} ${f.key}`, f.bytes); }
  return found;
}
