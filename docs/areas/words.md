# Board text and Help

**Help** explains how to use the board and lists the keyboard commands. The public Help page uses the same text. This guide covers that text, the language of the windows, and how to add a language.

## Files

| File | What it does |
|---|---|
| [words/opening.ts](../../workers/bbs/src/words/opening.ts) | Holds the text of a new board: Help, the first announcement, the descriptions of the conferences and the empty lists |
| [words/say.ts](../../workers/bbs/src/words/say.ts) and [words/facts.ts](../../workers/bbs/src/words/facts.ts) | The first fills in values and chooses the language. The second links each statement about data to its evidence |
| [desk/help.ts](../../workers/bbs/app/desk/help.ts) and [desk/words.ts](../../workers/bbs/app/desk/words.ts) | Draw the Help window, and hold the words of the Desktop |
| [words/join.ts](../../workers/bbs/src/words/join.ts) and [sign/card.ts](../../workers/bbs/app/sign/card.ts) | Hold and show the sign-in sentences in English, French and Korean |
| [tongues/index.ts](../../workers/bbs/app/tongues/index.ts), [tongues/fr.ts](../../workers/bbs/app/tongues/fr.ts) and [tongues/ko.ts](../../workers/bbs/app/tongues/ko.ts) | The first chooses the language of the page. The others hold every word of the windows in French and Korean, with one file for each area |

## Stored data

The text is in the code, so this area doesn’t store anything. The name of the board and the contact page come from its settings. `Board.opened` says whether the board has opened, and the home `Conference` holds the first announcement. See the [register](../../workers/bbs/stores.txt#L16-L28).

## Routes

This area has no routes of its own. [`GET /api/hello`](../../workers/bbs/doors.txt#L3) uses its text, and so do the public pages `GET /help`, `GET /history`, `GET /terms` and `GET /privacy`. See the [list](../../workers/bbs/doors.txt#L132-L161).

## What happens when somebody opens Help

1. The page already has the details of the board from its first request. [sign/doors.ts](../../workers/bbs/src/sign/doors.ts) reads them from a shared copy.
2. If there’s no copy, [board/board.ts](../../workers/bbs/src/board/board.ts) reads them, and checks whether the board has just been opened. If the first announcement is due, it prepares the post and saves the date. [board/first.ts](../../workers/bbs/src/board/first.ts) has its text and says where it goes.
3. The Help window puts the name and contact page of the board in the text of `HELP`, and adds buttons for the User Guide and Support. If it’s opened again, it can use the same details.

## Access and errors

Each value is filled in once. If a value is missing, the text isn’t displayed. Before you change a statement about privacy, check it in every language, and check its evidence.

## The language of the windows

The English words are in the `words.ts` file of each area. A French or Korean page first loads its own words, which replace the English ones. An English page has nothing more to load.

1. The page uses the language saved on this device. On a first visit, it uses the first language of the browser that the board speaks.
2. If the member’s account has another language, the page saves that one and reloads once.
3. A person can change the language in Settings or on the sign-in card. The windows open again in the new language.
4. If the words of a language can’t be loaded, the board opens in English.

The board never translates what members write, or the names that an operator gives to conferences.

## Add a language

1. Add its two letters to `LANGS`, `LANG_NAMES` and `LOCALES` in [shapes/base.ts](../../workers/bbs/src/shapes/base.ts). Then run `npm run types`, which lists every other place that needs the language.
2. Copy the folder [tongues/fr](../../workers/bbs/app/tongues/fr) and the file `fr.ts`, and name them with the new letters. Translate each file. The type check tells you if a word is missing.
3. Add the new language to `ready()` in [tongues/index.ts](../../workers/bbs/app/tongues/index.ts), and translate the sentences of the emails in [src/words](../../workers/bbs/src/words).
4. Add the language to [tongues/pack.test.ts](../../test/tongues/pack.test.ts), which compares the names, numbers and codes in each sentence with the English one.
5. Ask a person who speaks the language to use the board for ten minutes.

## Tests

[words/words.test.ts](../../test/words/words.test.ts) covers the languages and the values that are filled in. [public/facts.test.ts](../../test/public/facts.test.ts) covers the statements about data. [tongues/pack.test.ts](../../test/tongues/pack.test.ts) covers the French and Korean windows, and [tongues/page/walk.mjs](../../test/tongues/page/walk.mjs) changes the language in a real browser.

## Where to start a change

- For the Help text, or the text of a new board, start in `words/opening.ts`.
- For the text of a button, start in the `words.ts` file of its area.
- Check the [public pages](public.md) as well, because some of them use the same text.

[All the area guides](README.md)
