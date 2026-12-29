# follows: proof
"""Each set has 134 drawings and 200 more icons made by adding a small badge to a large drawing.

python -I tools/art/icons.py            makes the badges again, and the typed list
python -I tools/art/icons.py --check    changes nothing, and says which picture is not what its two parts give
"""
import io
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
ART = HERE.parents[1] / 'workers' / 'bbs' / 'art'
SETS = ['workshop', 'enamel', 'deepspace', 'sodapop', 'commands']
SIDE = 96


def roles():
    return json.loads((HERE / 'roles.json').read_text(encoding='utf8'))


def read(path):
    return Image.open(path).convert('RGBA')


def plain(image):
    """The colour under a transparent point is never seen: it is written as zero, so that equal pictures have equal bytes."""
    a = np.asarray(image).copy()
    a[a[..., 3] == 0] = 0
    return Image.fromarray(a)


def pack(image):
    out = io.BytesIO()
    # PNG: Chrome draws lossless WebP one level away from it, and the pictures must stay exact.
    plain(image).save(out, 'PNG', optimize=True)
    assert np.array_equal(np.asarray(Image.open(io.BytesIO(out.getvalue())).convert('RGBA')), np.asarray(plain(image)))
    return out.getvalue()


# This drawing lost a speck that stood above it. In a joined icon it keeps the place and the size that the first screens were compared with.
BOXES = {('workshop', 'user'): (23, 2, 73, 94)}
# One joined icon keeps the trace of that speck, a small pale square, because the first screens are compared with it point for point. These are the points of the speck.
KEEPS = {('workshop', 'chat-tool')}
SPECK = {
    (45, 2): (170, 170, 170, 3), (46, 2): (127, 127, 127, 8), (48, 2): (146, 150, 157, 110), (49, 2): (140, 143, 154, 71), (51, 2): (127, 127, 127, 2),
    (44, 3): (0, 0, 0, 1), (45, 3): (153, 153, 153, 5), (46, 3): (143, 149, 158, 162), (47, 3): (147, 154, 167, 119), (48, 3): (151, 157, 170, 94), (49, 3): (147, 152, 163, 212),
    (50, 3): (127, 127, 191, 4), (51, 3): (255, 255, 255, 1),
    (44, 4): (255, 255, 255, 1), (46, 4): (153, 153, 167, 35), (47, 4): (148, 154, 171, 43), (48, 4): (158, 165, 172, 37), (49, 4): (146, 154, 170, 33), (50, 4): (127, 170, 170, 6),
    (46, 6): (255, 255, 255, 1), (47, 6): (255, 255, 255, 1), (48, 6): (255, 255, 255, 1), (49, 6): (127, 127, 127, 2),
}


def fit(image, size, edge=None, box=None):
    """The drawing without its empty border, at the largest size that fits, in the middle of a transparent square."""
    data = image.crop(box or image.getbbox())
    by = (edge or size) / max(data.size)
    w, h = (max(1, round(v * by)) for v in data.size)
    square = Image.new('RGBA', (size, size))
    square.alpha_composite(data.resize((w, h), Image.Resampling.LANCZOS), ((size - w) // 2, (size - h) // 2))
    return square


def badge(large, small, boxes=(None, None)):
    """The large picture at 81 %, the small one at 48 % in the lower right corner, with a white line around it."""
    made = Image.new('RGBA', (SIDE, SIDE))
    made.alpha_composite(fit(large, round(SIDE * .81), box=boxes[0]), (1, 1))
    small = fit(small, round(SIDE * .48), box=boxes[1])
    over = Image.new('RGBA', (SIDE, SIDE))
    at = SIDE - small.width - 1
    over.alpha_composite(small, (at, at))
    line = Image.new('RGBA', (SIDE, SIDE), 'white')
    line.putalpha(over.getchannel('A').filter(ImageFilter.MaxFilter(5)))
    made.alpha_composite(line)
    made.alpha_composite(over)
    return made


def speckled(image):
    """The drawing as it was before it lost its speck."""
    whole = image.copy()
    for at, colour in SPECK.items():
        whole.putpixel(at, colour)
    return whole


def file(name, role):
    return ART / 'icons' / name / f'{role}.png'


def one(job):
    name, role, parts, check = job
    path = file(name, role)
    large, small = (read(file(name, p)) for p in parts)
    made = plain(badge(large, speckled(small) if (name, role) in KEEPS else small, [BOXES.get((name, p)) for p in parts]))
    same = path.exists() and np.array_equal(np.asarray(read(path)), np.asarray(made))
    if not same and not check:
        path.write_bytes(pack(made))
    return None if same else f'{name}/{role}'


def lists():
    known = roles()
    line = lambda r: '  ' + json.dumps({k: r[k] for k in ('key', 'label', 'group')}, ensure_ascii=False).replace("'", "\\'").replace('"', "'")
    text = ("// follows: proof\n// The pictures a person may choose for a Desktop object, in the order of the choice of icons.\n"
            "// Written by tools/art/icons.py from tools/art/roles.json.\n"
            "export interface Role { readonly key: string; readonly label: string; readonly group: string }\n"
            "export const ROLES: readonly Role[] = [\n" + ',\n'.join(map(line, known)) + ',\n];\n')
    for k in ('key', 'label', 'group'):
        text = text.replace(f"'{k}': ", f'{k}: ')
    return {ART / 'roles.ts': text}


def main():
    check = '--check' in sys.argv
    known = roles()
    assert len({r['key'] for r in known}) == len(known) == 334
    assert sum('parts' in r for r in known) == 200
    for name in SETS:
        missing = [r['key'] for r in known if 'parts' not in r and not file(name, r['key']).exists()]
        assert not missing, (name, missing)
    jobs = [(name, r['key'], r['parts'], check) for name in SETS for r in known if 'parts' in r]
    with ProcessPoolExecutor(6) as pool:
        changed = [c for c in pool.map(one, jobs, chunksize=20) if c]
    for path, text in lists().items():
        if not path.exists() or path.read_text(encoding='utf8') != text:
            changed.append(path.name)
            if not check:
                path.write_text(text, encoding='utf8', newline='\n')
    print(f'{len(jobs)} badges, {len(known)} roles. {"Different" if check else "Written"}: {len(changed)}', *changed[:20])
    return bool(check and changed)


if __name__ == '__main__':
    sys.exit(main())
