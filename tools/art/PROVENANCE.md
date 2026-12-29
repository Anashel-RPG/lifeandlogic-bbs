# Where the pictures and the letters come from

Everything in `workers/bbs/art` was made for this project. An image model drew the scene and the icons on our instructions, and we wrote the scripts that cut, repair and assemble them.
We drew the letters and the small lighthouse point by point. No file contains a piece of a screen capture, of another program or of a set of icons that somebody sells.

For publication, see the [credits](../../ART.md). To rebuild derived files, use the [art commands](README.md#build-it-again).

## How we checked the original icons

The image model drew large sheets of icons on a white ground. Each sheet has a number, and we kept with it the words of the request and the picture that was sent as a guide.
We followed each guide back to its own guide until the first one. That first guide is a plain sketch that we wrote ourselves as a vector file.
Then two scripts cut every drawing out of its sheet again and compared it with the published file.
With the repairs listed below, 536 of the 595 drawings are the same, point for point.
Some of the 59 that we cut first differ by a few levels of colour, because the library that makes them smaller has changed.

| Set | Sheets of the set | First guide |
|---|---|---|
| `enamel` | 29, 37, 38 | Sheet 29 was drawn after sheet 6, which was drawn after sheet 1, which was drawn after our own sketch. |
| `workshop` | 34, 43, 44 | Sheet 34 was drawn after sheet 29. |
| `deepspace` | 32, 39, 40 | Sheet 32 was drawn after sheet 29. |
| `sodapop` | 33, 51, 52 | Sheet 33 was drawn after sheet 29. |
| `commands` | 35, 45, 46 | Sheet 35 was drawn after sheet 29. |

Sheets 53 and 54 have one column for each set. They give twelve icons to every set:
airmail, stamp, sticky, cabinet, lectern, school, receiver, patch-cable, binder, glasses, door and typewriter.
Their guide was a page of our own finished icons.

Each set began with 120 drawn icons. The other 200 are made by `icons.py` from two drawn icons of the same set, a large one and a small one with a white line around it.
The icons `desktop` and `document` are drawn in each of the five sets.

No icon here uses a part of a picture that belongs to somebody else.

## What we changed by hand

- **The sign of the board.** The icon `mark` is a lighthouse in all five sets.
  The image model drew it on one sheet, `lighthouses.jpg`, with a page of our own icons as a guide.
  An earlier sign was removed.
- **The screen of the `sodapop` computer.** The image model had put the sign of a computer maker on it.
  `origin.py` paints a pink sun over a wave in its place. Five other icons contain this computer, and they were made again.
- **The windows with three round buttons.** In `application`,
  the sets `workshop`, `enamel` and `commands` had a red, a yellow and a green button, like the windows of a computer maker.
  The three are now yellow, there and in the eight icons of each set that contain this window.
- **The tiles of the window in `workshop`.** Four tiles in red, green, blue and yellow
  looked like the sign of a software maker. The red tile is now violet in `application` and in the icons that contain it.
- **The computers of `gateway` in `sodapop`.** Their front looked like a known computer of another company. The badge and the slot are gone, and the body is wider than it is high.
  `gateway-mail` and `gateway-fax` were made again.
- **The computer on the cover of the User Guide.** The image model had put the sign of a computer maker on its front.
  We drew our lighthouse in its place, in `compact-mac.jpg`, in the PDF and on the covers of the documentation. The file now holds one written note, which says that a model made most of it.
- **The flag of `school` in `enamel`.** It was the flag of a country. It is now a plain blue flag.
- **Two specks.** One stood under `info` in `enamel` and one above `user` in `workshop`. In ten joined icons they showed as a pale square. Both are gone, and nine of the ten icons were made again without the square.
  `chat-tool` in `workshop` keeps it, because the first screens are compared with this icon point for point.
  `info` now fills its square. `user` is still smaller than in the other sets, because the first screens were compared with it at this size.

After we changed the sign, the screen and the tiles, we looked at the 320 icons of each set.
A second reader then found the windows, the computers, the flag and the specks, and we looked at each icon that changed.
The opening of `door` in `deepspace` and in `commands` still has a ragged edge, as the image model drew it.

## Bulletin boards and language rooms

The final 14 entries in `roles.json` name the eight bulletin board icons (`topic-*`) and the six language room icons (`lang-*`).
Sunburst drew five sheets using the corresponding set’s original icons as a guide. Each sheet provided eight topics and six flags.
Each drawing has its own 96 × 96 PNG in each of the five sets. These 70 files are separate from the original 595 drawings compared above.
`topic-users` and `topic-arts` were then made smaller, to 82 and 88 percent, and centred, so that they look as large as their neighbours.

## The splash

The image model drew the harbour, the lighthouse and the wave without any letters. Its guide was an earlier scene that it had drawn for us.
We looked at the picture at full size and found no letter, no logo and no sign.
`splash/harbour.jpg` arrived with a signed record that said a model made it. The record also contained the logo of the maker of the model, and an email address of the company that issued its certificate.
We took the record out with `bare.py`, and no point changed. We did the same with `lighthouses.jpg`. The lighter copies still say in their own data that a model made the picture.

The [picture script](pictures.py) also uses this scene for the shared link and the sign-in letter. Both output files include a model credit.

## Requests for the harbour and the lighthouse

| Request | Pictures made | Picture kept |
|---|---|---|
| The harbour without letters | 2 | `workers/bbs/art/splash/harbour.jpg` |
| The lighthouse in five styles | 2 | `tools/art/lighthouses.jpg` |

The total is 4 pictures. The model was `gpt-image-2.5-sunburst`.

## The letters

`Harbour System` is drawn in `face.py`, where each letter is a list of rows of points. The script opens no font file to draw it.

## The licence

The pictures and Harbour System in this folder use [CC BY 4.0](../../LICENSE-ART). The scripts use the [MIT licence](../../LICENSE). See [the User Guide credits](../../ART.md#the-user-guide) for its separate font licence.
