# follows: proof
"""The sign of the board in the five sets of icons: a lighthouse, a rock and one wave.

python -I tools/art/lighthouses.py            cuts the five drawings out of lighthouses.jpg and writes workers/bbs/art/icons/<set>/mark.png
python -I tools/art/lighthouses.py --check    changes nothing, and compares
"""
import sys
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from icons import HERE, SETS, SIDE, file, fit, pack, plain, read

CELL = (512, 576)


def cut(data, column, row):
    """The largest dark shape of a square of the sheet, with the ground that the drawing closes around itself."""
    x, y = column * CELL[0], row * CELL[1]
    part = data[y:y + CELL[1], x:x + CELL[0]]
    dark = (part.min(axis=2) < 155).astype(np.uint8)
    _, labels, stats, _ = cv.connectedComponentsWithStats(dark, 8)
    shape = (labels == 1 + stats[1:, cv.CC_STAT_AREA].argmax()).astype(np.uint8)
    lines, _ = cv.findContours(shape, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    shape = cv.drawContours(np.zeros_like(shape), lines, -1, 255, cv.FILLED)
    return plain(fit(Image.fromarray(np.dstack((part, shape))), SIDE, 92))


def main():
    data, other = np.asarray(Image.open(HERE / 'lighthouses.jpg').convert('RGB')), []
    for n, name in enumerate(SETS):
        made, path = cut(data, n % 3, n // 3), file(name, 'mark')
        if '--check' not in sys.argv:
            path.write_bytes(pack(made))
        if not np.array_equal(np.asarray(read(path)), np.asarray(made)):
            other.append(name)
    print(f'The sign of the board in {len(SETS)} sets. Different: {other or 0}')
    return bool(other)


if __name__ == '__main__':
    sys.exit(main())
