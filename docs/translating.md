# Translate the guides

This page explains how to translate the guides with an OpenAI model, in ChatGPT or in Codex, and how to check the result. You don’t need to have done it before. The method works for any language, and with other assistants too.

The main guides already exist in [French](fr/README.md) and [Korean](ko/README.md). No native Korean speaker has read the Korean pages yet, and a note at the top of each one says so. The English pages were rewritten on December 29, 2026, and neither translation has been updated since.

**On this page:** [What to translate](#what-to-translate) · [When to put it online](#when-to-put-it-online) · [Before you start](#before-you-start) · [Step 1: the words](#step-1-agree-on-the-words) · [Step 2: the pages](#step-2-translate-the-pages) · [Step 3: the drawings](#step-3-translate-the-drawings) · [Step 4: the automatic check](#step-4-run-the-automatic-check) · [Step 5: a reader](#step-5-give-it-to-a-reader) · [Keep it up to date](#keep-it-up-to-date)

## What to translate

| Round | Pages | Who reads them |
|---|---|---|
| First | [Project README](../README.md), [documentation index](README.md), [how the board works](how-it-works.md), [your own board](cloudflare.md), [Telemetry](telemetry.md), [the operator’s guide](operator.md), [cheat sheet](cheat-sheet.md), [glossary](glossary.md) | Everybody who opens or runs a board |
| Second | [Architecture](architecture.md), [data](data.md), [capacity](capacity.md), [history](history.md), [the area guides](areas/README.md) | Developers |
| Never | The code and its comments, the licences, [Security](../SECURITY.md), [Contributing](../CONTRIBUTING.md), [Features](features.md), the [Roadmap](../ROADMAP.md) | The English text is the reference, or a script reads it |

The first round is about 15,000 words, and the second about 14,000. A language that only has the first round is already useful.

The windows, the sign-in card and the emails of the board exist in English, French and Korean. The terms and the privacy page exist in English and French, and the User Guide in English.

A French or Korean guide uses the names that the French or Korean windows show. In any other language, keep the English name of a button, because that’s what the reader sees on screen. To add a language to the windows themselves, see [Add a language](areas/words.md#add-a-language).

## When to put it online

Put a language online once somebody who speaks it has read the first round, and add a link to it in the project README on the same day. Do one language at a time. English is the reference, so if two pages disagree, the English one is right.

Don’t publish several languages straight from the model. A wrong word in a story does little harm, but a wrong word in [step 7 of the setup](cloudflare.md#7-set-the-secrets) could lock somebody out of their own board.

## Before you start

- [ ] The project on your computer, as in [Run it on your own computer](../README.md#run-it-on-your-own-computer)
- [ ] ChatGPT, or Codex, the OpenAI tool that works inside a folder. Codex is easier here, because it saves the files in the right place
- [ ] A person who speaks the language and will read the result
- [ ] The two letters of the language: `fr` for French, `es` for Spanish, `it` for Italian, `ja` for Japanese, `ko` for Korean

Both tools work with an ordinary OpenAI account. If you use the OpenAI API instead, keep its key in your password manager, and never write a key in a file of the project.

Choose the strongest model that your account offers and give it one page at a time. When a request is too long, a model may shorten the text without telling you.

The translated pages go in a folder named after the language.

```
docs/fr/README.md         from README.md, the project README
docs/fr/contents.md       from docs/README.md, the documentation index
docs/fr/telemetry.md      from docs/telemetry.md, and so on
docs/fr/pictures/         the drawings, with their words translated
```

## Step 1: agree on the words

A guide is confusing if “nightly backup” has three different names, so decide on the words first. Give this request to the model, with the [glossary](glossary.md) and [How the board works](how-it-works.md).

```
You are preparing the French translation of a user guide for people who are
not technical. Read the two pages I give you. Make a table with three columns:
the English word, your French word, and one sentence that uses it.

Include every word of the glossary, and these: settings file, practice board,
live board, nightly backup, sign-in email, private message, conference,
folder, step.

Choose the words that a member of an ordinary club would use. When the usual
technical word is different, add it in brackets. Keep the names of Cloudflare
products in English, such as Durable Object and Secrets Store.

Mark each word where you hesitate with a star, and say why.
```

Show the table to your reader and correct it together. Every page depends on these words, so take your time. For French, start from the words that the windows already use.

| English | French |
|---|---|
| Operator | exploitant |
| Conference | babillard |
| The whole board | le BBS |
| Chat room | salon |
| MailBox | boîte aux lettres |

## Step 2: translate the pages

Begin with [Telemetry](telemetry.md). It isn’t too long, and it has a little of everything: tables, pictures, commands and window names. Read the whole result before you ask for the other pages. If the same mistake appears twice, correct the instructions.

In Codex, open the folder of the project and give it this request. In ChatGPT, attach the English page and the table of words, then save the answer in the right folder yourself.

```
Translate docs/telemetry.md into French, for docs/fr/telemetry.md.

WHO READS IT
Somebody who looks after a small online community and is not technical.
Write to them as the English page does: calm, friendly, one idea at a time.
Use "vous". Write French of Québec that a reader in France also finds natural.

HOW TO WRITE
- Translate the meaning. Rebuild a sentence when the English order sounds
  foreign in French.
- Use the table of words that I approved, everywhere.
- Keep every fact, figure, condition and warning. Add nothing, shorten
  nothing, and explain nothing that the English page does not explain.
- Follow the French rules for spaces, quotation marks and numbers.

WHAT STAYS EXACTLY AS IT IS
- Every block of commands, and everything between `backquotes`.
- The names of windows, menus and buttons come from the French windows. They
  are in workers/bbs/app/tongues/fr. Copy them exactly, and never translate
  one yourself.
- Names of products, people and conferences in the examples: Cloudflare,
  Durable Objects, Mara Chen, Harbour Watch.
- The same headings in the same order, the same tables with the same rows,
  the same lists and the same pictures.

LINKS
- The page is one folder deeper than the English one. A link to a page that
  exists in docs/fr goes there. A link to any other file gains one "../".
- A link to a heading uses the words of the translated heading, in lower
  case, with hyphens for spaces and without punctuation.
- Translate the words that describe each picture.
- Every picture comes from docs/fr/pictures.
- Under the title, add one line that begins with "> ". It says that the page
  is a translation, links to the English page, and says that the English
  counts when the two disagree.

BEFORE YOU FINISH
Read the English page again beside yours, paragraph by paragraph. Then run
  node tools/translated.mjs fr
and correct what it lists. If you cannot run it, say so. Finish with a list
of the sentences where you hesitated. Change no other file.
```

Then ask for the other pages, in the order of the table above. Start a new conversation for each page, and give it the table of words each time.

For another language, change the name of the language, the two letters and the lines about tone. Tell the model how polite or familiar to be. This matters a lot in Korean and Japanese, where it changes every sentence.

## Step 3: translate the drawings

Start with the pictures of the windows. A script opens the board in the language and takes them itself. It can do that in French and Korean, the two other languages of the windows.

```
node tools/art/docs/screens.mjs --in fr
```

For any other language, link the pictures whose names begin with `screen-` to `docs/pictures`. Copy those files into your own pictures folder before you make the drawings, because one drawing contains a screen.

Another script makes the drawings, so nobody has to redraw them by hand. It prints all their text in one list for the model to translate. These commands need Google Chrome and Pillow, as [the art commands](../tools/art/README.md) explain.

```
node tools/art/docs/diagrams.mjs --words
```

Save the list as `tools/art/docs/words/fr.json`, then give it to the model with this request.

```
Each line of this file is an English text of a drawing and an empty French
text. Fill in the French. Use the table of words. Keep each text as short as
the English one or shorter, because it has to fit in a small box. Change
nothing on the left side. Keep the names of commands and programs, such as
ll-bbs. Give back valid JSON.
```

Make the drawings, reduce the size of the files, and look at every picture.

```
node tools/art/docs/diagrams.mjs --in fr
python -I tools/art/docs/lighter.py
```

If a text doesn’t fit in its box, shorten it in `fr.json` and make the drawing again. If a text has no translation, the script stops and says which one.

## Step 4: run the automatic check

```
node tools/translated.mjs fr
```

It compares each page with the English one and lists what’s missing or different, such as a heading, a table row, one letter in a command, or a broken link. You should see `same shape` beside each page. Give the other lines to the model and ask it to correct them. Until you’ve done step 3, the check will also say that the links to the new drawings are broken, which is normal.

The check can’t tell whether a sentence is true or pleasant to read. That’s the job of the next step.

## Step 5: give it to a reader

Ask a person who speaks the language to read the pages without the English beside them. Give them these five questions.

1. Which sentences did you have to read twice?
2. Which words would nobody say?
3. In [Your own board](cloudflare.md), would you know what to type and what you should see at each step?
4. Are the numbers, prices and dates the same as in English?
5. Do the names of the buttons match the screen?

When the reader is satisfied, mark the pages. The mark records which English version the reader compared them with.

```
node tools/translated.mjs fr --mark
```

Add a line with the languages under the title of the project README, in English and in the new language. Then send your change, as [Contributing](../CONTRIBUTING.md) explains.

## Keep it up to date

When an English page changes, the check says `the English page changed since it was read`. Give the model the old translation and the new English page, and ask it to change only what’s needed. If you start again from nothing, you lose your reader’s corrections.

If nobody can read a language anymore, say so at the top of its pages and link to the English ones. An old guide does less harm when it says that it’s old.

---

Next: [glossary](glossary.md) · [art commands](../tools/art/README.md) · [documentation index](README.md)
