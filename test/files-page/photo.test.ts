// follows: proof, rule
// A photo leaves with its picture and nothing else, whatever way a camera or a program found to write in it.
import { expect, test } from 'vitest';
import { withoutPlace } from '../../workers/bbs/app/files/photo';
import { block, exif, gif, intoPng, jpeg, piece, png, tiff, webp, xmp } from './media.mjs';

const text = (b: Uint8Array): string => Array.from(b, (c) => String.fromCharCode(c)).join('');
const letters = (words: string): number[] => Array.from(words, (c) => c.charCodeAt(0));
const plain = (b: Uint8Array): Uint8Array<ArrayBuffer> => Uint8Array.from(b);
const FRAME = piece('VP8 ', [1, 2, 3]), HEAD = [0, 0, 0, 0, 3, 0, 0, 3, 0, 0];

test('no way of writing a place in a JPEG stays, and the picture is the same', () => {
  const bare = jpeg();
  const ways: Record<string, number[]> = {
    'the list of EXIF': exif(), 'a type of EXIF 3.0': exif({ datum: 129 }), 'the fields of XMP': xmp('<x exif:GPSLatitude="44,38.9N"/>'),
    'a drone': xmp('<x drone-dji:Latitude="44.6488"/>'), 'an address': xmp('<x photoshop:City="Halifax" Iptc4xmpCore:Location="Pier Street"/>'),
    'the city of IPTC': block(0xed, 'Photoshop 3.0\0008BIM\x04\x04\0\0\0\0\0\x0c\x1c\x02\x5a\0\x07Halifax'), 'a comment': block(0xfe, 'taken at Pier Street'),
    'a list of other photos': block(0xe2, 'MPF\0MM\0*'), 'a block that nobody knows': block(0xef, 'Pier Street'), 'a small picture': block(0xe0, 'JFXX\0\x10Pier Street'),
  };
  for (const [way, one] of Object.entries(ways)) expect(withoutPlace(jpeg(one)), way).toEqual({ bytes: bare, read: true });
  expect(withoutPlace(jpeg(...Object.values(ways)))).toEqual({ bytes: bare, read: true });
  // Between two scans too.
  const [start, end] = [bare.slice(0, -2), bare.slice(2)];
  expect(text(withoutPlace(Uint8Array.from([...start, ...block(0xfe, 'Pier Street'), ...end])).bytes)).toBe(text(Uint8Array.from([...start, ...end])));
});
test('the colours and the size of a point stay, and the small picture beside them goes', () => {
  const size = 'JFIF\0\x01\x02\x01\0\x48\0\x48', colours = [block(0xe2, 'ICC_PROFILE\0\x01\x01a profile'), block(0xee, 'Adobe\0\x64\0\0\0\0\x01')];
  const clean = jpeg(block(0xe0, `${size}\0\0`), ...colours);
  expect(withoutPlace(clean).bytes).toBe(clean);
  expect(withoutPlace(jpeg(block(0xe0, `${size}\x01\x01abc`), ...colours)).bytes).toEqual(clean);
});
test('a photo taken upright stays upright, with that one value', () => {
  const turned = [...letters('MM'), 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0], small = plain(png(8, 8)), head = piece('VP8X', [8, ...HEAD.slice(1)]);
  const all: [Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>][] = [
    [jpeg(exif({ turn: 6 })), jpeg([0xff, 0xe1, 0, 34, ...letters('Exif\0\0'), ...turned])],
    [plain(intoPng(small, ['eXIf', tiff({ turn: 6 })])), plain(intoPng(small, ['eXIf', turned]))],
    [webp(head, FRAME, piece('EXIF', tiff({ turn: 6 }))), webp(head, FRAME, piece('EXIF', turned))],
    [webp(head, FRAME, piece('EXIF', [...letters('Exif\0\0'), ...tiff({ turn: 6 })])), webp(head, FRAME, piece('EXIF', turned))],
  ];
  for (const [full, own] of all) { expect(withoutPlace(full)).toEqual({ bytes: own, read: true }); expect(withoutPlace(own).bytes).toBe(own); }
  expect(withoutPlace(jpeg(exif({ turn: 1 }))).bytes).toEqual(jpeg());
});
test('what follows the picture leaves: a second photo, or the film of a photo that moves', () => {
  for (const after of [jpeg(exif()), letters('\0\0\0\x18ftypmp42 Pier Street')]) expect(withoutPlace(Uint8Array.from([...jpeg(), ...after]))).toEqual({ bytes: jpeg(), read: true });
});
test('a PNG keeps its points and its colours', () => {
  const bare = plain(png(8, 8)), colours = plain(intoPng(bare, ['gAMA', [0, 0, 177, 143]]));
  const full = intoPng(colours, ['eXIf', tiff()], ['tEXt', letters('Comment\0Pier Street')], ['iTXt', letters('XML:com')], ['zTXt', [1]], ['tIME', [7, 207, 12, 25, 0, 0, 0]], ['piEr', [1]]);
  expect(withoutPlace(Uint8Array.from([...full, ...letters('Pier Street')]))).toEqual({ bytes: colours, read: true });
  expect(withoutPlace(colours).bytes).toBe(colours);
});
test('a WebP loses EXIF, XMP and what nobody knows, and its head says so', () => {
  const notes = [piece('EXIF', tiff()), piece('XMP ', letters('<x drone-dji:Latitude="44.6488"/>')), piece('PIER', [1])];
  const full = webp(piece('VP8X', [0x3c, ...HEAD.slice(1)]), piece('ICCP', [9]), FRAME, ...notes);
  expect(withoutPlace(full)).toEqual({ bytes: webp(piece('VP8X', [0x30, ...HEAD.slice(1)]), piece('ICCP', [9]), FRAME), read: true });
  const moving = (...more: number[][]): Uint8Array<ArrayBuffer> =>
    webp(piece('VP8X', [2, ...HEAD.slice(1)]), piece('ANIM', [0, 0, 0, 0, 0, 0]), piece('ANMF', [...Array<number>(16).fill(5), ...FRAME, ...more.flat()]));
  expect(withoutPlace(moving(...notes))).toEqual({ bytes: moving(), read: true });
  expect(withoutPlace(Uint8Array.from([...webp(FRAME), ...letters('Pier')])).bytes).toEqual(webp(FRAME));
});
test('a GIF still plays as often, and loses its comments and the blocks of programs', () => {
  const notes = [0x21, 0xfe, 4, ...letters('Pier'), 0, 0x21, 0xff, 11, ...letters('XMP DataXMP'), 4, ...letters('Pier'), 0];
  expect(withoutPlace(gif(notes))).toEqual({ bytes: gif(), read: true });
  expect(withoutPlace(gif()).bytes).toEqual(gif());
});
test('a file that is no photo stays itself', () => {
  for (const words of ['%PDF-1.4 Pier Street', 'PK\x03\x04', '\0\0\0\x18ftypmp42 Pier Street', 'RIFF\x04\0\0\0WAVE', '']) {
    const b = Uint8Array.from(letters(words));
    expect(withoutPlace(b)).toEqual({ bytes: b, read: true });
  }
});
test('a photo that cannot be followed leaves as it is, and the page hears it', () => {
  const lost = jpeg(exif());
  lost.set([0xff, 0xff], 4);
  const odd = webp(FRAME, piece('EXIF', tiff())), short = odd.slice(0, -9);
  for (const photo of [lost, jpeg(exif()).slice(0, 40), plain(intoPng(plain(png(8, 8)), ['eXIf', tiff()])).slice(0, 60), short, gif().slice(0, -4), Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])]) {
    const got = withoutPlace(photo);
    expect(got.read).toBe(false);
    expect(got.bytes).toBe(photo);
  }
});
