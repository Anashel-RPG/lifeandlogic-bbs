# Who drew the pictures

The [art folder](workers/bbs/art) holds the board’s pictures and Harbour System font. The User Guide has its own illustrations and typeface.

## Board artwork

| Files, in `workers/bbs/art` | Who or what made them |
|---|---|
| `icons/<set>/*.png`, five sets of 334 | An image model drew the first 595 icons on large sheets, from our words and our own first sketch. The five icons `mark` are cut from `tools/art/lighthouses.jpg`, which the model drew too. Our script assembled 1,000 icons from pairs of drawings. Each set also has eight bulletin board icons and six language room icons. |
| `splash/harbour.jpg` and its two lighter copies | The image model. The two lighter copies say so in their data. We took the written data out of the first file. |
| `mark-16.png`, `mark-32.png`, `mark-192.png`, `favicon.ico`, `apple-touch-icon.png` | Drawn point by point by our script. |
| `social.jpg` | [The picture script](tools/art/pictures.py) combines the model’s harbour scene with Harbour System. |
| `letter.jpg` | The same script crops the scene for the [sign-in letter](workers/bbs/src/sign/letter.ts). |
| `../app/home/art/new-bbs.png`, `../app/portal/art/site.png` | The empty place where a new BBS goes, drawn for this board, and the icon of a portal’s website, which is the icon `web` of the set `workshop`. |
| `../app/desk/art/discord.png` | The mark of Discord. It belongs to Discord, and our license does not cover it. |
| `font/harbour-system.woff2` | Written point by point in `tools/art/face.py`. No font file is opened. |

The model is OpenAI's `gpt-image-2.5-sunburst`. [tools/art/PROVENANCE.md](tools/art/PROVENANCE.md) follows each set back to its first sketch, and says what was corrected by hand.
[tools/art/README.md](tools/art/README.md) says how to make the files again.

## The documentation

| Files, in `docs/pictures` | Who or what made them |
|---|---|
| `screen-*.png` | [Our script](tools/art/docs/screens.mjs) takes them in Chrome from a practice board with invented members. The figures of the telemetry are invented too. |
| The others | [Our script](tools/art/docs/diagrams.mjs) draws them in Chrome from [one page of HTML](tools/art/docs/diagrams.html). They use the workshop icons, EB Garamond and the compact computer of the User Guide. |

## The User Guide

Sunburst drew the [compact computer on the cover](workers/bbs/app/guide/pictures/compact-mac.jpg) from our description and our Home Screen. We then drew our lighthouse on its front. The other illustrations show the practice board with sample accounts and messages.

The guide uses EB Garamond by the EB Garamond Project Authors under the [SIL Open Font License](workers/bbs/app/guide/type/OFL.txt).

## What this means for you

The board’s pictures and Harbour System are under [CC BY 4.0](LICENSE-ART). In several countries, the law gives little or no protection to a picture that a model made.
This may limit what our license can ask of you, and what you can ask of others when you use the pictures. The model may also give a similar picture to somebody else.

## When you add a picture

Say in your request who or what drew it, with which tool and from which guide. We take no picture whose guide belongs to somebody else, and no capture of another program.
The scan reads the notes written inside every picture and font (`node tools/scan.mjs --open`). It cannot judge the drawing itself, so each new picture is also looked at.
