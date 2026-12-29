# Life and Logic BBS

> Also available in [Français](docs/fr/README.md) and [한국어](docs/ko/README.md). If a translation says something different, follow the English text.

![A 1990s computer showing the Life and Logic BBS Desktop, on the cover of the owner’s guide](docs/pictures/cover.png)

## What it is

Life and Logic BBS is a bulletin board system in the style of the 1990s that runs in a web browser. Members get a Desktop with their mail, discussions, chat rooms, a shared calendar, a member directory and a file library. You drag windows around and double-click icons to open them, the way you did on a computer of that time.

![Alex Grant’s Desktop. Red flags mark the mail, the discussions and the news that Alex hasn’t read yet](docs/pictures/screen-desktop.png)

Anyone can read the public discussions without an account. To write, you enter your email address and open the sign-in link that the board sends you. There’s no password to remember.

- **Join discussions.** Discussions happen in conferences. The person in charge of a conference decides who can read it, who can post and who approves messages.
- **Send private mail.** History tells you when each person opened your message. If you sent it by mistake, Unsend takes it back from everyone who hasn’t moved it to a folder.
- **Create a BBS of your own.** Any member can open a smaller BBS inside the board, with its own welcome page, look and conferences, and decide who can join.
- **Use it where you like.** The board works on a phone, with the keyboard alone, and in English, French or Korean. If you lose your connection, you can still read the pages your browser has saved.
- **Take your data with you.** You can download a copy of your account, and you can delete it. [A few records stay after a deletion](docs/data.md#what-stays).

You can also host the whole board for your own community. It runs on [Cloudflare](https://www.cloudflare.com), a company that hosts websites and programs, so you don’t need a server at home. A small board should cost about $5 a month, plus the domain name.

## Find the right guide

| What you want to do | Where to go |
|---|---|
| Try the board | [Run it on your own computer](#run-it-on-your-own-computer), with sample members and messages. It’s free, and you don’t need a Cloudflare account. |
| Host a board for the first time | [Your own board, step by step](docs/cloudflare.md). In ten steps, you’ll connect a domain, test your board and open it to members. |
| Understand how it works | [How the board works](docs/how-it-works.md) follows one message from the moment somebody clicks Send. |
| Run a board day to day | [The operator’s guide](docs/operator.md) covers members, reports, backups and updates. |
| Check errors, speed and storage | [Telemetry](docs/telemetry.md) explains each graph and what to do when a number looks wrong. |
| Change the code | Start with [the architecture](docs/architecture.md), then use [the area guides](docs/areas/README.md) to find the files behind each feature. |
| Translate the guides | [The translation guide](docs/translating.md) includes the instructions to give an OpenAI model and a checklist for the person who reviews its work. |
| Find a command | [The cheat sheet](docs/cheat-sheet.md) has all of them on one page. |
| Look up a word | [The glossary](docs/glossary.md) |

The [documentation index](docs/README.md) lists every page.

## Run it on your own computer

Install [Node.js](https://nodejs.org) 24 and [Git](https://git-scm.com). Both are free. Then open Terminal on a Mac, or PowerShell on Windows, and run these commands one at a time.

```
git clone https://github.com/Anashel-RPG/lifeandlogic-bbs.git board
cd board
npm ci
node tools/practice.mjs
```

The first two commands copy the project into a folder named `board` and move you into it. `npm ci` installs the packages it needs. The last command starts a practice board on your computer, with sample members and discussions.

### Read a discussion

1. Leave the terminal open. Copy the address that follows `Open` and paste it into your browser. The browser will warn you that it doesn’t recognize the certificate, because the practice board created that certificate on your computer. Accept the warning for this `localhost` address only.
2. Click **Connect…**, enter `alex@example.test` and click **Send the link**.
3. Go back to the terminal, where the practice board prints its emails. Open the sign-in link in the same browser. If no link appears, the sign-in window tells you when you can ask for another one.
4. Double-click **Bulletin Boards**, then **Harbour Watch**. Open “Beacon test schedule”, a question from Jo Park, one of the sample members. Mara Chen’s reply is just below it. Click the pencil to write a message of your own.
5. For help with the other windows, choose **Help → User Guide**. To sign in as somebody else, choose **File → Sign Out** first.

![The Harbour Watch conference, with the list of messages on the left and Jo Park’s question open on the right](docs/pictures/screen-conference.png)

| Sample address | Member |
|---|---|
| `operator@example.test` | Night Desk, the operator. This account can open **Service → Operator’s Console**. |
| `alex@example.test` | Alex Grant |
| `mara@example.test` | Mara Chen |
| `jon@example.test` | Jon Bell |
| `jo@example.test` | Jo Park |
| `lea@example.test` | Lea Klein |

Press Ctrl+C in the terminal to stop the board. Its files are deleted when it stops, so you start fresh each time.

Two options can help. `node tools/practice.mjs --empty` starts a board with no members or messages, where you can sign up with any address and `operator@example.test` is still the operator. `node tools/practice.mjs --port 8443` lets you choose the port.

## Host your own board

![The ten steps from an empty Cloudflare account to an open board](docs/pictures/set-up.png)

[Your own board, step by step](docs/cloudflare.md) is written for someone who has never used Cloudflare. Each step tells you what to type, what you should see, and what to do if you see something else. If you already know Cloudflare, use [the shorter version in the operator’s guide](docs/operator.md#put-a-board-online).

A new board is closed to the public. Only you and the people you invite can join, so you have time to look around and set things up before you open it.

## See how your board is doing

![The Requests page of the Telemetry window, with notes on how to read it](docs/pictures/telemetry-window.png)

If you run a board, the Telemetry window shows you whether it’s working well. It’s part of the project and runs on your own Cloudflare account, so there’s no other service to sign up for. Open it from **Service → Operator’s Console → Telemetry**.

| Page | What it shows | When to look at it |
|---|---|---|
| **Requests** | The number of requests, errors and response times for the past hour, the past day or the past 90 days | Someone tells you the board is slow |
| **Objects** | How often each part of the board, such as mail, conferences or chat, reads and writes data | You want to know what’s driving your Cloudflare bill |
| **Files** | The space used by photos, sounds, documents and nightly backups | You’re planning your storage costs |

A dashed line on the graph marks each new version of the board, so you can compare errors and response times before and after an update.

The board always answers the visitor first. Telemetry counts the request afterwards, so nobody waits for it.

![What happens when someone opens a discussion: the page arrives first, then Telemetry counts the request](docs/pictures/sequence-visit.png)

For each request, Telemetry records which kind of page or action was asked for, whether it worked and how long it took. It doesn’t read names, email addresses, messages, file names, network addresses or countries.

[The telemetry guide](docs/telemetry.md) includes a five-minute check to do each week. To try the window now, start the practice board and sign in as `operator@example.test`.

## How it’s built

![How a request travels from the browser to the board, its data and its files](docs/pictures/data-plane.png)

The board is a set of Cloudflare Workers, which are programs that run in Cloudflare’s data centres.

- `ll-bbs` answers the browser. It checks who is asking and what they’re allowed to do.
- `ll-bbs-seal` encrypts email addresses and sends the board’s emails.
- `ll-bbs-telemetry` counts requests, if you turn it on.

Every member, conference and chat room has its own Durable Object, a small database that handles one change at a time. Two people can’t overwrite each other’s changes. Photos, documents and nightly backups are stored in R2, Cloudflare’s file storage.

[How the board works](docs/how-it-works.md) explains this with pictures. [The architecture](docs/architecture.md) has the technical detail, and [the capacity study](docs/capacity.md) estimates what a board with 100,000 members would cost.

## Find your way in the code

| Path | What it contains |
|---|---|
| [`workers/bbs/src`](workers/bbs/src) | The server code of the board, with one folder per feature, such as `mail`, `conf`, `chat` and `files` |
| [`workers/bbs/app`](workers/bbs/app) | The code that runs in the browser: windows, menus and the three visual themes |
| [`workers/bbs/doors.txt`](workers/bbs/doors.txt) | The list of routes, which the code calls doors, with the permission each one needs |
| [`workers/bbs/stores.txt`](workers/bbs/stores.txt) | The list of everything the board stores, who can read it and how it’s deleted |
| [`workers/seal`](workers/seal) | The Worker that encrypts email addresses and sends the board’s emails |
| [`workers/telemetry`](workers/telemetry) | The Worker that counts requests and prepares the graphs |
| [`workers/stand-in`](workers/stand-in) | Stand-ins for the email service, the stored keys and a connected website, so a practice board never sends a real email |
| [`hub-core`](hub-core) | A library of common code for routes, limits, backups and releases, copied here with its version number and a checksum for each file |
| [`test`](test) | The tests for the server and the browser code |
| [`tools`](tools) | The practice board, the acceptance tests, the scan for leaked keys and the scripts that draw the pictures |

## Security

[The security policy](SECURITY.md) explains how to report a vulnerability privately, how members are protected, and where that protection ends. Private messages aren’t end-to-end encrypted.

## Contribute

[The contribution guide](CONTRIBUTING.md) explains how the code is organized and what to run before you send a change. Version 1 has [130 features](docs/features.md), each listed with its test. If you’re looking for something to build, choose an idea from [the roadmap](ROADMAP.md). [The history page](docs/history.md) explains where the list of features comes from.

After you change the code, run `npm test`. It takes about five minutes. Some tests make the board fail on purpose, so messages such as “uncaught exception” are normal. What counts is the summary of each group of tests, which should show no failures.

## Licence

The code is under the [MIT licence](LICENSE). The artwork and the Harbour System font are under [CC BY 4.0](LICENSE-ART). The User Guide also uses the EB Garamond font, under the [SIL Open Font License](workers/bbs/app/guide/type/OFL.txt). [The art credits](ART.md) say who or what made each picture, and [NOTICE](NOTICE) names the owners of the trademarks mentioned in the project.
