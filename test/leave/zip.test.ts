// follows: proof, simple
import { describe, expect, it } from 'vitest';
import { pageOf, TEXT } from '../../workers/bbs/src/leave/page';
import { crcOf, endOf, headOf, headSize, joined, pathFor, type Entry } from '../../workers/bbs/src/leave/zip';
import { listOf, unzip } from './play';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe('one ZIP made of pieces', () => {
  it('counts the sum that every program knows, whole or a piece at a time', () => {
    expect(crcOf(bytes('123456789'))).toBe(0xcbf43926);
    expect(crcOf(bytes('6789'), crcOf(bytes('12345')))).toBe(0xcbf43926);
    expect(crcOf(new Uint8Array())).toBe(0);
  });
  it('gives each file back, with its name in any language', () => {
    const at = Date.UTC(2026, 11, 25, 10, 30, 8), files = [['index.html', 'a page'], ['files/0001 été 한국.png', 'bytes'], ['files/0002 empty.txt', '']] as const;
    const entries = files.map(([path, text]) => ({ path, size: bytes(text).length, crc: crcOf(bytes(text)) }));
    const whole = joined([...files.flatMap(([, text], i) => [headOf(entries[i]!, at), bytes(text)]), ...endOf(entries, at)]);
    expect([...unzip(whole)].map(([name, file]) => [name, new TextDecoder().decode(file)])).toEqual(files.map((one) => [...one]));
    expect(headOf(entries[1]!, at)).toHaveLength(headSize(entries[1]!));
    // The sum that these same bytes always had: the large form changes nothing in a small copy.
    expect([whole.length, crcOf(whole)]).toEqual([375, 1016294274]);
  });
  it('writes names that every computer takes, and that leave no folder', () => {
    expect(pathFor(7, '../../a:b?.png')).toBe('files/0007 _.._a_b_.png');
    expect(pathFor(12, ' ... ')).toBe('files/0012 file');
    expect(pathFor(3, `${'x'.repeat(300)}.jpeg`)).toBe(`files/0003 ${'x'.repeat(80)}.jpeg`);
    expect(pathFor(3, 'gnp\u202e.exe')).toBe('files/0003 gnp_.exe');
  });
});

/** Reads the list alone, by the numbers: the bytes of the files were never made. */
const read = (entries: readonly Entry[]) => {
  const size = entries.reduce((sum, one) => sum + headSize(one) + one.size, 0), pieces = [...endOf(entries, 0)];
  return { pieces, start: size, ...listOf(joined(pieces), size) };
};
const FILM = 26_214_400;
describe('a ZIP past the numbers of the first form', () => {
  it('says where each film is, past 4 GB', () => {
    const films = Array.from({ length: 200 }, (_, i) => ({ path: pathFor(i + 1, 'film.mp4'), size: FILM, crc: i })), { rows, large, start } = read(films);
    let at = 0;
    expect(rows).toEqual(films.map((one) => { const row = { ...one, at }; at += headSize(one) + one.size; return row; }));
    expect([large, start > 2 ** 32]).toEqual([true, true]);
  });
  it('says the size of one file past 4 GB, in front of its bytes too', () => {
    const data = { path: 'data.json', size: 5_000_000_000, crc: 7 }, { rows } = read([data, { path: 'after.txt', size: 3, crc: 8 }]), head = headOf(data, 0), view = new DataView(head.buffer);
    expect(rows).toEqual([{ ...data, at: 0 }, { path: 'after.txt', size: 3, crc: 8, at: head.length + data.size }]);
    expect([view.getUint32(18, true), view.getUint32(22, true), view.getUint16(28, true)]).toEqual([0xffffffff, 0xffffffff, 20]);
    expect([view.getBigUint64(head.length - 16, true), view.getBigUint64(head.length - 8, true)]).toEqual([5_000_000_000n, 5_000_000_000n]);
    expect(head).toHaveLength(headSize(data));
  });
  it('counts more files than 65,535, and gives its list in pieces', () => {
    const many = (n: number): Entry[] => Array.from({ length: n }, (_, i) => ({ path: `files/${i}`, size: 1, crc: i }));
    for (const [n, large] of [[65_534, false], [65_535, true], [70_000, true]] as const) {
      const it = read(many(n));
      expect([it.rows.length, it.large, it.pieces.every((one) => one.length < 1_100_000)]).toEqual([n, large, true]);
    }
  });
});

describe('a page of the copy', () => {
  it('ends by its number or by its size, reads no further than one row more, and never stops at a long row', () => {
    let given = 0;
    const rows = function* (sizes: readonly number[]): Generator<number> { for (const one of sizes) { given++; yield one; } },
      page = (sizes: readonly number[], most = 100) => pageOf(rows(sizes), most, (n) => n);
    expect(page([1, 2, 3])).toEqual({ rows: [1, 2, 3], more: false });
    expect(page([1, 2, 3], 2)).toEqual({ rows: [1, 2], more: true });
    given = 0;
    expect(page(Array.from({ length: 100 }, () => TEXT / 5))).toEqual({ rows: Array.from({ length: 5 }, () => TEXT / 5), more: true });
    expect(given).toBe(6);
    expect(page([TEXT * 3, 1])).toEqual({ rows: [TEXT * 3], more: true });
  });
});
