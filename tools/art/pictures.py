# follows: proof
"""The board's mark, the small icons of the browser, the light copies of the splash, the picture shown when somebody shares a link, and the one of the sign-in letter.

python -I tools/art/pictures.py     needs Pillow, NumPy and fontTools. The scene is workers/bbs/art/splash/harbour.jpg, and it is never written again.
"""
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from face import shapes, wide

ART = Path(__file__).resolve().parents[2] / 'workers' / 'bbs' / 'art'
SCENE = ART / 'splash' / 'harbour.jpg'
# The copies say, in the usual words of picture files, that a trained model made the picture. The original has no written data.
MADE = ('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" '
        'xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" '
        'Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/%s"/></rdf:RDF></x:xmpmeta>')
MODEL, MIXED = (MADE % kind for kind in ('trainedAlgorithmicMedia', 'compositeWithTrainedAlgorithmicMedia'))
NIGHT, LINE, DEEP, SEA, FOAM = '#1c2f8f', '#0b0f2a', '#132068', '#1f8fb4', '#e8f6ff'
RED, IVORY, SHADE, LAMP, BEAM, ROCK = '#d4262c', '#fff6dc', '#c9c0b4', '#ffe14d', '#b3a552', '#30283a'


def mark(side, framed=True):
    """A lighthouse at night over one wave, on a grid of 32 points, or of 16 for the smallest size."""
    im = Image.new('RGBA', (side, side))
    d = ImageDraw.Draw(im)
    box = lambda x, y, a, b, c: d.rectangle((x, y, a, b), fill=c)
    if side == 16:
        box(1, 0, 14, 15, LINE), box(0, 1, 15, 14, LINE), box(1, 1, 14, 14, NIGHT), box(1, 11, 14, 14, DEEP)
        d.polygon([(8, 4), (1, 2), (1, 6)], fill=BEAM)
        box(8, 2, 11, 2, LINE), box(9, 1, 10, 1, LINE), box(8, 3, 11, 4, LAMP), box(8, 5, 11, 5, LINE)
        box(8, 6, 11, 7, IVORY), box(8, 8, 11, 9, RED), box(8, 10, 11, 11, IVORY), box(7, 12, 12, 12, ROCK)
        box(1, 13, 14, 14, SEA)
        for x in (1, 2, 5, 6, 9, 10, 13, 14):
            box(x, 12 if x % 4 == 1 else 13, x, 12 if x % 4 == 1 else 13, FOAM)
        return im
    if framed:
        box(2, 0, 29, 31, LINE), box(0, 2, 31, 29, LINE), box(1, 1, 30, 30, LINE), box(2, 1, 29, 30, NIGHT), box(1, 2, 30, 29, NIGHT)
        box(1, 17, 30, 29, DEEP), box(2, 30, 29, 30, DEEP)
    else:
        box(0, 0, 31, 31, NIGHT), box(0, 17, 31, 31, DEEP)
    d.polygon([(17, 8), (1, 4), (1, 12)], fill=BEAM)
    for x, y in ((5, 2), (27, 4), (12, 3), (28, 12), (6, 15)):
        box(x, y, x, y, FOAM)
    box(19, 2, 20, 3, LINE), box(17, 4, 22, 5, LINE), box(16, 6, 23, 10, LINE), box(17, 6, 22, 9, LAMP), box(19, 6, 20, 9, '#fffbe0'), box(15, 10, 24, 11, LINE)
    for y, (colour, dark) in zip(range(12, 25), [(IVORY, SHADE)] * 3 + [(RED, '#96161f')] * 3 + [(IVORY, SHADE)] * 3 + [(RED, '#96161f')] * 4):
        out = 1 if y > 17 else 0
        box(15 - out, y, 24 + out, y, LINE), box(16 - out, y, 23 + out, y, colour), box(22 + out, y, 23 + out, y, dark)
    box(11, 24, 28, 25, ROCK), box(9, 26, 30, 27, ROCK)
    if framed:
        box(1, 27, 30, 29, SEA), box(2, 30, 29, 30, SEA)
    else:
        box(0, 27, 31, 31, SEA)
    for x in range(1, 31) if framed else range(32):
        y = (26, 25, 25, 26, 27, 27)[x % 6]
        box(x, y, x, y, FOAM), box(x, y + 1, x, 28, SEA)
    return im


def write(text, by, colour, shadow, drop):
    """The name in our own letters, each point as a square of `by`."""
    made, _ = shapes()
    made[' '] = {}
    width = sum((wide(made[c]) + 1 if made[c] else 4) for c in text)
    grid, x = np.zeros((14, width), bool), 0
    for c in text:
        w = wide(made[c])
        for y, bits in made[c].items():
            for i in range(w):
                grid[y + 2, x + i] |= bool(bits >> w - 1 - i & 1)
        x += w + 1 if made[c] else 4
    flat = Image.fromarray(np.where(grid, 255, 0).astype(np.uint8)).resize((width * by, 14 * by), Image.Resampling.NEAREST)
    out = Image.new('RGBA', (flat.width + drop, flat.height + drop))
    for i in range(drop, 0, -1):
        out.paste(shadow, (i, i), flat)
    out.paste(colour, (0, 0), flat)
    return out


def social(scene):
    im = scene.resize((1200, 900), Image.Resampling.LANCZOS).crop((0, 42, 1200, 672))
    name, bbs = write('Life and Logic', 7, '#fff6dc', '#05082a', 8), write('BBS', 7, '#ffe14d', '#05082a', 8)
    im.paste(name, (70, 78), name)
    im.paste(bbs, (72, 180), bbs)
    return im


def letter(scene):
    """The sky, the moon and the lighthouse, above the wave: twice the width of the letter."""
    return scene.resize((1120, 840), Image.Resampling.LANCZOS).crop((0, 14, 1120, 494))


def main():
    big, small, scene = mark(32), mark(16), Image.open(SCENE).convert('RGB')
    grown = lambda side: big.resize((side, side), Image.Resampling.NEAREST)
    small.save(ART / 'mark-16.png', optimize=True)
    big.save(ART / 'mark-32.png', optimize=True)
    grown(192).save(ART / 'mark-192.png', optimize=True)
    # The telephone rounds the corners by itself: the square is full, with no frame, 6 points for 1.
    touch = mark(32, framed=False).resize((192, 192), Image.Resampling.NEAREST).crop((6, 6, 186, 186)).convert('RGB')
    touch.save(ART / 'apple-touch-icon.png', optimize=True)
    # Three sizes in one file, each one a PNG.
    parts = []
    for im in (small, big, small.resize((48, 48), Image.Resampling.NEAREST)):
        out = io.BytesIO()
        im.save(out, 'PNG', optimize=True)
        parts.append((im.width, out.getvalue()))
    at, head, body = 6 + 16 * len(parts), (0).to_bytes(2, 'little') + (1).to_bytes(2, 'little') + len(parts).to_bytes(2, 'little'), b''
    for side, data in parts:
        head += bytes((side, side, 0, 0, 1, 0, 32, 0)) + len(data).to_bytes(4, 'little') + (at + len(body)).to_bytes(4, 'little')
        body += data
    (ART / 'favicon.ico').write_bytes(head + body)
    scene.save(ART / 'splash' / 'harbour.webp', quality=84, method=6, xmp=MODEL.encode())
    scene.resize((768, 576), Image.Resampling.LANCZOS).save(ART / 'splash' / 'harbour-small.webp', quality=82, method=6, xmp=MODEL.encode())
    social(scene).save(ART / 'social.jpg', quality=88, optimize=True, xmp=MIXED.encode())
    letter(scene).save(ART / 'letter.jpg', quality=82, optimize=True, progressive=True, xmp=MODEL.encode())
    for path in sorted([*ART.glob('*.*'), *(ART / 'splash').glob('*')]):
        print(path.relative_to(ART).as_posix(), path.stat().st_size)


if __name__ == '__main__':
    sys.exit(main())
