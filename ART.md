# Art credits

This page says who or what made each picture and font, and which licence applies. The board’s pictures and its font, Harbour System, are in the [art folder](workers/bbs/art). The User Guide has its own illustrations and font.

## Pictures and font of the board

An image model, OpenAI’s `gpt-image-2.5-sunburst`, drew many of these pictures. We call it “the model” in this table.

| Files, in `workers/bbs/art` | Who or what made them |
|---|---|
| `icons/<set>/*.png`, five sets of 334 | The model drew the first 595 icons on large sheets, from our description and our own first sketch. The five `mark` icons are cut from `tools/art/lighthouses.jpg`, which the model also drew. Our script made 1,000 more icons by combining two drawings. Each set also has eight icons for the bulletin boards and six for the language rooms |
| `splash/harbour.jpg` and its two lighter copies | The model. The two lighter copies say so in their hidden data. We removed the hidden data from the first file |
| `mark-16.png`, `mark-32.png`, `mark-192.png`, `favicon.ico`, `apple-touch-icon.png` | Our script draws them pixel by pixel |
| `social.jpg` | [Our picture script](tools/art/pictures.py) combines the model’s harbour with the Harbour System font |
| `letter.jpg` | The same script crops the harbour for the [sign-in email](workers/bbs/src/sign/letter.ts) |
| `../app/home/art/new-bbs.png`, `../app/portal/art/site.png` | The first shows an empty place for a new BBS and was drawn for this board. The second is the icon of the portal’s website, which is the icon `web` of the set `workshop` |
| `../app/desk/art/discord.png` | The Discord logo. It belongs to Discord, and our licence doesn’t cover it |
| `font/harbour-system.woff2` | Our script `tools/art/face.py` describes each letter pixel by pixel, without opening any font file |

[Where the art comes from](tools/art/PROVENANCE.md) follows each set back to its first sketch and lists what we corrected by hand. [How to rebuild the art](tools/art/README.md) has the commands.

## Pictures of the documentation

| Files, in `docs/pictures` | Who or what made them |
|---|---|
| `screen-*.png` | [Our script](tools/art/docs/screens.mjs) takes them in Chrome, from a practice board with invented members. The Telemetry numbers are invented too |
| All the others | [Our script](tools/art/docs/diagrams.mjs) draws them in Chrome from [one HTML page](tools/art/docs/diagrams.html). They use the `workshop` icons, the EB Garamond font and the computer from the cover of the User Guide |

## The User Guide

Sunburst drew the [computer on the cover](workers/bbs/app/guide/pictures/compact-mac.jpg) from our description and our Home Screen. We then drew our lighthouse on its front. The other illustrations show the practice board with sample accounts and messages.

The guide uses EB Garamond by the EB Garamond Project Authors under the [SIL Open Font License](workers/bbs/app/guide/type/OFL.txt).

## What this means for you

The board’s pictures and Harbour System are under [CC BY 4.0](LICENSE-ART). In several countries, the law gives little or no protection to a picture that a model made.
This may limit what our license can ask of you, and what you can ask of others when you use the pictures. The model may also give a similar picture to somebody else.

## When you add a picture

In your pull request, say who or what drew the picture, with which tool, and what it was based on. We can’t accept a picture based on somebody else’s work, or a screenshot of another program.

The scan reads the hidden data in every picture and font (`node tools/scan.mjs --open`). It can’t judge the drawing itself, so we also look at each new picture.
