# Board text and Help

Choose **Help** to read the board’s instructions and see the current keyboard commands. The public Help page uses the same opening text.

## Files

| File | Purpose |
|---|---|
| [words/opening.ts](../../workers/bbs/src/words/opening.ts) | It supplies Help, the first announcement, board descriptions and empty lists. |
| [words/say.ts](../../workers/bbs/src/words/say.ts) and [words/facts.ts](../../workers/bbs/src/words/facts.ts) | The first fills values and selects languages. The second connects data claims to evidence. |
| [desk/help.ts](../../workers/bbs/app/desk/help.ts) and [desk/words.ts](../../workers/bbs/app/desk/words.ts) | The page draws the instructions and supplies labels for the Desktop. |
| [words/join.ts](../../workers/bbs/src/words/join.ts) and [sign/card.ts](../../workers/bbs/app/sign/card.ts) | The card uses shared sign-in sentences in English, French and Korean. |
| [tongues/index.ts](../../workers/bbs/app/tongues/index.ts), [tongues/fr.ts](../../workers/bbs/app/tongues/fr.ts) and [tongues/ko.ts](../../workers/bbs/app/tongues/ko.ts) | The first chooses the language of the page. The others hold every word of the windows in French and in Korean, one file for each area. |

## Data owner

Words has no store. `Board` supplies the name and contact from settings and reads its opening state in `Board.opened`. The home `Conference` keeps the opening post. See the [store register](../../workers/bbs/stores.txt#L16-L28).

## Doors

Words has no door. The callers include [`GET /api/hello`](../../workers/bbs/doors.txt#L3) and the open `GET /help`, `GET /history`, `GET /terms` and `GET /privacy` pages. See the [door table](../../workers/bbs/doors.txt#L132-L161).

## From the click to the store

1. Open Help on the Desktop. The page uses the board details from its first answer. [sign/doors.ts](../../workers/bbs/src/sign/doors.ts) obtains those through the board’s cached summary.
2. On a fresh read [board/board.ts](../../workers/bbs/src/board/board.ts) checks the opening record. When opening is enabled and the announcement is due, it records the work for the post and date. [board/first.ts](../../workers/bbs/src/board/first.ts) supplies the text and destination.
3. The Help window fills the board name and contact in `HELP` and adds buttons for the User Guide and Support. Opening the window again can reuse the same details.

## Protection

The text helper substitutes values once. A missing value stops rendering. Check every language and the evidence for a privacy promise before changing it.

## The language of the windows

The English words stand in the `words.ts` of each area. A French or a Korean page reads its own pack first, and the last line of each `words.ts` lays the translated words over the English ones. An English page loads no pack.

1. The page takes the language that this device kept. On a first visit it takes the first language of the browser that the board speaks.
2. A member's account decides. When it says another language than the device, the page keeps it and starts again once.
3. A person changes the language in Settings or on the sign-in card. The windows open again in the new one.
4. If a pack does not arrive, the board opens in English.

What members write is never translated. The names that an operator gives to boards stay as they are too.

## Add a language

1. Add its two letters to `LANGS`, `LANG_NAMES` and `LOCALES` in [shapes/base.ts](../../workers/bbs/src/shapes/base.ts). Run `npm run types`: it lists every other place that needs the language.
2. Copy the folder [tongues/fr](../../workers/bbs/app/tongues/fr) under the new letters, and `fr.ts` beside it. Translate each file. The types refuse a word that is missing.
3. Add the new pack to `ready()` in [tongues/index.ts](../../workers/bbs/app/tongues/index.ts), and the sentences of the letters in [src/words](../../workers/bbs/src/words).
4. Add the language to [tongues/pack.test.ts](../../test/tongues/pack.test.ts). It compares the names, the numbers and the codes in each sentence with the English one.
5. Ask a person who speaks the language to use the board for ten minutes.

## Tests

[tongues/pack.test.ts](../../test/tongues/pack.test.ts) checks the French and the Korean windows. [tongues/page/walk.mjs](../../test/tongues/page/walk.mjs) changes the language in a real browser.


[words/words.test.ts](../../test/words/words.test.ts) checks languages and substitutions. [public/facts.test.ts](../../test/public/facts.test.ts) checks the data statements.

## Where to start a change

Edit the shared paper for Help content, the page words for a button and the opening definitions for a new board. Check [public pages](public.md) too.

[All areas and shared files](README.md)
