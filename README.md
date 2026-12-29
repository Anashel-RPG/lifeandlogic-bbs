# Life and Logic BBS

> In other languages: [Français](docs/fr/README.md) · [한국어](docs/ko/README.md). They are translations, and the English text is the reference.

![The cover of the owner’s guide, with a compact computer from the 1990s showing the board](docs/pictures/cover.png)

## What it is

Life and Logic BBS is a bulletin board like those of the 1990s, and it opens in a web browser. Each member finds a Desktop with a MailBox, discussions, chat rooms, a calendar, a directory of people and a library of files. The windows move, the icons wait for a double-click, and News arrives in the home folder.

![A member’s Desktop, with the home folder open and a flag on each place that has something new](docs/pictures/screen-desktop.png)

You can visit without an account and read the discussions that are open to everybody. To take part, you give an email address and the board sends you a link. There is no password to remember.

- **Discuss.** Each conference has its own rights: who reads, who writes, who approves and who looks after the place.
- **Write.** History shows who has read a letter. Unsend asks for the copies back from readers who have not filed them.
- **Belong.** A member can open a BBS of their own, choose its look and decide who enters.
- **Read anywhere.** The board works on a phone, with the keyboard alone, and shows saved pages when the network is gone.
- **Choose your language.** The windows and the letters speak English, French and Korean. The French and the Korean are translations, and the English is the reference.
- **Look after it.** [Telemetry](#telemetry-know-how-your-board-is-doing) shows the operators how busy, how quick and how full the board is, without naming anybody.
- **Leave.** Members can download a copy of their account or delete it. [Some records remain](docs/data.md#what-stays).

You can also run one yourself. The board lives on Cloudflare, a company that rents space on computers all over the world, so there is no machine to buy or to keep awake.

## Choose your guide

| You are | Start here |
|---|---|
| Curious, and want to see it | [Run it on your own computer](#run-it-on-your-own-computer). It is free and needs no account. |
| New to Cloudflare, and want a board of your own | [Your own board, step by step](docs/cloudflare.md). It explains every word as it comes. |
| Wondering how it all fits together | [How the board works](docs/how-it-works.md), in pictures. |
| Looking after a board | [The operator’s guide](docs/operator.md) for the daily work, and [Telemetry](docs/telemetry.md) for the figures. |
| A developer | [Architecture](docs/architecture.md), then [the area guides](docs/areas/README.md). |
| Translating the guides | [Translate the guides](docs/translating.md), with the instructions to give to an OpenAI model. |
| Coming back after a while | [The cheat sheet](docs/cheat-sheet.md), with the commands on one page. |
| Stuck on a word | [The glossary](docs/glossary.md). |

[All the documentation](docs/README.md) is on one page of contents.

## Telemetry: know how your board is doing

![The Requests page of the Telemetry window, with five numbered notes](docs/pictures/telemetry-window.png)

A board of your own raises three questions. Are people able to use it? Is it quick? What is filling up? The operators have a window that answers them, with nothing to install and no company involved other than Cloudflare.

| Page | What you learn | When it helps |
|---|---|---|
| **Requests** | How many visits, how many failed, and how long the answers took, for the hour, the day or 90 days | Somebody says that the board is slow |
| **Objects** | How much work each part of the board does | You wonder what your Cloudflare bill is made of |
| **Files** | The weight of the photos, the sounds, the documents and the night copies | You plan the next three months |

A mark on the graph shows each new version, so you can see whether a release changed anything.

**It costs the visitor no time.** The counting begins when the answer has already left.

![A sequence in nine steps: the visitor receives the page, and only then does the listener count the visit](docs/pictures/sequence-visit.png)

**It counts visits and never people.** The listener keeps the label of the door, the result and the time. It never reads names, email addresses, messages, file names, network addresses or countries.

[The telemetry guide](docs/telemetry.md) explains every figure, gives a check of five minutes for each week, and says what to do when a figure looks wrong. To see the window now, sign in to the practice board below as `operator@example.test`.

## Run it on your own computer

You need two free programs: [Node.js](https://nodejs.org) version 24, which runs the board, and [git](https://git-scm.com), which fetches it. Open a terminal, the window where you type commands (Terminal on a Mac, PowerShell on Windows), and enter these lines one at a time.

```
git clone https://github.com/Anashel-RPG/lifeandlogic-bbs.git board
cd board
npm ci
node tools/practice.mjs
```

The first line copies the board into a folder named `board`. The second enters that folder. The third fetches the parts that the board needs. The last one opens a practice board with invented members, and nothing leaves your computer.

### Read a discussion

1. Leave the terminal open. Follow the `Open` line to the temporary board on `localhost`, which means your own computer. The browser warns you about the certificate, because the board made it a moment ago for this visit. Accept the warning only for that local address.
2. Choose **Connect…**, enter `alex@example.test` and press **Send the link**.
3. Look at the terminal. The letter arrives there, with a link. Open the newest link for that address in the same browser. If no link appears, check the wait on the sign-in card before you ask again. A confirmation acknowledges the request. It does not guarantee a new letter.
4. Double-click **Bulletin Boards** and open **Harbour Watch**. Open **Beacon test schedule**. Jo Park asks who can listen from the old wharf. Open **Re: Beacon test schedule** to read Mara Chen’s reply. Use the pencil to write a message.
5. Choose **Help → User Guide** for the other windows. Choose **File → Sign Out** to change members.

![The Harbour Watch window: the messages on the left, and the message of Jo Park on the right](docs/pictures/screen-conference.png)

| Sample address | Member |
|---|---|
| `operator@example.test` | Night Desk can open **Service → Operator’s Console**. |
| `alex@example.test` | Alex Grant |
| `mara@example.test` | Mara Chen |
| `jon@example.test` | Jon Bell |
| `jo@example.test` | Jo Park |
| `lea@example.test` | Lea Klein |

Ctrl+C stops the board and deletes the temporary files. Use `node tools/practice.mjs --empty` to start without the sample members and discussions. Anyone can join it and `operator@example.test` is the operator. Use `node tools/practice.mjs --port 8443` to choose a port.

If you plan to change the code, run `npm test` too. Allow about five minutes. Some tests interrupt the board on purpose, so you may see “uncaught exception”, “NOSENTRY” or “console warning”. Check the test results and the final style sheet tests for `fail 0`.

## Put it on your own account

![The road to your own board, in ten steps](docs/pictures/set-up.png)

[Your own board, step by step](docs/cloudflare.md) takes you from an empty Cloudflare account to an open board. It says what each step is for, what you should see, and what to do when you see something else. If you already know Cloudflare, [the operator’s guide](docs/operator.md#put-a-board-online) gives the same steps in short form. A new board starts closed, so you can look around before anybody else comes in.

## How the data moves

![The path of the data: the browser, the front desk, the cabinets and the storeroom](docs/pictures/data-plane.png)

Every request comes to one program, `ll-bbs`, which works like the front desk of an office. Behind it, each member, each conference and each chat room has a small store of its own, with one clerk who is the only one to write in it. Photos and night copies go to a storeroom. A second program sends the sign-in letters, and a third counts visits after they are over.

[How the board works](docs/how-it-works.md) follows one message through this picture. [Architecture](docs/architecture.md) gives the exact version, and [Capacity](docs/capacity.md) estimates what 100,000 members would ask of it.

## Map of the code

| Folder | What is in it |
|---|---|
| [`workers/bbs/src`](workers/bbs/src) | the board: one folder for each area, such as `mail`, `conf`, `chat` and `files` |
| [`workers/bbs/app`](workers/bbs/app) | the page: the windows, the menus, the three looks |
| [`workers/bbs/doors.txt`](workers/bbs/doors.txt) | each registered route, with its right and its count |
| [`workers/bbs/stores.txt`](workers/bbs/stores.txt) | the board’s storage and erasure register |
| [`workers/seal`](workers/seal) | a second Worker, which seals the email addresses and sends the letters |
| [`workers/telemetry`](workers/telemetry) | the counts and graphs for operators |
| [`workers/stand-in`](workers/stand-in) | the practice mail service, vault and portal |
| [`hub-core`](hub-core) | the part of a shared library that this board uses, copied as it is, with its version and the print of each file: doors, limits, night copies, releases |
| [`test`](test) | the server and page tests |
| [`tools`](tools) | the practice place, the acceptance run, the scan for keys, the drawings |

## Security

[SECURITY.md](SECURITY.md) says how to report a fault in private, what protects the members, and what the board does not do. Private messages are not encrypted from end to end.

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) says how the code is written and what to run before you send a change. The [130 features](docs/features.md) of version 1 are listed with their tests, and those of [ROADMAP.md](ROADMAP.md) are open to anybody. [History](docs/history.md) tells where the list comes from.

## Licence

The code is under the [MIT licence](LICENSE). The drawings and Harbour System are under [CC BY 4.0](LICENSE-ART), and the User Guide also uses EB Garamond under the [SIL Open Font License](workers/bbs/app/guide/type/OFL.txt). [Art credits](ART.md) give the sources. [NOTICE](NOTICE) names the owners of the products of the time.
