# Contributing

You can send a small repair directly as a pull request. For a larger change, please open an issue first, so we can agree on what it should do before you write it.

If you’re looking for something to build, choose an idea from [the roadmap](ROADMAP.md) or suggest one with the [feature request form](.github/ISSUE_TEMPLATE/feature.md). If something doesn’t work, use the [bug report form](.github/ISSUE_TEMPLATE/fault.md). [Report security problems privately](SECURITY.md).

## Your first change

Start by [running the board on your own computer](README.md#run-it-on-your-own-computer). Then find the window you want to change in [the area guides](docs/areas/README.md), which tell you where its files are. The folders of the page and of the tests don’t always have the same name as the server folder. The portal screens, for example, use the server folder `agent`.

For a good example, follow [a draft](docs/areas/mail.md) from the **New Message** window to the place where it’s saved. When you change something like this, check it on a second device as well as in the window you’re using. Every new behaviour needs a test.

Build screens with the controls of the [interface kit](workers/bbs/app/kit/README.md) and the styles of the [visual themes](workers/bbs/app/looks/README.md).

Two expressions in the code comments may surprise you. “The model” is the original drawing of the page, without a server, which isn’t in this repository. “Version 1” means the [features already released](docs/features.md).

## Generated lists

Some files are built by a script, so don’t edit them by hand. Edit their source, then run `node tools/assemble.mjs`.

| What you edit | What the script writes |
|---|---|
| The table of routes in [`index.ts`](workers/bbs/src/index.ts) and the route file of each area | [The list of routes](workers/bbs/doors.txt) |
| The names of routes and the exported object classes | [The names used by Telemetry](workers/telemetry/src/lists.json) |
| [The common stores](workers/bbs/src/stores.txt) and `workers/bbs/src/<area>/stores.txt` | [The register of stored data](workers/bbs/stores.txt) |
| `test/<area>/bites.json` | [The list of planted faults](test/bites.json) |

**To add a route,** which the code calls a door, write it in the route file of its area, then add it to the [table of the board](workers/bbs/src/index.ts). Say what it receives, which right it needs and which counter limits it.

**To store something new,** describe it in the `stores.txt` of its area: who reads it, how long it’s kept and what happens to it when an account is deleted. Only the [owner of a record](docs/architecture.md#who-keeps-what) can write it. [A check](hub-core/check/kept.ts) reports any store that isn’t described.

**To protect people with a rule,** plant a fault, a small deliberate change that breaks the rule, and make sure a test catches it. `npm run bites` runs those tests. The [script](tools/assemble.mjs) also checks that the text of each planted fault appears exactly once in its file.

To see whether a list is out of date without changing it, run `node tools/assemble.mjs --check`.

The first line of a code file names the rules it follows, such as `// follows: door, need`, and `npm run check` reads it. Leave these comments as they are. Some declaration files begin with an ordinary comment instead.

The library in `hub-core` is a copy with its own version number and a checksum for each file. To suggest a change to it, open an issue.

## Choose a check

| What you want to check | How |
|---|---|
| Your files, as they are now | `npm test` builds the page, runs the tests and checks the style sheets. It takes about five minutes. Some tests make the board fail on purpose, so error messages are normal. Look for zero failures in each summary |
| One window | [Open one screen](workers/bbs/app/kit/README.md#to-look-at-one-screen) in a browser with sample answers |
| The numbers in the list of features | `node tools/scan/features.mjs` checks the [two lists](docs/features.md) and the tests they name |
| The whole board, the way a person uses it | [The acceptance tests](tools/accept.mjs) run numbered [scripts](tools/accept/order.mjs). They need a private folder with a file named `ACCEPT.md`, which isn’t in this repository |

## Before you send a change

1. Commit the change in your copy.
2. Run `npm run check`. It installs your last commit in an empty folder, then checks the rules, the types, the tests and the build.
3. Run `node tools/scan.mjs --open`. It looks through the files and the history for keys, personal paths, addresses and hidden data in pictures. If you changed the scan itself, run `npm run scan:test` too.
4. In the [pull request](.github/pull_request_template.md), say what changes for the person using the board, which checks you ran and what they showed.

Use invented people in tests and examples, with addresses that end in `example.com` or `example.test`.

## Text

Write the text of the board in plain English and full sentences. An error message says what happened and what the person can do next.

## Pictures

Tell us who or what drew each picture, and with which tool. [The art credits](ART.md) explain why.

## Licence of what you send

Your code is under the MIT License and your pictures are under CC BY 4.0, like the rest of the project.
