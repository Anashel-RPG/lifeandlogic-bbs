# follows: proof
"""The proof of where the drawn icons come from: it cuts them again out of the sheets that an image model drew for us,
and compares each point with the file that we publish. The sheets are not in this repository.

python -I tools/art/origin.py <folder of the sheets>             compares, and says how many are the same
python -I tools/art/origin.py <folder of the sheets> --write     writes the pictures again
A square whose role is null holds an old drawing that we do not publish.
The first pictures of each set, 59 in all, were cut in another way: node tools/art/origin-first.mjs <folder of the sheets>
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from icons import HERE, SIDE, file, fit, pack, plain, read


def soda_screen(cell):
    """The model had put the sign of a computer maker on this screen. In its place: a pink sun over a wave, drawn here."""
    a = np.asarray(cell).copy()
    ground = np.median(a[60:66, 60:128].reshape(-1, 3), axis=0)
    a[66:112, 72:114] = ground
    big = Image.fromarray(a).resize((768, 768), Image.Resampling.NEAREST)
    d = ImageDraw.Draw(big)
    d.ellipse((318, 290, 442, 414), fill=(255, 47, 122), outline=(12, 12, 16), width=11)
    d.ellipse((345, 312, 372, 332), fill=(255, 200, 220))
    wave = [(270 + i, 392 + 13 * np.sin(i / 17)) for i in range(0, 221, 4)]
    d.polygon([*wave, (490, 440), (270, 440)], fill=tuple(int(v) for v in ground))
    for down in (0, 34):
        d.line([(x, y + down) for x, y in wave], fill=(12, 12, 16), width=24, joint='curve')
        d.line([(x, y + down) for x, y in wave], fill=(20, 205, 200), width=11, joint='curve')
    small = np.asarray(big.resize((192, 192), Image.Resampling.LANCZOS))
    a[56:120, 60:130] = small[56:120, 60:130]
    return Image.fromarray(a)


def violet_tile(cell):
    """Four tiles in red, green, blue and yellow look like the sign of a software maker. The red one becomes violet."""
    a = np.asarray(cell).astype(np.float32)
    part = a[88:120, 94:132].copy()
    red = part[..., 0:1] - part[..., 1:2] > 12
    r, g, b = part[..., 0], part[..., 1], part[..., 2]
    part = np.where(red, np.stack([r * .56 + g * .1, g * .9 + r * .13, r * .84 + b * .16], axis=-1), part)
    a[88:120, 94:132] = part
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def three_alike(cell):
    """Three round buttons in red, yellow and green look like the window of a computer maker. All three become the yellow one."""
    a = np.asarray(cell).copy()
    r, g, b = (a[36:76, 24:104, i].astype(int) for i in range(3))
    masks = (r - g > 90) & (r - b > 90), (r - b > 90) & (g - b > 90), (g - r > 50) & (g - b > 50)
    red, yellow, green = ([round(v) for v in np.argwhere(m).mean(axis=0) + (36, 24)] for m in masks)
    ys, xs = np.mgrid[-11:12, -11:12]
    disc = ys ** 2 + xs ** 2 <= 10.2 ** 2
    ys, xs = ys[disc], xs[disc]
    for y, x in (red, green):
        a[y + ys, x + xs] = np.asarray(cell)[yellow[0] + ys, yellow[1] + xs]
    return Image.fromarray(a)


def wide_bodies(drawing):
    """The two computers had the front of a known one. The strip with the badge and the slot goes, and the body becomes wider than high."""
    a = np.asarray(drawing)
    top = []
    for left in (0, 107):
        body = a[:86, left:left + 76]
        body = np.concatenate((body[:62], body[77:]))
        middle = Image.fromarray(body[:, 38:54]).resize((27, 71), Image.Resampling.BICUBIC)
        top.append(np.concatenate((body[:, :38], np.asarray(middle), body[:, 54:]), axis=1))
    made = np.zeros((a.shape[0] - 15, a.shape[1], 4), np.uint8)
    made[71:] = a[86:]
    made[:71, :87], made[:71, a.shape[1] - 87:] = top
    return Image.fromarray(made)


def plain_flag(drawing):
    """The flag of a country becomes a blue flag with nothing on it."""
    a = np.asarray(drawing).copy()
    cloth = np.zeros(a.shape[:2], np.uint8)
    cloth[20:56, 131:] = a[20:56, 131:, 3] > 0
    inside = cv.erode(cloth, np.ones((3, 3), np.uint8), borderType=cv.BORDER_CONSTANT, borderValue=0) > 0
    a[(cloth > 0) & ~inside, :3] = (14, 14, 26)
    for y, x in np.argwhere(inside):
        first = np.argwhere(cloth[:, x])[0, 0]
        light = .86 + .2 * np.cos((x - 137) / 4.6) - .012 * (y - first)
        a[y, x, :3] = np.clip(np.array((38, 112, 240)) * light + (60 if y - first < 3 else 0), 0, 255)
    return Image.fromarray(a)


# On the square of the sheet, before the cut.
REPAIRS = {
    ('sodapop', 'computer'): soda_screen,
    ('workshop', 'application'): lambda cell: violet_tile(three_alike(cell)),
    ('enamel', 'application'): three_alike,
    ('commands', 'application'): three_alike,
}
# On the drawing alone, after the cut.
REDRAWN = {('sodapop', 'gateway'): wide_bodies, ('enamel', 'school'): plain_flag}
# A speck stood beside the drawing. Only the largest dark shape is cut.
ALONE = {('enamel', 'info')}
# A speck stood above the drawing. It goes from the finished icon, which keeps the size that the first screens were compared with.
ABOVE = {('workshop', 'user'): 10}


def cells(sheet, folder):
    """Each group of dark points belongs to the square that holds its middle. The drawing is that group, filled."""
    found = sorted(folder.glob(sheet['sheet'] + '-*.jpg'))
    assert len(found) == 1, (sheet['sheet'], len(found))
    data = cv.imdecode(np.fromfile(found[0], np.uint8), cv.IMREAD_COLOR)
    dark = (data.min(axis=2) < 155).astype(np.uint8)
    _, labels, stats, _ = cv.connectedComponentsWithStats(dark, 8)
    parts, across = defaultdict(list), len(sheet['sets'])
    for i, (x, y, w, h, area) in enumerate(stats[1:], 1):
        if area >= 16:
            parts[int((y + h * .5) / 192) * across + int((x + w * .5) * across / 1536)].append(i)
    rgb = cv.cvtColor(data, cv.COLOR_BGR2RGB)
    for n, role in enumerate(sheet['roles']):
        name = sheet['sets'][n % across]
        if name is None or role is None:
            continue
        chosen, colours = parts[n], rgb
        if (name, role) in REPAIRS:
            left, top = n % 8 * 192, n // 8 * 192
            colours = rgb.copy()
            colours[top:top + 192, left:left + 192] = REPAIRS[name, role](Image.fromarray(rgb[top:top + 192, left:left + 192]))
        if (name, role) in ALONE:
            chosen = [max(chosen, key=lambda i: stats[i, cv.CC_STAT_AREA])]
        x, y = stats[chosen, :2].min(axis=0)
        right, low = (stats[chosen, :2] + stats[chosen, 2:4]).max(axis=0)
        shape = np.isin(labels[y:low, x:right], chosen).astype(np.uint8)
        lines, _ = cv.findContours(shape, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
        shape = cv.drawContours(np.zeros_like(shape), lines, -1, 255, cv.FILLED)
        drawing = Image.fromarray(np.dstack((colours[y:low, x:right], shape)))
        if (name, role) in REDRAWN:
            drawing = REDRAWN[name, role](drawing)
        made = np.asarray(fit(drawing, SIDE, 92)).copy()
        made[:ABOVE.get((name, role), 0)] = 0
        yield name, role, plain(Image.fromarray(made))


def main():
    folder, write = Path(sys.argv[1]), '--write' in sys.argv
    cuts, same, other, done = json.loads((HERE / 'cuts.json').read_text(encoding='utf8')), defaultdict(int), [], set()
    first = {(s['set'], role) for s in cuts['first'] for role in s['boxes']}
    for sheet in cuts['dense']:
        for name, role, made in cells(sheet, folder):
            if (name, role) in first or (name, role) in done:
                continue
            done.add((name, role))
            path = file(name, role)
            if write:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(pack(made))
            if np.array_equal(np.asarray(read(path)), np.asarray(made)):
                same[name] += 1
            else:
                other.append(f'{name}/{role}')
    print('The same, point for point:', dict(same), 'Different:', other or 0)
    return bool(other)


if __name__ == '__main__':
    sys.exit(main())
