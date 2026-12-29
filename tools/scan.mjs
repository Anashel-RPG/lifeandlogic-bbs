// follows: proof, vault, quiet
// Reads all that a stranger would receive with this repository: each file, each name, each version, each commit. One leak stops it.
//   node tools/scan.mjs --private <folder>   reads the private list too, <folder>/scan/names.txt. This is the one that lets a push go
//   node tools/scan.mjs --open               for somebody who has no list: keys, paths of a computer, emails and notes in pictures
// Options: --json <file> writes what was found · --pictures <file> writes the pictures, fonts, sounds and films that a person looks at
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { judge, judgeName, listFrom, openList } from './scan/list.mjs';
import { bytesOf, git, present, told, versions } from './scan/past.mjs';
import { written } from './scan/written.mjs';

const LARGEST = 64 * 2 ** 20;

/** Line zero identifies a finding about the file itself or its embedded data. Entries inside an archive keep their own paths. */
export function readFile(path, bytes, list, own = written(bytes)) {
  if (bytes.length > LARGEST) return [{ file: path, line: 0, kind: 'unread', say: 'a file larger than this program reads' }];
  const text = own.kind === 'text', hits = judge(own.text, path, list, { markup: !text || /\.(?:svg|xml)$/i.test(path) }).map((h) => (text ? h
    : { ...h, line: 0, say: `${h.say}, written inside the ${own.kind}` }));
  if (own.place) hits.push({ file: path, line: 0, kind: 'note', say: 'the place where a photo was taken' });
  if (own.broken) hits.push({ file: path, line: 0, kind: 'unread', say: 'a file that is broken, or of a type that this program does not know' });
  for (const f of own.files ?? []) hits.push(...[...judgeName(f.name, list), ...readFile(f.name, f.bytes, list)].map((h) => ({ ...h, file: `${path} › ${h.file}` })));
  return hits;
}

/** One invented leak of each kind, read before anything else. A scan that misses one of them no longer sees, and it stops. */
export function blind(list) {
  const key = ['sk', 'Invented0For1The2Test3Only4'].join('-'), chunk = (type, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length);
    b.write(type, 4, 'latin1'); body.copy(b, 8); return b; };
  const picture = (text) => Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('zTXt', Buffer.concat([Buffer.from('Comment\0\0'),
    deflateSync(Buffer.from(text))])), chunk('IEND', Buffer.alloc(0))]);
  const planted = [['key', 'a.ts', `a("${key}")`], ['path', 'a.json', `"/${'Users'}/nobody/site"`], ['address', 'a.md', ['nobody', 'nowhere-invented.org'].join('@')],
    ['key', 'a.png', picture(key)], ['unread', 'a.bin', Buffer.from([0, 1, 2, 3])]];
  for (const { group, word } of list.words) if (group !== 'ending') planted.push([group, 'a.ts', `a ${word.toUpperCase()} b`], [group, 'a.png', picture(`a ${word} b`)]);
  const missed = planted.filter(([kind, path, body]) => !readFile(path, Buffer.from(body), list).some((h) => h.kind === kind)).map(([kind, path]) => `${kind} in ${path}`);
  for (const { group, word } of list.words) if (group === 'ending' && !judgeName(`a${word}`, list).length) missed.push(`${group} in a name`);
  return [...new Set(missed)];
}

/** The scan checks planted examples first. When it reaches history it skips findings already seen at the same path and line with the same description. */
export function scan(root, list) {
  const lost = blind(list); if (lost.length) throw new Error(`the scan is blind, and nothing was read. It misses what was planted: ${lost.join(', ')}`);
  const found = [], looked = new Map(), now = present(root), { commits, found: past, links } = versions(root); let files = 0;
  const look = (path, own, id) => { if (own.kind !== 'text') looked.set(id, { id, path, kind: own.kind }); };
  for (const path of now) {
    const at = join(root, path), stat = lstatSync(at, { throwIfNoEntry: false }); found.push(...judgeName(path, list)); if (!stat) continue;
    if (!stat.isFile()) { found.push({ file: path, line: 0, kind: 'file', say: 'a link or a folder of another project: put the file itself' }); continue; }
    const bytes = readFileSync(at); files += 1; found.push(...readFile(path, bytes, list));
  }
  const seen = new Set(found.map(sign));
  for (const { id, bytes } of bytesOf(root, [...past.keys()])) {
    const own = written(bytes); files += 1;
    for (const [path, commit] of past.get(id)) { look(path, own, id); for (const h of [...judgeName(path, list), ...readFile(path, bytes, list,
      own)]) if (!seen.has(sign(h))) { seen.add(sign(h)); found.push({ ...h, commit: commit.slice(0, 12) }); } }
  }
  for (const { path, commit } of links) found.push({ file: path, line: 0, kind: 'file', say: 'a folder of another project', commit: commit.slice(0, 12) });
  for (const { where, text } of told(root)) found.push(...judge(text, where, list));
  return { files, commits: commits.length, found, pictures: [...looked.values()] };
}
const sign = (h) => `${h.file}\0${h.line}\0${h.say}`;
export const say = (h) => `${h.commit ? `version ${h.commit} · ` : ''}${h.file}${h.line ? `:${h.line}` : ''} · ${h.say}`;

function main(args) {
  const given = {}, usage = 'node tools/scan.mjs --private <folder> | --open   [--json <file>] [--pictures <file>] [--at <repository>]';
  for (let i = 0; i < args.length; i++) { const name = /^--(private|open|json|pictures|at)$/.exec(args[i])?.[1]; if (!name || given[name]) throw new Error(usage);
    given[name] = name === 'open' ? true : args[++i]; if (!given[name]) throw new Error(usage); }
  if (!given.private === !given.open) throw new Error(usage);
  const root = resolve(git(given.at ?? process.cwd(), ['rev-parse', '--show-toplevel']).toString().trim()); let list = openList();
  if (given.private) {
    const file = resolve(given.private, 'scan/names.txt'), inside = relative(root, file);
    if (!existsSync(file)) throw new Error('the private list is missing: scan/names.txt in the private folder');
    if (!inside.startsWith('..') && !/^[A-Za-z]:/.test(inside)) throw new Error('the private list is inside the repository: take it out');
    list = listFrom(readFileSync(file, 'utf8'));
  }
  const { files, commits, found, pictures } = scan(root, list);
  if (given.json) writeFileSync(given.json, `${JSON.stringify({ files, commits, found, pictures }, null, 1)}\n`);
  if (given.pictures) writeFileSync(given.pictures, `${JSON.stringify(pictures, null, 1)}\n`);
  for (const h of found.slice(0, 200)) console.error(say(h)); if (found.length > 200) console.error(`and ${found.length - 200} more: --json gives them all`);
  if (found.length) { console.error(`STOP: ${found.length} found in ${files} files of ${commits} versions. Nothing leaves.`); return 1; }
  console.log(`clean: 0 found in ${files} files of ${commits} versions${given.open ? '. The private list was not read, so no name was looked for' : ''}`); return 0;
}
if (process.argv[1] && import.meta.filename === resolve(process.argv[1])) { try { process.exitCode = main(process.argv.slice(2));
  } catch (e) { console.error(`STOP: ${e.message}`); process.exitCode = 1; } }
