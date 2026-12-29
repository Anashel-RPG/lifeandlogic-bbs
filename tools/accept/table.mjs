// follows: simple, proof
// What a run gives back: one row for each line of ACCEPT.md, then the six figures of a whole run.
// A row is right when this run proved it. A result that comes from an earlier run is shown as « replayed », and no figure counts it.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The print of the 64 lines that nobody may change, each one ended by a line feed, and the number of lines of the whole file. */
export const PRINT = '25b185e0411687b4141749bbb8c290a2973c55a178cec71003aa87033d5baaef', LINES = 78;
/** `numbers` holds 1 to 78 whatever the file holds. A line that is missing, or there twice, is in `wrong` with its reason, and its row fails. */
export function readLines(file) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => /^\d+\. /.test(l)), found = lines.map((l) => Number.parseInt(l, 10)), wrong = new Map();
  const numbers = [...new Set([...Array.from({ length: LINES }, (_, i) => i + 1), ...found])].sort((a, b) => a - b);
  for (const n of numbers) { const times = found.filter((x) => x === n).length;
    if (times !== 1) wrong.set(n, times ? `ACCEPT.md holds this line ${times} times` : 'ACCEPT.md does not hold this line'); }
  return { numbers, wrong, print: createHash('sha256').update(lines.slice(0, 64).map((l) => `${l}\n`).join('')).digest('hex') };
}
/** The results in the private folder. Each one is written as soon as it is known, so a run that stops can be read. */
export class Record {
  constructor(folder) { this.folder = folder; mkdirSync(join(folder, 'lines'), { recursive: true }); }
  write(name, value) { writeFileSync(join(this.folder, name), typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`); }
  line(row) { this.write(`lines/${String(row.line).padStart(2, '0')}-${row.where}.json`, row); }
  /** The lines that an earlier run passed on this same commit. */
  static passed(folder, head) {
    const at = join(folder, 'lines'); if (!existsSync(at)) throw new Error(`${folder} holds no record of a run`);
    return readdirSync(at).filter((f) => f.endsWith('.json')).map((f) => { try { return JSON.parse(readFileSync(join(at, f), 'utf8')); } catch { return null; } }).filter((r) =>
      r?.passed === true && r.commit === head && r.head === head);
  }
}

const cut = (text, most) => { const one = String(text ?? '').replace(/\s+/g, ' ').trim(); return one.length > most ? `${one.slice(0, most - 1)}…` : one; };
/** One row for each line. A line that was not run has failed. A line with two places passes when both did, in this run. */
export function rowsOf(numbers, all, results) {
  return numbers.map((n) => {
    const it = all.get(n), wanted = it?.place === 'both' ? ['live', 'practice'] : [it?.place ?? 'code'],
      mine = wanted.map((where) => results.find((r) => r.line === n && r.where === where));
    const no = mine.findIndex((r) => !r?.passed), bad = no < 0 ? null : mine[no], held = mine.filter(Boolean), replayed = no < 0 && held.some((r) => r.kept);
    const said = no < 0 ? held.map((r) => r.said).join('. ') : bad ? bad.said : it?.fault ?? 'it did not run';
    return { line: n, passed: no < 0 && !replayed, replayed, where: wanted.join(' + '), time: held.map((r) => r.ended).filter(Boolean).sort().at(-1) ?? null,
      commit: held.map((r) => r.commit).find(Boolean) ?? null, said: `${no >= 0 && wanted.length > 1 ? `${wanted[no]}: ` : ''}${said}` };
  });
}
export const rowText = (r) =>
  [String(r.line).padStart(3), (r.replayed ? 'replayed' : r.passed ? 'passed' : 'FAILED').padEnd(8), r.where.padEnd(15), (r.time ?? '').slice(0, 19).padEnd(19),
    (r.commit ?? '').slice(0, 10).padEnd(10), cut(r.said, 150)].join('  ');

/** The six figures, in their order. A figure that nothing measured in this run is not right. */
export function figuresOf({ rows, results, print, state }) {
  const of = (n, name) => results.filter((r) => r.line === n && !r.kept).map((r) => r.figures?.[name]),
    sum = (list, places) => (list.length === places && list.every(Number.isFinite) ? list.reduce((a, b) => a + b, 0) : null), say = (n) => n ?? 'not measured';
  const passed = rows.filter((r) => r.passed).length, old = rows.filter((r) => r.replayed).length;
  const open = sum(of(47, 'open'), 2), left = sum(of(45, 'left'), 2), codes = of(59, 'codes')[0], found = sum(of(61, 'found'), 1),
    caught = sum(of(63, 'caught'), 1), same = !!state.head && state.live === state.head && state.pushed === state.head;
  return [
    { right: passed === rows.length && rows.length >= LINES && print === PRINT,
      text: `lines passed: ${passed} of ${rows.length}${old ? `, and ${old} replayed, which proves nothing` : ''} · lines 1 to 64: ${print}${print === PRINT ? '' :
        ', and these lines have changed'}` },
    { right: open === 0 && left === 0, text: `doors open by mistake: ${say(open)} · things left of a deleted person: ${say(left)}` },
    { right: !!codes && ['types', 'tests', 'check'].every((k) => codes[k] === 0),
      text: `types, tests and one-check: ${codes ? ['types', 'tests', 'check'].map((k) => `${k} exit ${codes[k] ?? 'not run'}`).join(', ') : 'not measured'}` },
    { right: same && state.clean === true,
      text: `live ${state.live?.slice(0, 10) ?? 'does not answer'} · pushed ${state.pushed?.slice(0, 10) ?? 'unknown'} · here ${state.head?.slice(0, 10) ??
        'unknown'} · git status ${state.clean === true ? 'clean' : state.clean === false ? 'NOT clean' : 'unknown'}` },
    { right: found === 0, text: `keys, private names, old screenshots and marks in the repository and its history: ${say(found)}` },
    { right: caught === 5, text: `planted faults caught: ${say(caught)} of 5` },
  ];
}
export const figureText = (f, i) => `${i + 1}. ${f.right ? 'right' : 'WRONG'}  ${f.text}`;
