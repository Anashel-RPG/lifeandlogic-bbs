# follows: proof
# Reduces the pictures of the documentation to 256 colours each, without written data.
#   python -I tools/art/docs/lighter.py
from pathlib import Path
from PIL import Image

for path in sorted((Path(__file__).resolve().parents[3] / 'docs').glob('**/pictures/*.png')):
    with Image.open(path) as picture:
        if picture.mode == 'P':
            continue
        light = picture.convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    before = path.stat().st_size
    light.save(path, optimize=True)
    print(f'{path.name}: {before // 1024} KB, now {path.stat().st_size // 1024} KB')
