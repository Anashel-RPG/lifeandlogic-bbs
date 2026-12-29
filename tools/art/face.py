# follows: proof
"""The letters of the title bars, the menus and the buttons: our own face, « Harbour System », drawn point by point for this board.

python -I tools/art/face.py                     writes workers/bbs/art/font/harbour-system.woff2 (needs fontTools and brotli)
python -I tools/art/face.py --check             changes nothing, and says whether the file is what this page draws
python -I tools/art/face.py --check old.woff2   also compares each letter of an earlier file: its outline, its width, the height of the line

A letter is a list of rows, from the top, each one a number in base 16 whose bits are the points. The grid is 14 rows: 11 above the
line of the letters and 3 under. Row 0 is the top of a capital. No font file is opened to draw: every shape is in this page.
The looped square of the command key is left out on purpose: the menus show it in the letters of the computer, as they did before.
"""
import io
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

OUT = Path(__file__).resolve().parents[2] / 'workers' / 'bbs' / 'art' / 'font' / 'harbour-system.woff2'

# The first letters, two digits for each row. The board's titles and menus were compared point by point with these: they never change.
FIRST = """
A 1c3663637f63636363
B 3e3333333e3333333e
C 1f303030303030301f
D 3c363333333333363c
E 3f3030303e3030303f
F 3f3030303e30303030
G 1f303030373333331f
H 333333333f33333333
I 030303030303030303
J 03030303030303130e
K 3133363c383c363331
L 30303030303030303f
M 636377777f6b636363
N 636373736b67676363
O 1e333333333333331e
P 3e3333333e30303030
Q 1e333333333333361c0603
R 3e3333333e3c363331
S 1f3030301e0303033e
T 3f0c0c0c0c0c0c0c0c
U 33333333333333331e
V 636363636336361c08
W 636363636b7f777763
X 6363361c081c366363
Y 3333331e0c0c0c0c0c
Z 3f0303060c1830303f
a 0000001e031f33331f
b 3030303e333333333e
c 0000000f181818180f
d 0303031f333333331f
e 0000001e333f30301f
f 070c0c1e0c0c0c0c0c
g 0000001f333333331f03031e
h 3030303e3333333333
i 030300030303030303
j 03030003030303030303030e
k 181818191a1c1c1a19
l 030303030303030303
m 000000fedbdbdbdbdb
n 0000003e3333333333
o 0000001e333333331e
p 0000003e333333333e303030
q 0000001f333333331f030303
r 0000000f0c0c0c0c0c
s 0000000f180e01031e
t 000c0c1f0c0c0c0c07
u 00000033333333331f
v 0000003333331e1e0c
w 00000063636b6b7f36
x 000000331e0c0c1e33
y 00000033333333331f03031e
z 0000001f03060c181f
0 1e333333333333331e
1 040c1c0c0c0c0c0c1e
2 1e330303060c18303f
3 3e0303031e0303033e
4 03070f1b333f030303
5 3f3030303e0303033e
6 1e3030303e3333331e
7 3f030306060c0c1818
8 1e3333331e3333331e
9 1e3333331f0303031e
: 000003030000000303
. 000000000000000303
, 0000000000000003030102
' 030302
’ 03030102
‘ 01020303
! 030303030303000303
? 1e3303060c0c000c0c
- 000000001f
• 0000000e1f1f1f0e
· 000000000303
/ 01010302060c081810
( 0306060c0c0c0c060603
) 0c06060303030306060c
& 1c3636361c3a6b663b
"""

# The rest, rows cut by « / ». « 3: » says that the first row is row 3.
MORE = r"""
" 0:1b/1b/12
# 0:36/36/7f/36/36/36/7f/36/36
$ 0:c/1e/33/30/1e/3/33/1e/c
% 0:c6/cc/c/18/18/18/30/33/63
* 0:4/15/e/15/4
+ 2:c/c/3f/c/c
; 2:3/3/0/0/0/3/3/1/2
< 1:3/6/c/18/c/6/3
= 3:3f/0/3f
> 1:18/c/6/3/6/c/18
@ 0:3c/42/9d/a5/a5/a5/9e/40/3c
[ 0:7/6/6/6/6/6/6/6/6/6/7
\ 0:10/10/8/c/6/2/3/1
] 0:7/3/3/3/3/3/3/3/3/3/7
^ 0:c/1e/33
_ 10:7f
` 0:6/3
{ 0:7/c/c/c/18/c/c/c/7
| 0:3/3/3/3/3/3/3/3/3/3/3
} 0:1c/6/6/6/3/6/6/6/1c
~ 4:3b/6e
¡ 0:3/3/0/3/3/3/3/3/3
¿ 0:c/0/c/c/18/30/33/33/1e
£ 0:e/1b/18/18/3e/18/18/18/3f
€ 0:f/18/30/3e/30/3e/30/18/f
§ 0:1e/30/3c/36/1b/f/3/3/1e
© 0:7c/82/139/141/141/141/139/82/7c
® 0:7c/82/171/149/171/151/149/82/7c
™ 0:1d1/9b/95/91
° 0:6/9/9/6
± 2:c/c/3f/c/c/0/3f
× 3:33/1e/c/1e/33
÷ 2:c/0/3f/0/c
« 3:1b/36/6c/36/1b
» 3:6c/36/1b/36/6c
‹ 3:3/6/c/6/3
› 3:c/6/3/6/c
“ 0:9/12/1b/1b
” 0:1b/1b/9/12
‚ 7:3/3/1/2
„ 7:1b/1b/9/12
‑ 4:1f
− 4:3f
– 4:7f
— 4:fff
Æ 0:7f/f0/1b0/1b0/1fe/330/330/330/33f
Œ 0:1ff/330/330/330/33e/330/330/330/1ff
Ø 0:1e/33/37/37/3f/3b/3b/33/1e
ß 0:1e/33/33/36/33/33/33/33/36
æ 3:1fe/33/1ff/330/330/1ff
œ 3:1fe/333/33f/330/330/1ff
ø 3:1e/37/37/3b/3b/1e
← 2:10/30/7f/30/10
→ 2:4/6/7f/6/4
↑ 0:c/1e/3f/c/c/c/c/c/c
↓ 0:c/c/c/c/c/c/3f/1e/c
⇧ 1:8/14/22/77/14/14/1c
✓ 1:1/3/6/8c/d8/70/20
▲ 2:8/1c/3e/7f
▼ 3:7f/3e/1c/8
▶ 1:8/c/e/f/e/c/8
◀ 1:1/3/7/f/7/3/1
"""
SAME = {'▴': '▲', '▾': '▼', '▸': '▶', '◂': '◀'}
SPACES = {' ': 400, '\u00a0': 400, '\u2009': 200, '\u202f': 200}

# Accents: how wide, then their rows. On a small letter they stand on rows 0 and 1.
# A capital loses one of its repeated rows and starts on row 1, so that its accent keeps an empty row under it and stays inside the line.
MARKS = {'acute': (3, [3, 6]), 'grave': (3, [6, 3]), 'hat': (4, [6, 9]), 'dots': (6, [0x33, 0x33]), 'wave': (6, [0x1b, 0x36]), 'ring': (4, [6, 9, 6])}
ACCENTS = {
    'acute': 'aá eé ií oó uú yý AÁ EÉ IÍ OÓ UÚ YÝ', 'grave': 'aà eè iì oò uù AÀ EÈ IÌ OÒ UÙ',
    'hat': 'aâ eê iî oô uû AÂ EÊ IÎ OÔ UÛ', 'dots': 'aä eë iï oö uü yÿ AÄ EË IÏ OÖ UÜ YŸ',
    'wave': 'aã nñ oõ AÃ NÑ OÕ', 'ring': 'aå AÅ',
}
CEDILLA = (4, [6, 3, 0xe])


def wide(rows):
    return max(rows.values(), default=0).bit_length()


def lay(rows, more, first, width):
    """Puts a mark over or under a letter, both in the middle of the wider one."""
    body = wide(rows)
    whole = max(body, width)
    left, over = (whole - body) // 2, (whole - width) // 2
    out = {y: bits << whole - body - left for y, bits in rows.items()}
    for i, bits in enumerate(more):
        out[first + i] = out.get(first + i, 0) | bits << whole - width - over
    return out


def shapes():
    made = {}
    for line in FIRST.strip().splitlines():
        letter, digits = line.split(' ', 1)
        made[letter] = dict(enumerate(bytes.fromhex(digits)))
    made['…'] = {7: 0b11011011, 8: 0b11011011}
    old = list(made)
    for line in MORE.strip().splitlines():
        letter, rest = line.split(' ', 1)
        first, rows = rest.split(':')
        assert letter not in made, letter
        made[letter] = {int(first) + i: int(row, 16) for i, row in enumerate(rows.split('/'))}
    for new, letter in SAME.items():
        made[new] = made[letter]
    for mark, pairs in ACCENTS.items():
        width, rows = MARKS[mark]
        for letter, new in pairs.split():
            body = dict(made[letter])
            if letter == 'i':
                body = {y: bits for y, bits in body.items() if y > 2}
            if letter.isupper():
                twice = next(y for y in range(1, 8) if body[y] == body[y + 1])
                body = {(y if y > twice else y + 1): bits for y, bits in body.items() if y != twice}
            made[new] = lay(body, rows, 2 - len(rows) if letter.islower() else max(-2, -len(rows)), width)
    for letter, new in ('cç', 'CÇ'):
        made[new] = lay(made[letter], CEDILLA[1], 9, CEDILLA[0])
    return made, old


def outline(rows):
    pen, width = TTGlyphPen(None), wide(rows)
    for y in sorted(rows):
        bits, x = f'{rows[y]:0{width}b}' if width else '', 0
        while x < width:
            if bits[x] == '0':
                x += 1
                continue
            start = x
            while x < width and bits[x] == '1':
                x += 1
            low = 100 * (8 - y)
            pen.moveTo((100 * start, low))
            for point in ((100 * start, low + 100), (100 * x, low + 100), (100 * x, low)):
                pen.lineTo(point)
            pen.closePath()
    return pen.glyph()


def build_to(out):
    made, _ = shapes()
    letters = {**{c: made[c] for c in made}, **{c: {} for c in SPACES}}
    name = {c: 'uni%04X' % ord(c) for c in letters}
    assert all(-2 <= y <= 11 for rows in letters.values() for y, bits in rows.items() if bits), 'a letter leaves the line'
    build = FontBuilder(1400, isTTF=True)
    build.setupGlyphOrder(['.notdef', *name.values()])
    build.setupCharacterMap({ord(c): n for c, n in name.items()})
    build.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), **{name[c]: outline(rows) for c, rows in letters.items()}})
    build.setupHorizontalMetrics({'.notdef': (500, 0), **{name[c]: (SPACES.get(c) or (wide(rows) + 1) * 100, 0) for c, rows in letters.items()}})
    build.setupHorizontalHeader(ascent=1100, descent=-300)
    build.setupNameTable({'familyName': 'Harbour System', 'styleName': 'Regular', 'uniqueFontIdentifier': 'HarbourSystem-1', 'fullName': 'Harbour System', 'psName': 'HarbourSystem'})
    build.setupOS2(sTypoAscender=1100, sTypoDescender=-300, usWinAscent=1100, usWinDescent=300, fsType=0)
    build.setupPost()
    build.font['head'].created = build.font['head'].modified = 3881001600
    build.font.recalcTimestamp = False
    build.font.flavor = 'woff2'
    build.save(out)


def lines_of(font):
    head, sizes = font['hhea'], font['OS/2']
    return [head.ascent, head.descent, head.lineGap, sizes.sTypoAscender, sizes.sTypoDescender, sizes.sTypoLineGap, sizes.usWinAscent, sizes.usWinDescent, font['head'].unitsPerEm]


def drawn(font, name):
    points, ends, _ = font['glyf'][name].getCoordinates(font['glyf'])
    return list(points), list(ends), font['hmtx'][name]


def check(old):
    """Draws again in memory, compares with the file, then with the earlier file when there is one. Gives the number of faults."""
    again = io.BytesIO()
    build_to(again)
    same = again.getvalue() == OUT.read_bytes()
    now = TTFont(OUT)
    has = now.getBestCmap()
    asked = set(map(chr, range(32, 127))) | set('àâäæçéèêëîïôöœùûüÿÀÂÄÆÇÉÈÊËÎÏÔÖŒÙÛÜŸ«»‹›“”‘’…–—€©•·←→↑↓\u00a0\u202f')
    missing = sorted(c for c in asked if ord(c) not in has)
    print(f'{len(has)} characters. The file is what this page draws: {same}. Missing for English and French: {missing}. Embedding flag: {now["OS/2"].fsType}')
    print('Names in the file:', ', '.join(sorted({str(n) for n in now['name'].names})))
    faults = (not same) + len(missing) + (now['OS/2'].fsType != 0)
    if old:
        before = TTFont(old)
        was = before.getBestCmap()
        changed = [chr(c) for c in was if c not in has or drawn(before, was[c]) != drawn(now, has[c])]
        lines = lines_of(before) == lines_of(now)
        print(f'{len(was)} letters of the earlier file. Different: {changed}. Same line: {lines}')
        faults += len(changed) + (not lines)
    return faults


def main():
    if '--check' in sys.argv:
        return min(1, check(next((a for a in sys.argv[1:] if a != '--check'), None)))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    build_to(OUT)
    print(f'{OUT.name}, {OUT.stat().st_size} bytes')
    return 0


if __name__ == '__main__':
    sys.exit(main())
