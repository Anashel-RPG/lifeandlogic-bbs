// follows: proof, rule
// What an upload still has to send, when Send waits, and what a viewer accepts to open.
import { dress } from '#hub-core/page/headers';
import { expect, test } from 'vitest';
import { givenOf, hangsAt, isOurs, localKind, reportOf, seenOf, toldBy, wordsIn } from '../../workers/bbs/app/files/door';
import { arrivedOf, chosenAgain, cutOf, heldBy, missingOf, sameFile, waitOf } from '../../workers/bbs/app/files/parts';
import { bare } from '../../workers/bbs/app/files/words';

const up = (have: readonly number[], size = 25) => ({ id: 'f1', name: 'a.zip', size, part: 10, have, state: 'open' as const });
test('only the parts that are missing go, and each byte goes once', () => {
  expect(missingOf(up([]))).toEqual([1, 2, 3]);
  expect(missingOf(up([1, 3]))).toEqual([2]);
  expect([1, 2, 3].map((n) => cutOf(n, 25, 10))).toEqual([[0, 10], [10, 20], [20, 25]]);
  expect(arrivedOf(up([1, 3]))).toBe(15);
  expect(arrivedOf(up([]))).toBe(0);
});
test('the waits grow, then stay', () => { expect([1, 2, 3, 4, 40].map(waitOf)).toEqual([1_000, 3_000, 10_000, 30_000, 30_000]); });
test('Send waits for a file on its way or lost, and a refused file holds nothing', () => {
  const states: Record<string, 'going' | 'paused' | 'ready' | 'refused' | 'lost'> = { a: 'ready', b: 'going', c: 'refused', d: 'paused', e: 'lost' }, of = (id: string) => states[id]!;
  expect(heldBy(['a', 'c'], of)).toEqual({ ids: ['a'], waiting: false });
  for (const one of ['b', 'd', 'e']) expect(heldBy(['a', one], of)).toEqual({ ids: ['a', one], waiting: true });
});
test('a file chosen again must be the same one', () => {
  expect(sameFile({ name: 'a.zip', size: 5 }, { name: 'a.zip', size: 5 })).toBe(true);
  expect(sameFile({ name: 'a.zip', size: 5 }, { name: 'a.zip', size: 6 })).toBe(false);
});
test('another file changes nothing, and its row says so', () => {
  const was = { name: 'pier.jpg', size: 12 };
  expect(chosenAgain(was, { name: 'pier.jpg', size: 12 }, 'another one')).toEqual({ state: 'going', why: '' });
  expect(chosenAgain(was, { name: 'pier.jpg', size: 13 }, 'another one')).toEqual({ state: 'lost', why: 'another one' });
});
test('a viewer opens our doors only', () => {
  expect(hangsAt('/files/c/c-files/12/f1')).toEqual({ in: 'conference', conference: 'c-files', n: '12' });
  expect(hangsAt('/files/mail/l1/f1')).toEqual({ in: 'mail', letter: 'l1' });
  expect(hangsAt('/files/people/p1/f1')).toEqual({ in: 'person' });
  expect(hangsAt('/files/drafts/mine/f1')).toEqual({ in: 'draft' });
  for (const no of ['', '/files/c/c-files/f1', '/files/mail/l1/2/f1', '//example.com/files/mail/l1/f1',
    'https://example.com/files/mail/l1/f1', '/files/mail/l1/f1?x=1', '/files/mail/../x', '/api/desk']) {
    expect(hangsAt(no)).toBe(null);
  }
});
test('what a window kept is read again before it opens', () => {
  const ref = { id: 'f1', name: 'light.png', size: 12, type: 'png' as const, path: '/files/mail/l1/f1', print: '' }, given = givenOf(ref, ref.path);
  expect(seenOf(given)).toEqual({ id: 'f1', href: ref.path, name: 'light.png', size: 12, type: 'png', hangs: { in: 'mail', letter: 'l1' } });
  for (const [name, bad] of [['type', 'svg'], ['size', '-1'], ['href', 'https://example.com/x'], ['name', '']] as const) expect(seenOf({ ...given, [name]: bad })).toBe(null);
});
test('a viewer believes what the board gave it, and nothing that an address says', () => {
  const given = givenOf({ id: 'f1', name: 'light.png', size: 12, type: 'png', path: '/files/mail/l1/f1', print: '' }, '/files/mail/l1/f1');
  expect([given, { ...given }, JSON.parse(JSON.stringify(given)) as object].map(isOurs)).toEqual([true, false, false]);
});
test('the headers of a file say its name, its size and its type, and its place says its number', () => {
  const path = '/files/c/c-files/12/f1', hangs = hangsAt(path)!;
  const told = (name: string, headers: Record<string, string>): ReturnType<typeof toldBy> =>
    toldBy(dress(new Response('x', { headers: { 'content-type': 'image/png', ...headers } }), [{ path, kind: 'upload' }], path, { name }).headers, path, hangs);
  expect(told('Quai (été), l’île.png', { 'content-length': '1', 'content-range': 'bytes 0-0/2048' })).toEqual({ id: 'f1', href: path, name: 'Quai (été), l’île.png', size: 2048, type: 'png', hangs });
  // A file of one byte comes whole, with no range.
  expect(told('one.txt', { 'content-length': '1' })).toMatchObject({ name: 'one.txt', size: 1, type: 'txt' });
  expect(['a.jpeg', 'a.jpg', 'film.m4v', 'plan'].map((name) => told(name, {}).type)).toEqual(['jpeg', 'jpeg', 'mp4', null]);
});
test('a report names the post or the letter', () => {
  expect(reportOf({ id: 'f1', name: 'a', hangs: { in: 'conference', conference: 'c1', n: '4' } })).toEqual({ kind: 'file', file: 'f1', conference: 'c1', post: '4', name: 'a' });
  expect(reportOf({ id: 'f1', name: 'a', hangs: { in: 'mail', letter: 'l1' } })).toEqual({ kind: 'file', file: 'f1', letter: 'l1', name: 'a' });
  expect(reportOf({ id: 'f1', name: 'a', hangs: { in: 'draft' } })).toBe(null);
});
test('a file of this computer opens when a viewer shows its type', () => {
  expect(['image/png', 'video/webm', 'audio/ogg'].map(localKind)).toEqual(['picture', 'movie', 'sound']);
  expect(['', 'application/zip', 'text/html', 'image/svg+xml'].map(localKind)).toEqual([null, null, null, null]);
});
test('a text reads right, whatever computer wrote it, and a cut character is left out', () => {
  const utf8 = new TextEncoder().encode('Marée à six heures');
  expect(wordsIn(utf8)).toBe('Marée à six heures');
  expect(wordsIn(utf8.slice(0, 4))).toBe('Mar');
  expect(wordsIn(Uint8Array.from([0x4d, 0xe9, 0x74, 0xe9, 0x6f]))).toBe('Météo');
  expect(wordsIn(Uint8Array.from([0xff, 0xfe, 0xe9, 0, 0x21, 0]))).toBe('é!');
  expect(wordsIn(Uint8Array.from([0xfe, 0xff, 0, 0xe9]))).toBe('é');
});
test('a name makes a title', () => {
  expect(['Harbour-at-night.jpg', 'log_2026-12-16.txt', 'A well-known pier.png', '.txt', 'a.b.jpeg'].map(bare)).toEqual(['Harbour at night', 'log_2026-12-16', 'A well-known pier', '.txt', 'a.b']);
});
