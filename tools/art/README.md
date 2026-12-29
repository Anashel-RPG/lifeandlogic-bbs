# The pictures and the letters

These tools rebuild derived files in [the art folder](../../workers/bbs/art) from existing artwork. You need Python 3 with Pillow, NumPy, OpenCV, fontTools and brotli. You also need the Node packages of the project.
[The source record](PROVENANCE.md) says where each picture comes from.

## What is in `workers/bbs/art`

| Files | What they are |
|---|---|
| `icons/<set>/<role>.png` | 334 icons in each of five sets, 96 × 96 points. The sets are `workshop`, `enamel`, `deepspace`, `sodapop` and `commands`. |
| `roles.ts` | The key, the label and the group of each icon, in the order of the icon chooser. It is made from `roles.json`. |
| `font/harbour-system.woff2` | The letters of the title bars and the menus. |
| `splash/harbour.jpg` | The harbour at night, 1536 × 1152 points, with the points that the image model gave and no written data. |
| `splash/harbour.webp`, `splash/harbour-small.webp` | Two lighter copies for the page, 1536 and 768 points wide. |
| `mark-16.png`, `mark-32.png`, `mark-192.png` | The lighthouse of the board, drawn point by point. |
| `favicon.ico`, `apple-touch-icon.png`, `social.jpg`, `letter.jpg` | The icon of the browser tab, the icon of a phone, the picture of a shared address and the one of the sign-in letter. |

## Build it again

Keep the source PNGs, `lighthouses.jpg`, `roles.json` and the harbour JPEG. Run these commands from the project root in order.

| Command | Result |
|---|---|
| `python -I tools/art/lighthouses.py` | It cuts the five mark icons. |
| `python -I tools/art/icons.py` | It builds the 1,000 paired icons and `roles.ts`. |
| `python -I tools/art/face.py` | It builds Harbour System. |
| `python -I tools/art/pictures.py` | It draws the board mark and browser icons and makes the splash copies, social picture and mail picture. |
| `node tools/art/check.mjs --write` | It records new digests. Use this only after reviewing the intended changes. |

The other 665 drawings stay in the repository as finished PNGs. The first 595 came from sheets cut by `origin.py` and `origin-first.mjs`.
Those sheets are outside the repository, so these two scripts cannot run on a copy of it.
The last 70 give each set eight bulletin board icons (`topic-*`) and six language room icons (`lang-*`).

## The pictures of the documentation

The pictures of `docs/pictures` need Google Chrome and Pillow. Run these commands in order, then look at each picture.

| Command | Result |
|---|---|
| `node tools/art/docs/screens.mjs` | It opens a practice board, visits it as three sample members and takes the screens. `--in fr` and `--in ko` take them in French and Korean. |
| `node tools/art/docs/diagrams.mjs` | It draws each `figure` of `docs/diagrams.html`. Give the `id` of one figure to draw it alone. `--words` prints the texts to translate, and `--in fr` draws the French ones ([Translate the guides](../../docs/translating.md)). |
| `python -I tools/art/docs/lighter.py` | It reduces each picture to 256 colours, which divides its weight by about three. |

To change a drawing, edit `diagrams.html`. Say each meaning with a word or a shape as well, because some readers do not see the colours.

## Change something

- To change an icon, replace its file in the set, then run `icons.py`. Every icon that contains it is made again.
- To change a label, edit `roles.json`, then run `icons.py`.
- To add a letter, add its rows to `MORE` in `face.py`. The letters in `FIRST` stay as they are, because the screens were compared with them point by point.
- To change the splash, replace `splash/harbour.jpg`, then run these two commands.
  `python -I tools/art/bare.py workers/bbs/art/splash/harbour.jpg` takes out what is written in it, and `pictures.py` makes the copies.
  The picture has no letters: the page writes the name of the board over it.

## Check it

`node tools/art/check.mjs` checks the board artwork against the recorded digests and ends with `PASS` or with its faults. Its first lines list the other options.
It checks the sizes, the digests, the data written inside the files, the five sets, the letters and the icons made of two others.
With an earlier font and an earlier set of icons, it also draws both in a hidden Chrome and compares the screens.

## Why the icons are single PNG files

We measured three ways to show an icon in a hidden Chrome.

- Our PNG file gives the same points as the first PNG file of the same drawing, at 48, 21 and 19 pixels on two screen densities.
- A lossless WebP file is smaller, and Chrome draws it one level of colour away on some points.
- One large sheet used as a background gives the same points as single files of the same format, at nine sizes from 13 to 48 pixels on three screen densities.

A screen shows about twenty icons, which is 350 KB as single files. The browser keeps them for the next visit, so the page uses single files.
