# How to rebuild the art

These scripts rebuild the files in [the art folder](../../workers/bbs/art) from the original drawings. You need Python 3 with Pillow, NumPy, OpenCV, fontTools and brotli, and the Node packages of the project. [Where the art comes from](PROVENANCE.md) gives the history of each drawing.

## What is in `workers/bbs/art`

| Files | What they are |
|---|---|
| `icons/<set>/<role>.png` | 334 icons in each of five sets, 96 × 96 pixels. The sets are `workshop`, `enamel`, `deepspace`, `sodapop` and `commands` |
| `roles.ts` | The key, label and group of each icon, in the order of the icon chooser. A script makes it from `roles.json` |
| `font/harbour-system.woff2` | The font of the title bars and menus |
| `splash/harbour.jpg` | The harbour at night, 1536 × 1152 pixels, as the image model drew it. Its hidden data was removed |
| `splash/harbour.webp`, `splash/harbour-small.webp` | Two lighter copies for the page, 1536 and 768 pixels wide |
| `mark-16.png`, `mark-32.png`, `mark-192.png` | The board’s lighthouse, drawn pixel by pixel |
| `favicon.ico`, `apple-touch-icon.png`, `social.jpg`, `letter.jpg` | The icon of the browser tab, the icon on a phone, the picture that appears with a shared link and the one in the sign-in email |

## Build it again

Keep the original PNG files, `lighthouses.jpg`, `roles.json` and the JPEG of the harbour. Run these commands in order, from the main folder of the project.

| Command | What it does |
|---|---|
| `python -I tools/art/lighthouses.py` | Cuts out the five lighthouse icons |
| `python -I tools/art/icons.py` | Builds the 1,000 combined icons and `roles.ts` |
| `python -I tools/art/face.py` | Builds the Harbour System font |
| `python -I tools/art/pictures.py` | Draws the lighthouse and the browser icons, then makes the lighter harbour pictures, the picture for shared links and the one for emails |
| `node tools/art/check.mjs --write` | Records the new checksums. Look at your changes before you run it |

The other 665 drawings are in the repository as finished PNG files. The first 595 were cut from large sheets by `origin.py` and `origin-first.mjs`. Those sheets aren’t in the repository, so you can’t run these two scripts. The last 70 give each set eight bulletin board icons (`topic-*`) and six language room icons (`lang-*`).

## The pictures of the documentation

To rebuild the pictures in `docs/pictures`, you need Google Chrome and Pillow. Run these commands in order, then look at each picture.

| Command | What it does |
|---|---|
| `node tools/art/docs/screens.mjs` | Opens a practice board, visits it as three sample members and takes the screenshots. Add `--in fr` or `--in ko` for French or Korean |
| `node tools/art/docs/diagrams.mjs` | Draws each `figure` of `docs/diagrams.html`. To draw only one, add its `id`. `--words` prints the text to translate, and `--in fr` makes the French version. See [Translate the guides](../../docs/translating.md) |
| `python -I tools/art/docs/lighter.py` | Reduces each picture to 256 colours, which makes the files about three times smaller |

To change a drawing, edit `diagrams.html`. Some readers can’t tell the colours apart, so always add a word or a shape that says the same thing.

## Change something

- **An icon:** replace its file in the set, then run `icons.py`. It also rebuilds every icon that contains it.
- **A label:** edit `roles.json`, then run `icons.py`.
- **A new letter in the font:** add its rows to `MORE` in `face.py`. Don’t change the letters in `FIRST`, because the screens were compared with them pixel by pixel.
- **The opening picture:** replace `splash/harbour.jpg`. Run `python -I tools/art/bare.py workers/bbs/art/splash/harbour.jpg` to remove its hidden data, then `pictures.py` to make the copies. The picture has no text, because the page writes the name of the board over it.

## Check it

`node tools/art/check.mjs` compares the board’s art with the recorded checksums. It also checks the sizes, the hidden data, the five sets, the font and the combined icons. It ends with `PASS` or a list of faults. Its first lines list the other options.

If you give it an earlier font and an earlier set of icons, it also draws both in a hidden Chrome window and compares the screens.

## Why each icon is its own PNG file

We compared three ways to show an icon in Chrome.

- **Our PNG files** give the same pixels as the first PNG of the same drawing, at 48, 21 and 19 pixels, on two screen densities.
- **Lossless WebP files** are smaller, but Chrome draws some pixels with a slightly different colour.
- **One large sheet used as a background** gives the same pixels as separate files of the same format, at nine sizes from 13 to 48 pixels, on three screen densities.

A screen shows about twenty icons, or 350 KB as separate files. The browser keeps them for the next visit, so we chose separate files.
