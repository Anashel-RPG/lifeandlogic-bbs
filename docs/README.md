# Documentation

![A 1990s computer showing the Life and Logic BBS Desktop, on the cover of the owner’s guide](pictures/cover.png)

## Where to start

| What you want to do | Where to go |
|---|---|
| Try the board for the first time | [Run it on your own computer](../README.md#run-it-on-your-own-computer) |
| Host a board, even if you’re new to Cloudflare | [Your own board, step by step](cloudflare.md) |
| Understand what happens when you click Send | [How the board works](how-it-works.md) |
| Read the graphs and know what to do about them | [Telemetry](telemetry.md) |
| Run a board day to day | [The operator’s guide](operator.md) |
| Find a command | [The cheat sheet](cheat-sheet.md) |
| Look up a word | [The glossary](glossary.md) |
| Translate the guides | [The translation guide](translating.md) |
| Change the code | [The architecture](architecture.md), then [the area guides](areas/README.md) |

The rest of this page lists every document.

## Use and run a board

| Document | What it covers |
|---|---|
| [Project README](../README.md) | What the board is, and how to try it with sample members |
| [Your own board, step by step](cloudflare.md) | The cost, then ten steps from an empty Cloudflare account to an open board |
| [How the board works](how-it-works.md) | People, roles, storage and the journey of one message, in pictures |
| [Operator’s guide](operator.md) | Settings, daily tasks, reports, updates, backups and faults |
| [Telemetry](telemetry.md) | How to read the Requests, Objects and Files pages |
| [Cheat sheet](cheat-sheet.md) | Every command, address and Cloudflare name on one page |
| [Glossary](glossary.md) | The words used in the project and what they mean |
| [Version 1 features](features.md) | The 130 features, the window where you find each one, and its test |
| [Roadmap](../ROADMAP.md) | Ideas that nobody has built yet, by area and number |
| [Data](data.md) | What the board stores, for how long, and what stays after an account is deleted |
| [Security](../SECURITY.md) | How to report a vulnerability privately, and how members are protected |
| [Capacity](capacity.md) | Estimated usage and cost for a board with 100,000 members |
| [Translation guide](translating.md) | How to translate these guides with an OpenAI model and have the result checked |
| [History](history.md) | Bulletin boards, from telephone lines to a Desktop with windows |

## Change the board

| Document | What it covers |
|---|---|
| [Contributing](../CONTRIBUTING.md) | How the code is organized and what to run before you send a change |
| [Architecture](architecture.md) | How requests are handled, and which part of the code can write each record |
| [Area guides](areas/README.md) | The files, data and tests behind each part of the board |
| [Interface kit](../workers/bbs/app/kit/README.md) | The windows, buttons and lists to use when you build a screen |
| [Visual themes](../workers/bbs/app/looks/README.md) | The style sheets of the three themes, called looks in the code |
| [Art credits](../ART.md) | Who or what made each picture and font, and the licence that applies |
| [How to rebuild the art](../tools/art/README.md) | The commands, and the original files they need |
| [Where the art comes from](../tools/art/PROVENANCE.md) | The history of each set of icons, from the first sketch to the corrections |
| [Bug report form](../.github/ISSUE_TEMPLATE/fault.md) | What to include when something doesn’t work |
| [Feature request form](../.github/ISSUE_TEMPLATE/feature.md) | How to describe what you’d like the board to do |
| [Pull request form](../.github/pull_request_template.md) | What to write when you send a change |

## Area guides

Each guide follows one action through the code. Choose the part of the board you want to change.

| Part of the board | Guides |
|---|---|
| Accounts | [Sign-in](areas/sign.md), and [copying or deleting an account](areas/leave.md) |
| Pages and Desktop | [Public addresses](areas/public.md), [the Desktop](areas/desk.md) and [the text of the interface](areas/words.md) |
| Shared data | [Request formats](areas/shapes.md) and [the list of conferences](areas/board.md) |
| Discussions | [Conferences](areas/conf.md), [mail](areas/mail.md) and [chat](areas/chat.md) |
| Member tools | [Profiles](areas/people.md), [the calendar](areas/dates.md) and [search](areas/search.md) |
| Files and connections | [Files](areas/files.md) and [the connected agent](areas/agent.md) |
| Operator’s Console | [Reports, members and Telemetry](areas/ops.md) |
