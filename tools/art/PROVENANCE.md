# Where the art comes from

Everything in `workers/bbs/art` was made for this project. An image model drew the harbour and the icons from our instructions. We wrote the scripts that cut, repair and combine them. We drew the letters of the font and the small lighthouse pixel by pixel. No file contains part of a screenshot, of another program or of an icon set that somebody sells.

For the licences, see the [art credits](../../ART.md). To rebuild the files, see [the commands](README.md#build-it-again).

## How we checked the original icons

The model drew the icons on large sheets with a white background. Each sheet has a number. We kept the text of each request, and the picture that we sent with it as a guide. We then followed each guide back to the one it was based on, until we reached the first. That first guide is a simple sketch that we wrote ourselves as a vector file.

Two scripts then cut every drawing out of its sheet again and compared it with the published file. Apart from the repairs listed below, 536 of the 595 drawings are identical, pixel for pixel. Some of the 59 that we cut first have slightly different colours, because the library that reduces their size has changed.

| Set | Sheets of the set | First guide |
|---|---|---|
| `enamel` | 29, 37, 38 | Sheet 29 is based on sheet 6, which is based on sheet 1, which is based on our own sketch |
| `workshop` | 34, 43, 44 | Sheet 34 is based on sheet 29 |
| `deepspace` | 32, 39, 40 | Sheet 32 is based on sheet 29 |
| `sodapop` | 33, 51, 52 | Sheet 33 is based on sheet 29 |
| `commands` | 35, 45, 46 | Sheet 35 is based on sheet 29 |

Sheets 53 and 54 have one column for each set. They give every set twelve more icons: airmail, stamp, sticky, cabinet, lectern, school, receiver, patch-cable, binder, glasses, door and typewriter. Their guide was a page of our own finished icons.

Each set began with 120 drawn icons. The script `icons.py` makes the other 200 from two icons of the same set, a large one and a small one with a white outline. The icons `desktop` and `document` are drawn in each of the five sets.

No icon here uses part of a picture that belongs to somebody else.

## What we changed by hand

- **The board’s lighthouse.** The icon `mark` is a lighthouse in all five sets. The model drew it on one sheet, `lighthouses.jpg`, with a page of our own icons as a guide. It replaced an earlier sign.
- **The screen of the `sodapop` computer.** The model had put a computer maker’s logo on it. `origin.py` paints a pink sun over a wave in its place. We remade the five other icons that contain this computer.
- **The windows with three round buttons.** In `application`, the sets `workshop`, `enamel` and `commands` had a red, a yellow and a green button, like the windows of a computer maker. All three are now yellow, there and in the eight icons of each set that contain this window.
- **The tiles of the window in `workshop`.** Four tiles in red, green, blue and yellow looked like a software maker’s logo. The red tile is now violet in `application` and in the icons that contain it.
- **The computers of `gateway` in `sodapop`.** Their front looked like another company’s well-known computer. We removed the badge and the slot, and the body is now wider than it is high. We also remade `gateway-mail` and `gateway-fax`.
- **The computer on the cover of the User Guide.** The model had put a computer maker’s logo on its front. We drew our lighthouse in its place in `compact-mac.jpg`, in the PDF and on the covers of the documentation. The hidden data of the file now has one note, which says that a model made most of the picture.
- **The flag of `school` in `enamel`.** It was a country’s flag. It’s now a plain blue flag.
- **Two specks.** One was under `info` in `enamel` and one above `user` in `workshop`. They appeared as a pale square in ten combined icons. We removed both and remade nine of the ten. `chat-tool` in `workshop` keeps the square, because the first screens are compared with this icon pixel by pixel. `info` now fills its square. `user` is still smaller than in the other sets, because the first screens were compared with it at this size.

After changing the lighthouse, the screen and the tiles, we looked at the 320 icons of each set. A second reader then found the windows, the computers, the flag and the specks, and we looked at each icon that changed. In `deepspace` and `commands`, the opening of `door` still has a ragged edge, as the model drew it.

## Bulletin boards and language rooms

The last 14 entries in `roles.json` name the eight bulletin board icons (`topic-*`) and the six language room icons (`lang-*`). Sunburst drew them on five sheets, one for each set, with the original icons of that set as a guide. Each sheet had eight topics and six flags.

Each drawing has its own PNG file of 96 × 96 pixels in each of the five sets. These 70 files aren’t part of the 595 drawings compared above. We then reduced `topic-users` and `topic-arts` to 82 and 88 percent and centred them, so they look the same size as the others.

## The opening picture

The model drew the harbour, the lighthouse and the wave without any text. Its guide was an earlier scene that it had drawn for us. We looked at the picture at full size and found no letter, logo or sign.

`splash/harbour.jpg` came with a signed record saying that a model made it. The record also contained the logo of the model’s maker, and an email address of the company that issued its certificate. We removed the record with `bare.py`, which didn’t change any pixel, and did the same with `lighthouses.jpg`. The hidden data of the lighter copies still says that a model made the picture.

The [picture script](pictures.py) also uses this scene for shared links and for the sign-in email. Both files credit the model.

## Requests for the harbour and the lighthouse

| Request | Pictures made | Picture kept |
|---|---|---|
| The harbour without text | 2 | `workers/bbs/art/splash/harbour.jpg` |
| The lighthouse in five styles | 2 | `tools/art/lighthouses.jpg` |

That makes 4 pictures in all. The model was `gpt-image-2.5-sunburst`.

## The font

`Harbour System` is drawn in `face.py`, where each letter is a list of rows of pixels. The script doesn’t open any font file to draw it.

## The licence

The pictures and Harbour System in this folder use [CC BY 4.0](../../LICENSE-ART). The scripts use the [MIT licence](../../LICENSE). The font of the User Guide has a [licence of its own](../../ART.md#the-user-guide).
