# Translate the guides

This page explains how to have the guides translated by an OpenAI model, in ChatGPT or in Codex, and how to check the result. It is written for somebody who has never done it. The method works for any language, and with other assistants too.

The first round exists in [French](fr/README.md) and in [Korean](ko/README.md). No native Korean speaker has read the Korean pages yet, and a note at the top of each one says so.

**On this page:** [What to translate](#what-to-translate) · [When to put it online](#when-to-put-it-online) · [Before you start](#before-you-start) · [Step 1: the words](#step-1-agree-on-the-words) · [Step 2: the pages](#step-2-translate-the-pages) · [Step 3: the drawings](#step-3-translate-the-drawings) · [Step 4: the machine check](#step-4-run-the-check) · [Step 5: the reader](#step-5-give-it-to-a-reader) · [Keep it up to date](#keep-it-up-to-date)

## What to translate

| Round | Pages | For whom |
|---|---|---|
| First | [Project guide](../README.md), [contents](README.md), [how the board works](how-it-works.md), [your own board](cloudflare.md), [telemetry](telemetry.md), [the operator’s guide](operator.md), [cheat sheet](cheat-sheet.md), [glossary](glossary.md) | Everybody who opens or looks after a board |
| Second | [Architecture](architecture.md), [data](data.md), [capacity](capacity.md), [history](history.md), [the area guides](areas/README.md) | Developers |
| Never | The code and its comments, the licences, [Security](../SECURITY.md), [Contributing](../CONTRIBUTING.md), [Features](features.md), the [Roadmap](../ROADMAP.md) | The English text is the one that counts, or a script reads it |

The first round is about 13,000 words, and the second about 12,000. A language with the first round alone is already useful.

The windows, the sign-in card and the letters of the board exist in English, French and Korean. The terms and the privacy page exist in English and French, and the User Guide in English. A guide translated into French or Korean uses the names that the French or Korean windows show. In any other language it keeps the English name of a button, because that is what the reader sees on the screen. [The words of the board](areas/words.md#add-a-language) says how to give the windows one more language.

## When to put it online

Put a language online when a person who speaks it has read the first round, and link to it from the project guide on the same day. Do one language at a time. English stays the reference: when two pages disagree, the English one is right.

Avoid publishing five languages at once from the machine alone. A wrong word in a story is a small thing. A wrong word in [step 7](cloudflare.md#7-set-the-secrets) can lock somebody out of their own board.

## Before you start

- [ ] The project on your computer, as in [Run it on your own computer](../README.md#run-it-on-your-own-computer)
- [ ] ChatGPT, or Codex, which is the OpenAI tool that works inside a folder. Codex is easier here, because it writes the files in their places
- [ ] A person who speaks the language and will read the result
- [ ] The two letters of the language: `fr` for French, `es` for Spanish, `it` for Italian, `ja` for Japanese, `ko` for Korean

Both tools work with your ordinary OpenAI account. If you use the OpenAI API instead, keep its key in your password manager. Never write a key in a file of the project. Choose the strongest model that your account offers, and give it one page at a time. Long requests make a model shorten the text without saying so.

The translated pages go in a folder named after the language.

```
docs/fr/README.md         from README.md, the project guide
docs/fr/contents.md       from docs/README.md, the contents page
docs/fr/telemetry.md      from docs/telemetry.md, and so on
docs/fr/pictures/         the drawings, with their words translated
```

## Step 1: agree on the words

A guide becomes confusing when “front desk” has three different names. Settle the list of words first. Give this to the model, with the [glossary](glossary.md) and [How the board works](how-it-works.md).

```
You prepare the French translation of a user guide for people who are not
technical. Read the two pages I give you. Make a table with three columns:
the English word, your French word, and one sentence that uses it.

Include every word of the glossary, and these: front desk, cabinet, clerk,
storeroom, mail room, listener, errand, visit, place file, practice place,
live board, night copy, drawer, step.

Keep the image of an office with a front desk, cabinets and clerks. Choose
the words that a member of an ordinary club would use. When the usual word
of the trade is different, add it in brackets.

Mark with a star each word where you hesitate, and say why.
```

Show the table to your reader and correct it together. This step decides the quality of all the rest. For French, start from the words that the windows already use.

| English | French |
|---|---|
| Operator | exploitant |
| Conference | babillard |
| The whole board | le BBS |
| Chat room | salon |
| MailBox | boîte aux lettres |

## Step 2: translate the pages

Begin with [Telemetry](telemetry.md). It is of middle length and it has a bit of everything: tables, pictures, commands and window names. Read it whole before you ask for the others, and correct the instructions if something annoys you twice.

In Codex, open the folder of the project and give it this. In ChatGPT, attach the English page and the table of words, then save the answer in its place yourself.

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

Then ask for the other pages in the order of the table above. Start a new conversation for each page and give the table of words each time.

For another language, change the name of the language, the two letters and the lines on tone. Tell the model which level of politeness to use. In Korean and in Japanese, that choice matters more than any word.

## Step 3: translate the drawings

Begin with the pictures of the windows. The board opens in the language and takes them itself. It can do that for French and Korean, the languages that its windows speak.

```
node tools/art/docs/screens.mjs --in fr
```

For any other language, link the pictures whose names begin with `screen-` to `docs/pictures`, and copy those files beside your drawings before you draw, because one drawing contains a screen.

The drawings are made by another script, so nobody has to redraw them. The script prints all their texts in one list, and the model fills in the list. These commands need Google Chrome and Pillow, as [Art commands](../tools/art/README.md) explains.

```
node tools/art/docs/diagrams.mjs --words
```

Save the list as `tools/art/docs/words/fr.json`, then give it to the model.

```
Each line of this file is an English text of a drawing and an empty French
text. Fill in the French. Use the table of words. Keep each text as short as
the English one or shorter, because it has to fit in a small box. Change
nothing on the left side. Keep the names of commands and programs, such as
ll-bbs. Give back valid JSON.
```

Draw them again, make the files lighter, and look at every picture.

```
node tools/art/docs/diagrams.mjs --in fr
python -I tools/art/docs/lighter.py
```

If a text leaves its box, shorten it in `fr.json` and draw again. The script stops when a text has no translation, and it says which one.

## Step 4: run the check

```
node tools/translated.mjs fr
```

It compares each page with the English one and says what is missing: a heading, a row of a table, a command that changed by one letter, a link that leads nowhere. You should see `same shape` beside each page. Give the other lines to the model and ask it to correct them. Until step 3 is done, the check also says that the links to the new drawings lead nowhere, and that is expected.

This check cannot tell whether a sentence is true or pleasant to read. The next step does that.

## Step 5: give it to a reader

Ask a person who speaks the language to read the pages without the English beside them. Give them these five questions.

1. Which sentences did you read twice?
2. Which words would nobody say?
3. In [Your own board](cloudflare.md), would you know what to type and what you should see at each step?
4. Are the figures, the prices and the dates the same as in English?
5. Do the names of the buttons match the screen?

When the reader is satisfied, mark the pages. The mark records which English text the reader compared.

```
node tools/translated.mjs fr --mark
```

Add a line with the languages under the title of the project guide, in English and in the new language. Then send the change as [Contributing](../CONTRIBUTING.md) explains.

## Keep it up to date

When an English page changes, the check says `the English page changed since it was read`. Give the model the old translation and the new English page, and ask for the smallest change that brings them together. A new translation from nothing would throw away the corrections of your reader.

If a language has nobody left to read it, say so at the top of its pages and link to the English ones. An old guide that admits its age does less harm than one that looks new.

---

Next: [glossary](glossary.md) · [art commands](../tools/art/README.md) · [contents](README.md)
