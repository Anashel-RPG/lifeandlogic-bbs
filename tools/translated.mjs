// follows: proof
// Compares each translated page with its English page: the same parts, commands, pictures and links. The note under the title, about the languages, is left out. It cannot judge the words. A person does (docs/translating.md).
//   node tools/translated.mjs fr             checks the pages of docs/fr
//   node tools/translated.mjs fr --mark      also writes, on each page that passes, which English text it was read against
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const ROOT = join(import.meta.dirname, '..'), [lang = '', ...more] = process.argv.slice(2), OWN = `docs/${lang}/`;
if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(lang) || !existsSync(join(ROOT, OWN))) { console.error('Say a language that has a folder in docs, such as fr.'); process.exit(2); }
const read = (path) => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');
/** The English page behind a translated one. The two pages named README keep apart: the contents page is contents.md. */
const englishOf = (path) => (path === `${OWN}README.md` ? 'README.md' : path === `${OWN}contents.md` ? 'docs/README.md' : path.startsWith(OWN) ? `docs/${path.slice(OWN.length)}` : path);
const NOTE = /^(# .*\n\n)> .*\n\n/;
const MARK = /^<!-- read against (\S+) ([0-9a-f]{12}) -->\n+/, printOf = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);
const slug = (title) => title.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

/** What a page is made of, without its words. */
function shape(path, text) {
  const fences = text.match(/^```[^]*?^```/gm) ?? [], prose = text.replace(/^```[^]*?^```/gm, ''), bare = prose.replace(/`[^`\n]+`/g, ''), lines = prose.split('\n'), seen = {};
  const links = [...bare.matchAll(/(!?)\[(?:[^\]]*)\]\(([^)\s]+)\)/g)].map(([, picture, to]) => ({ picture: !!picture, to }));
  const place = (to) => (/^[a-z]+:/.test(to) ? to : to.startsWith('#') ? path : posix.normalize(posix.join(posix.dirname(path), to.split('#')[0])));
  return { links: links.map((l) => ({ ...l, file: place(l.to), part: /^[a-z]+:/.test(l.to) ? '' : l.to.split('#')[1] ?? '' })),
    parts: lines.flatMap((l) => l.match(/^(#{1,6}) /)?.[1].length ?? []),
    anchors: lines.flatMap((l) => l.match(/^#{1,6} (.*)/)?.[1] ?? []).map((t) => { const s = slug(t), n = (seen[s] = (seen[s] ?? -1) + 1); return n ? `${s}-${n}` : s; }),
    commands: fences, codes: (prose.match(/`[^`\n]+`/g) ?? []).sort(), rows: lines.filter((l) => l.startsWith('|')).map((l) => l.replace(/\\\|/g, '').split('|').length),
    points: lines.filter((l) => /^\s*(-|\d+\.) /.test(l)).length };
}
const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
const lost = (a, b) => { const left = [...b]; return a.filter((one) => { const i = left.indexOf(one); if (i >= 0) left.splice(i, 1); return i < 0; }); };

let bad = 0;
const pages = readdirSync(join(ROOT, OWN), { recursive: true }).map((f) => OWN + String(f).replaceAll('\\', '/')).filter((f) => f.endsWith('.md')).sort();
for (const path of pages) {
  const from = englishOf(path), wrong = [];
  if (!existsSync(join(ROOT, from))) { console.log(`${path}\n  has no English page at ${from}`); bad++; continue; }
  const english = read(from), whole = read(path), mark = whole.match(MARK), text = whole.replace(MARK, ''), a = shape(from, english.replace(NOTE, '$1')), b = shape(path, text.replace(NOTE, '$1'));
  if (differs(a.parts, b.parts)) wrong.push(`headings: ${a.parts.length} in English, ${b.parts.length} here, or not in the same order`);
  if (differs(a.commands, b.commands)) wrong.push('a block of commands is not the same, letter for letter');
  for (const code of lost(a.codes, b.codes)) wrong.push(`missing: ${code}`);
  for (const code of lost(b.codes, a.codes)) wrong.push(`not in the English page: ${code}`);
  if (differs(a.rows, b.rows)) wrong.push('a table has other rows or columns');
  if (a.points !== b.points) wrong.push(`points of lists: ${a.points} in English, ${b.points} here`);
  const to = (list) => list.map((l) => `${l.picture ? 'picture ' : ''}${englishOf(l.file)}`);
  for (const one of lost(to(a.links), to(b.links))) wrong.push(`no link to ${one}`);
  for (const one of lost(to(b.links), to(a.links))) wrong.push(`a link that the English page does not have: ${one}`);
  for (const { file, part, to: said } of b.links) {
    if (/^[a-z]+:/.test(file)) continue;
    if (!existsSync(join(ROOT, file))) wrong.push(`leads nowhere: ${said}`);
    else if (part && file.endsWith('.md') && !shape(file, read(file).replace(MARK, '')).anchors.includes(decodeURIComponent(part))) wrong.push(`no such heading: ${said}`);
  }
  const now = printOf(english), old = mark && mark[2] !== now;
  if (wrong.length) bad++;
  else if (more.includes('--mark')) writeFileSync(join(ROOT, path), `<!-- read against ${from} ${now} -->\n\n${text}`);
  const state = more.includes('--mark') && !wrong.length ? 'marked' : !mark ? 'not read by a person yet' : old ? 'the English page changed since it was read' : 'up to date';
  console.log(`${path} · ${wrong.length ? 'TO CORRECT' : 'same shape'} · ${state}${wrong.map((w) => `\n  ${w}`).join('')}`);
}
console.log(`${pages.length} pages, ${bad} to correct`);
process.exitCode = bad || !pages.length ? 1 : 0;
