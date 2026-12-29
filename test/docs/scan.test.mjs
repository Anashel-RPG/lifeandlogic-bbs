// follows: proof
// The scan reads a small invented repository, with one leak in each place where one can hide. Run by Node: node --test test/docs/*.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { brotliCompressSync, deflateRawSync, deflateSync } from 'node:zlib';
import { blind, readFile, scan } from '../../tools/scan.mjs';
import { judgeName, listFrom, openList } from '../../tools/scan/list.mjs';
import { written } from '../../tools/scan/written.mjs';

// Every name here is invented. A key and an address are written in two pieces, so that the scan of this repository does not stop on its own test.
const LIST = ['person: Zoé Bramblewick', 'person: Orl', 'client: Acme Kayaks', 'supplier: Fictorvoice', 'word: glimmerboard', 'word: porthole 95',
  'address: harbour-lamps.net', 'ending: .gbz'].join('\n');
const list = listFrom(LIST), KEY = ['sk', 'Zz9Invented8For7The6Tests5'].join('-'), MAIL = ['someone', 'nowhere-else.org'].join('@');
const scratch = mkdtempSync(join(tmpdir(), 'scan test ')); after(() => rmSync(scratch, { recursive: true, force: true }));
const PROGRAM = join(import.meta.dirname, '../../tools/scan.mjs');

// ── Files of bytes, made by hand ──
const u32 = (n, small) => { const b = Buffer.alloc(4); if (small) b.writeUInt32LE(n); else b.writeUInt32BE(n); return b; }, u16 = (n) => Buffer.from([n >> 8, n & 255]);
const chunk = (type, what) => { const body = Buffer.from(what); return Buffer.concat([u32(body.length), Buffer.from(type), body, u32(0)]); };
const png = (...chunks) => Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', Buffer.alloc(13)), ...chunks, chunk('IEND', '')]);
const noted = (text) => png(chunk('zTXt', Buffer.concat([Buffer.from('Comment\0\0'), deflateSync(Buffer.from(text))])));
const jpeg = (body, mark = 0xe1) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, mark]), u16(body.length + 2), Buffer.from(body), Buffer.from([0xff, 0xd9, 0, 0])]);
const riff = (kind, part, body) => { const inside = Buffer.concat([Buffer.from(kind + part), u32(body.length, true), Buffer.from(body), Buffer.alloc(body.length % 2)]);
  return Buffer.concat([Buffer.from('RIFF'), u32(inside.length, true), inside]); };
function woff2(name) {
  const letters = Buffer.from(name, 'utf16le').swap16(), table = Buffer.concat([u16(0), u16(1), u16(18), u16(3), u16(1), u16(1033), u16(4), u16(letters.length),
    u16(0), letters]), body = brotliCompressSync(table);
  const head = Buffer.alloc(48); head.write('wOF2', 'latin1'); head.writeUInt32BE(0x10000, 4); head.writeUInt16BE(1, 12); head.writeUInt32BE(body.length, 20);
  return Buffer.concat([head, Buffer.from([5, table.length]), body]);
}
function zip(name, text) {
  const body = deflateRawSync(Buffer.from(text)), local = Buffer.alloc(30), row = Buffer.alloc(46), end = Buffer.alloc(22), title = Buffer.from(name);
  local.write('PK\x03\x04', 'latin1'); local.writeUInt16LE(title.length, 26); row.write('PK\x01\x02', 'latin1'); row.writeUInt16LE(8, 10);
    row.writeUInt32LE(body.length, 20); row.writeUInt16LE(title.length, 28);
  end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + title.length + body.length, 16);
  return Buffer.concat([local, title, body, row, title, end]);
}
const kinds = (path, body) => readFile(path, Buffer.from(body), list).map((h) => h.kind).sort();

// ── A small repository ──
let n = 0;
function repository() {
  const at = join(scratch, `repository-${++n}`), git = (...args) => {
    const r = spawnSync('git', ['-c', 'user.name=Ada Lark', '-c', 'user.email=ada@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false',
      ...args], { cwd: at, encoding: 'utf8' });
    if (r.status) throw new Error(r.stderr); return r.stdout.trim();
  };
  const put = (files) => { for (const [path, body] of Object.entries(files)) { mkdirSync(dirname(join(at, path)), { recursive: true }); writeFileSync(join(at, path), body); } };
  const commit = (files, words = 'A change') => { put(files); git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', words); return git('rev-parse', 'HEAD').slice(0, 12); };
  mkdirSync(at, { recursive: true }); git('init', '-q', '-b', 'main');
  commit({ 'README.md': 'A board.\nWrite to ada@example.com, or open http://localhost:8787\n', 'src/a.ts': '// a comment is fine\nexport const a = 1;\n',
    'art/dot.png': noted('Drawn by script'), '.gitignore': 'own/\n' }, 'Start');
  return { at, git, put, commit };
}
const found = (at) => [...new Set(scan(at, list).found.map((h) => `${h.commit ? 'old ' : ''}${h.file} ${h.kind}`))].sort();

test('a clean repository is clean, and the figures say what was read', () => {
  const { at } = repository(), seen = scan(at, list);
  assert.deepEqual(seen.found, []); assert.equal(seen.files, 8); assert.equal(seen.commits, 1);
  assert.deepEqual(seen.pictures.map((p) => p.path), ['art/dot.png'], 'a person looks at each picture');
});

test('a planted key is found, and no letter of it is repeated', () => {
  const { at, commit } = repository(); commit({ 'src/b.ts': `const b = "${KEY}";\n` });
  assert.deepEqual(found(at), ['src/b.ts key']);
  assert.ok(!JSON.stringify(scan(at, list).found).includes(KEY.slice(3, 8)));
});

test('a planted name is found, however it is written', () => {
  for (const text of ['Zoé Bramblewick', 'zoe  bramblewick', 'ZOE_BRAMBLEWICK', '<b>Zoé</b> Bramblewick', 'zoeBramblewick', 'Zo\\u00e9 Bramblewick',
    'for Orl.', 'Fictorvoice', 'myfictorvoicekey', 'acme-kayaks'])
    assert.ok(kinds('a.ts', text).some((k) => ['person', 'client', 'supplier'].includes(k)), text);
  assert.deepEqual(kinds('a.ts', 'the whole Orlando story'), [], 'a short name inside a longer word is no name');
});

test('a file that is not committed yet is read too, and an ignored one is not', () => {
  const { at, put } = repository(); put({ 'new.md': 'Acme Kayaks\n', 'own/notes.md': 'Acme Kayaks\n' });
  assert.deepEqual(found(at), ['new.md client']);
});

test('a word written in the notes of a picture is found, packed or not', () => {
  const { at, commit } = repository(); commit({ 'art/ship.png': noted('made with GlimmerBoard 3') });
  assert.deepEqual(found(at), ['art/ship.png word']);
  assert.deepEqual(kinds('a.png', png(chunk('tEXt', 'Author\0Zoé Bramblewick'))), ['person']);
  assert.deepEqual(kinds('a.png', png(chunk('iTXt', Buffer.concat([Buffer.from('XML\0\x01\0en\0\0'), deflateSync(Buffer.from('porthole-95'))])))), ['word']);
  assert.deepEqual(kinds('a.png', Buffer.concat([png(), Buffer.from('glimmerboard')])), ['word'], 'after the end of the picture');
  assert.deepEqual(kinds('a.jpg', jpeg('Exif\0\0 by Acme Kayaks')), ['client']);
  assert.deepEqual(kinds('a.jpg', jpeg('glimmerboard', 0xfe)), ['word']);
  assert.deepEqual(kinds('a.webp', riff('WEBP', 'XMP ', `<x>${MAIL}</x>`)), ['address']);
  assert.deepEqual(kinds('a.wav', riff('WAVE', 'LIST', 'INFOIART Fictorvoice')), ['supplier']);
});

test('the pixels of a picture and the samples of a sound are never read', () => {
  assert.deepEqual(kinds('a.png', png(chunk('IDAT', 'glimmerboard'))), []);
  assert.deepEqual(kinds('a.wav', riff('WAVE', 'data', 'glimmerboard')), []);
});

test('a photo that says where it was taken is found', () => {
  const place = Buffer.from('Exif\0\0II*\0\x08\0\0\0\x01\0\x25\x88\x04\0\x01\0\0\0\0\0\0\0', 'latin1');
  assert.deepEqual(kinds('a.jpg', jpeg(place)), ['note']);
});

test('a word in the name of a font is found', () => {
  assert.equal(written(woff2('Harbour System')).text.includes('Harbour System'), true);
  assert.deepEqual(kinds('a.woff2', woff2('Glimmerboard Bold')), ['word']);
});

test('a file inside a ZIP is read, with its name', () => {
  assert.deepEqual(kinds('a.zip', zip('notes.txt', 'Acme Kayaks')), ['client']);
  assert.deepEqual(kinds('a.zip', zip('glimmerboard.txt', 'nothing')), ['word']);
});

test('a file that nobody can vouch for stops the scan', () => {
  assert.deepEqual(kinds('a.dat', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3]), ['unread']);
  assert.deepEqual(kinds('a.png', png().subarray(0, 30)), ['unread']);
});

test('a leak that was erased is still found in the old version, with its commit', () => {
  const { at, git, commit } = repository(), first = commit({ 'src/old.ts': `one\n${KEY}\n`, 'art/old.png': noted('glimmerboard') });
    git('rm', '-q', 'src/old.ts', 'art/old.png'); commit({ 'src/a.ts': 'export const a = 2;\n' });
  assert.deepEqual(found(at), ['old art/old.png word', 'old src/old.ts key']);
  const key = scan(at, list).found.find((h) => h.kind === 'key'); assert.equal(key.commit, first); assert.equal(key.line, 2);
});

test('an old name of a file is found, on a branch and in a merge too', () => {
  const { at, git, commit } = repository(); commit({ 'src/glimmerboard.ts': 'x\n' }); git('mv', 'src/glimmerboard.ts', 'src/c.ts'); commit({});
  git('checkout', '-q', '-b', 'side', 'HEAD~2'); commit({ 'side.md': 'side\n' }); git('checkout', '-q', 'main'); git('merge', '-q', '--no-ff', '--no-commit', 'side');
    commit({ 'side.md': 'Acme Kayaks\n' }, 'Both');
  commit({ 'side.md': 'side\n' });
  assert.deepEqual(found(at), ['old side.md client', 'old src/glimmerboard.ts word']);
});

test('the words, the author and the address of a commit are read, and those of a tag', () => {
  const { at, git, commit } = repository(), id = commit({}, 'For Acme Kayaks'); git('-c', 'user.name=Zoé Bramblewick', '-c', `user.email=${MAIL}`,
    'commit', '-q', '--allow-empty', '-m', 'Two'); const two = git('rev-parse', 'HEAD').slice(0, 12);
  git('tag', '-a', 'v1', '-m', 'glimmerboard');
  assert.deepEqual(found(at), [`commit ${id} client`, `commit ${two} address`, `commit ${two} person`, 'the branch or tag v1 word'].sort());
});

test('the notice and the history page may name others, the page once, and nobody of the private list', () => {
  const { at, commit } = repository(), text = 'No link with Glimmerboard.\n'; const page = 'workers/bbs/src/words/history.ts';
    commit({ NOTICE: text + text, [page]: `// ${text}` });
  assert.deepEqual(found(at), []);
  commit({ NOTICE: `${text}Acme Kayaks\n`, 'docs/other/NOTICE': text, [page]: `// ${text}// ${text}` });
  assert.deepEqual(found(at), ['NOTICE client', 'docs/other/NOTICE word', `${page} word`]);
});

test('an address of ours, a path of a computer and a mail are found, and the invented ones pass', () => {
  assert.deepEqual(kinds('a.md', 'https://board.harbour-lamps.net/'), ['address']);
  assert.deepEqual(kinds('a.md', MAIL), ['address']);
  assert.deepEqual(kinds('a.md', `C:/${'Users'}/zoe/board/`), ['path']);
  assert.deepEqual(kinds('a.md', 'ada@example.com ben@mail.example.test http://localhost:8787 http://127.0.0.1:8787 noreply@example.net 12+ada@users.noreply.github.com'), []);
});

test('a file that must never be there is refused by its name', () => {
  for (const name of ['.env', 'workers/bbs/.dev.vars', 'a.pem', 'desk/board.gbz', 'screenshot-1.png', 'art/a.psd']) assert.equal(judgeName(name, list).length, 1, name);
  for (const name of ['.env.example', 'src/environment.ts', 'art/board.png']) assert.deepEqual(judgeName(name, list), [], name);
});

test('a list that is missing, empty or without one of its kinds stops the scan', () => {
  assert.throws(() => listFrom(''), /no person/); assert.throws(() => listFrom(LIST.replace(/address:.*/, '')), /no address/); assert.throws(() => listFrom('Zoé'), /line 1/);
  const { at } = repository(), run = (...args) => { const r = spawnSync(process.execPath, [PROGRAM, '--at', at, ...args], { encoding: 'utf8' });
    return [r.status, r.stdout + r.stderr]; };
  assert.equal(run()[0], 1); assert.match(run('--private', scratch)[1], /private list is missing/); assert.equal(run('--private', scratch)[0], 1);
  mkdirSync(join(at, 'own/scan'), { recursive: true }); writeFileSync(join(at, 'own/scan/names.txt'), LIST); assert.match(run('--private', join(at,
    'own'))[1], /inside the repository/);
  mkdirSync(join(scratch, 'private/scan'), { recursive: true }); writeFileSync(join(scratch, 'private/scan/names.txt'), LIST);
    const [code, words] = run('--private', join(scratch, 'private')); assert.equal(code, 0, words); assert.match(words, /^clean: 0 found/);
  writeFileSync(join(at, 'b.ts'), KEY); assert.equal(run('--private', join(scratch, 'private'))[0], 1); assert.equal(run('--open')[0], 1);
});

test('the scan proves at each run that it still sees every line of the list', () => {
  assert.deepEqual(blind(list), []); assert.deepEqual(blind(openList()), []);
  assert.ok(blind({ ...list, inside: [], names: openList().names }).length > 5, 'a list that is not looked for is noticed');
});

test('the scan stops when it no longer sees what is planted', () => {
  assert.throws(() => scan(repository().at, { ...list, inside: [], names: openList().names }), /the scan is blind/);
});
