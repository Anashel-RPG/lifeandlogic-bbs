// follows: proof, vault
// 61 · Nothing private, no key and no name of another company, in any file of any version. The project's scan, then a second reading that shares nothing with it.
// Each picture was looked at, and a record says what it shows. This script finds the pictures in Git by itself, and measures that the words belong to the picture.
// Red when: a file of any version holds a key, a private name or an address, a picture comes in that nobody looked at, or tools/scan.mjs no longer reads the old versions.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, git, program } from './kit.mjs';
import { coloursOf, everyFile, strange, written } from './past.mjs';
export const line = 61, place = 'code', needs = [], letters = {}, after = [], minutes = 1;
/** Where line 61 allows the words of others: the notice, and the page that tells the history. */
const ALLOWED = /^(NOTICE|workers\/bbs\/src\/words\/history\.ts)$/;
const KEYS = [/\bsk-[A-Za-z0-9_-]{20,}/, /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{12,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_\w{30,}/, /\bAKIA[0-9A-Z]{16}\b/,
  /\bAIza[\w-]{35}\b/, /\bxox[abprs]-[\w-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\beyJ[\w-]{20,}\.eyJ[\w-]{20,}\.[\w-]{20,}/, /\bcf(ut|at|k)_[A-Za-z0-9]{30,}/];
// The endings that the rules of the network keep for invented addresses, and the address that hides one.
const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, OURS = /@(?:[\w-]+\.)*(?:example\.(?:com|org|net)|[\w-]+\.(?:example|test|invalid)|users\.noreply\.github\.com)(?:\.(?:txt|png|zip))?$/i,
  HOME = /[A-Za-z]:[\\/]Users[\\/][\w.-]+|\/Users\/[\w.-]+\/|\/home\/(?!runner|user\b)[\w.-]+\//;
const NOT_MAIL = /\.(png|webp|css|js|ts|mjs|json|svg|woff2)$|@\d|^git@|@(cloudflare|types|vitest|esbuild)/i;
export async function run(t) {
  const names = t.words('names'), marks = t.words('marks'), endings = t.words('endings').map((e) => e.toLowerCase()), out = join(t.out, 'scan.json');
  t.must(existsSync(join(ROOT, 'tools/scan.mjs')), 'the scan of the project exists');
  t.must(marks.length >= 10 && names.length >= 10, `the private lists have ${names.length} names and ${marks.length} marks`);
  const { code, out: said } = await program(process.execPath, ['tools/scan.mjs', '--private', t.folder, '--json', out], { minutes: 20 });
  t.same(code, 0, `the scan of the project finds nothing: « ${said.trim().split('\n').at(-1)?.slice(0, 100)} »`);
  const mine = JSON.parse(readFileSync(out, 'utf8'));
  t.must(mine.files > 100 && mine.commits >= 1 && mine.found.length === 0, `it read ${mine.files} files of ${mine.commits} versions`);
  // the second reading
  const found = { keys: [], names: [], marks: [], captures: [] }, low = (s) => s.toLowerCase(), pictures = new Map(), points = new Map(),
    wordIn = (text, w) => (w.length < 6 ? new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text) : low(text).includes(low(w)));
  const judge = (text, where, allowed) => {
    for (const k of KEYS) if (k.test(text)) found.keys.push(where); for (const n of names) if (wordIn(text, n)) found.names.push(where);
    if (HOME.test(text)) found.names.push(`${where} (a home folder)`);
    for (const m of text.match(MAIL) ?? []) if (!OURS.test(m) && !NOT_MAIL.test(m)) found.names.push(`${where} (an address)`);
    if (!allowed) for (const m of marks) if (low(text).includes(low(m))) found.marks.push(where);
  };
  const { files, names: paths } = await everyFile(ROOT,
    ({ id, paths: at, bytes }) => { const { kind, text } = written(bytes), where = at[0] ?? id.slice(0, 12);
      judge(text, where, at.length > 0 && at.every((p) => ALLOWED.test(p))); if (kind !== 'text') pictures.set(id, at); if (bytes[0] === 137) points.set(id, coloursOf(bytes)); });
  for (const p of paths) { judge(p, `the name ${p.length} letters long of a file`, false); if (endings.some((e) => low(p).endsWith(e))) found.marks.push('the ending of a file name');
    if (/screen-?shot|capture|\.(psd|bmp|tiff?)$/i.test(p)) found.captures.push(p); }
  judge(await git('log', '--all', '--format=%an %ae %cn %ce %B').then((log) => log.replace(/^.*?noreply@\S+.*$/gm, '')), 'a message or an author of a version', false);
  const total = Object.values(found).reduce((n, l) => n + l.length, 0); t.figures.found = total;
  for (const [what, list] of Object.entries(found)) t.same([...new Set(list)].slice(0, 6), [], `${what}: 0 in ${files} files of the whole history`);
  const looks = looked(t.folder), of = (id) => pictures.get(id)[0], all = [...pictures.keys()], some = (list) => list.slice(0, 5);
  t.same(some(all.filter((id) => !looks.has(id)).map(of)), [], `each of the ${all.length} pictures and fonts of the whole history was looked at`);
  const words = all.map((id) => looks.get(id).shows.trim()), says = (id) => looks.get(id).shows;
  t.same(some(all.filter((id, i) => words[i].split(/\s+/).length < 3 || words.indexOf(words[i]) !== i).map(of)), [], 'and the record says for each one, in words of its own, what it shows');
  const drawn = all.filter((id) => points.has(id)), odd = drawn.filter((id) => strange(says(id), points.get(id)).length);
  t.must(odd.length <= drawn.length / 100, `the colours in these words are in the picture: ${drawn.length} compared, ${odd.length} with a colour that is not there`);
  const moved = drawn.filter((id, i) => strange(says(id), points.get(drawn[(i + 1) % drawn.length])).length).length;
  t.must(moved > drawn.length / 4, `the same words do not fit the next picture: ${moved} times`);
  for (const id of all) judge(says(id), `what ${of(id)} shows`, false);
  t.same([...new Set([...found.marks, ...found.names])].slice(0, 6), [], 'no picture shows a private name or the mark of another company');
  t.same(some(all.filter((id) => looks.get(id).verdict !== 'ours').map((id) => `${of(id)}: ${looks.get(id).reason ?? 'a doubt'}`)), [], 'and no doubt is left on any of them');
  return `${files} files of ${mine.commits} versions read twice: 0 key, 0 private name, 0 capture, 0 mark`;
}
/** What was seen, by the picture's own number in Git. The number is made of its bytes, so a look stays true in the next version, and a second look at a picture replaces the first. */
function looked(folder) {
  const at = join(folder, 'records'), files = existsSync(at) ? readdirSync(at).filter((f) => /^61-pictures.*\.json$/.test(f)) : [];
  const all = files.map((f) => JSON.parse(readFileSync(join(at, f), 'utf8'))).sort((a, b) => a.time.localeCompare(b.time));
  return new Map(all.flatMap(({ proof }) => proof.pictures ?? []).filter((p) => typeof p.shows === 'string').map((p) => [p.id, p]));
}
