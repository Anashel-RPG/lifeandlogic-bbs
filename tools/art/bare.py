# follows: proof
"""Takes out of a JPEG all that is written beside the picture: the notes, the comments and any signed record. No point changes.

python -I tools/art/bare.py picture.jpg …
"""
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def bare(data):
    """Drops the segments E0 to EF (notes of programs) and FE (comments). The tables and the points stay as they are, byte for byte."""
    assert data[:2] == b'\xff\xd8', 'this is not a JPEG'
    out, at = bytearray(data[:2]), 2
    while data[at + 1] != 0xDA:
        assert data[at] == 0xFF, 'a broken segment'
        end = at + 2 + int.from_bytes(data[at + 2:at + 4], 'big')
        if not (0xE0 <= data[at + 1] <= 0xEF or data[at + 1] == 0xFE):
            out += data[at:end]
        at = end
    end = data.rindex(b'\xff\xd9') + 2
    return bytes(out + data[at:end])


def main():
    for name in sys.argv[1:]:
        path = Path(name)
        before = path.read_bytes()
        after = bare(before)
        old, new = (np.asarray(Image.open(io.BytesIO(b)).convert('RGB')) for b in (before, after))
        assert np.array_equal(old, new), f'{name}: the points would change'
        path.write_bytes(after)
        print(f'{path.name}: {len(before) - len(after)} bytes of notes taken out, {len(after)} left, the same points')


if __name__ == '__main__':
    sys.exit(main())
