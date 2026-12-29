# Architecture

This page is for developers. [How the board works](how-it-works.md) says the same things in plain words and pictures.

Follow a request here. Use the [area guides](areas/README.md) to find its window and the [data guide](data.md) to trace a saved record.

## The pieces

![The path of the data: the browser, the front desk, the cabinets and the storeroom](pictures/data-plane.png)

| Piece | Folder | What it does |
|---|---|---|
| The page | [Browser files](../workers/bbs/app) | Draws the Desktop and its windows in the browser. The build splits modules. The User Guide loads its reader on demand. The page uses TypeScript without a framework and the portal film also loads JavaScript. |
| The board | [Board Worker](../workers/bbs/src) | One Cloudflare Worker. It routes requests and serves pages. |
| The seal | `workers/seal` | A second Worker that seals email addresses and sends the letters. It has no store and no public address. |
| The telemetry | `workers/telemetry` | A Worker of its own that listens to the board and keeps its counts. The board can run without it. |
| The library | `hub-core` | The part of a shared library that this board uses, copied as it is, with its version and the print of each file: doors, limits, night copies, owed work, releases. |
| The stand-in | `workers/stand-in` | Plays the mail service, vault and portal on your computer and in the practice place. It never runs with the live board. |

The data lives in Durable Objects, which are small servers with a SQLite store of their own, and in two R2 buckets. `FILES` keeps the files of members and `COPIES` holds [scheduled copies](operator.md#copies).

## The rule behind the rest

> **Each record has one object that writes it, and everybody else asks that object.**

If you remember one thing from this page, take this one. The object handles its writes one after another, so two people cannot change the same record at once and no lock is needed. It is also the first question to ask before a change: who writes this?

Four patterns repeat through the code. Once you have read one of each, the others look familiar.

| Pattern | How it goes | Read one |
|---|---|---|
| A door | Declare the right and the count, read the fields, ask the owner, return the answer | [mail/doors.ts](../workers/bbs/src/mail/doors.ts) |
| A write | Do all of it in one `write`, which also asks for the night copy. All of it is kept, or none | [kept.ts](../workers/bbs/src/kept.ts) |
| Work for somebody else | Record what is owed in that same write. An alarm delivers it, and an identifier lets the receiver recognise a repeat | [mail/person.ts](../workers/bbs/src/mail/person.ts) |
| A new table | Add a numbered step at the end of the list. A released step never changes | [later.ts](../workers/bbs/src/later.ts) |

## Who keeps what

Each row of data has one object that writes it. The others ask that object.

| Object | How many | What it keeps |
|---|---|---|
| `Person` | one for each member | sessions, sealed address, profile, settings, Desktop, letters, drafts, read marks, dates, list of uploads |
| `Conference` | one for each conference | description, rights, posts, shared dates, the lines of the pages that have it open |
| `Room` | one for each chat room | the lines of talk, who is there, who may enter |
| `Board` | one, `board` | the tree of conferences, the open rooms, the notices, the version of all this |
| `Board` | one per lobby, 16 by default | the open lines of the Desktops, and nothing else |
| `Directory` | one | the names that are taken, and the members who chose to be listed |
| `Index` | one, `words-1` | the words of the posts, for the search |
| `Desk` | one | the reports, the decisions and the operator's log |
| `Access` | one | the operators and their rights |
| `Watch` | one | the alerts |
| `PrintIndex` | one for each address | which member a sealed address opens |
| `Tries` | shared counters | uses of counted doors. Sign-in addresses share 64 objects. |
| `Counts` | in telemetry | request and object totals, releases and nightly figures |
| `PostOffice` | in practice | sample letters, calls and portal data |

`Person` and `Conference` use layers. Each layer extends the previous one. The member layers start with [sign-in](../workers/bbs/src/sign/person.ts), add the [Desktop](../workers/bbs/src/desk/person.ts) and other areas, and end with [account closure](../workers/bbs/src/leave/person.ts).

## Request path

The edge can supply an asset directly. For a request that reaches [the Worker](../workers/bbs/src/index.ts), the first path segment selects a branch. The Worker records a fixed label before it checks the country.

```mermaid
flowchart TD
    A[Browser] --> B{Edge serves asset?}
    B -->|Yes| C[Static file]
    B -->|No| D[Board labels request]
    D --> E{Country allowed or health path?}
    E -->|No| F[403]
    E -->|Yes| G{Registered prefix?}
    G -->|Root or other path| H[Page handler]
    G -->|Yes| I{Board settings present?}
    I -->|No| J[503]
    I -->|Yes| K[Match method and path]
    K -->|Unknown| L[404]
    K -->|Known| M[Check host and applicable browser rules]
    M --> N[Check required right and count if specified]
    N --> O[Handler reads fields and asks the owner for data]
```

The [door table](../workers/bbs/doors.txt) lists registered routes. Health is in the entry file. A route without a required right skips the session gate. Handlers can still consult a session and the object applies its own rules. See [service access](../SECURITY.md#service-access).

[Calls between objects](../workers/bbs/src/ask.ts) normally allow five seconds. Joining asks for ten and starting an upload for twenty. The helper multiplies by `PATIENCE` with a minimum factor of one. The [shared door counter](../hub-core/door/count.ts) uses a fixed five seconds.

## Work for another object

A [Kept object](../workers/bbs/src/kept.ts) can record work in the same transaction as the change that requires it. An alarm tries the work again after a temporary failure. Identifiers let the recipient recognise a repeated delivery. Examples include [mail](areas/mail.md), [search updates](areas/search.md) and [erase visits](areas/leave.md). Some mail refusals end delivery. See [the operator’s checks](operator.md#when-a-sign-in-letter-does-not-arrive).

## What is counted

[Telemetry](telemetry.md#how-a-visit-becomes-a-number) shows the three paths as sequences. This map has all of them at once.

```mermaid
flowchart TD
    Runs[Completed board runs] -->|Tail events| Listener[Telemetry listener]
    Listener -->|Add a sum| Counts[Counts object]
    Watch[Board Watch] -->|Read copies and files| Buckets[Two R2 buckets]
    Watch -->|Ask for row count| Access[Access object]
    Watch -->|Send nightly totals| Desk[Private telemetry Desk]
    Window[Telemetry window] -->|Request a graph| Board[Board checks staff operate right]
    Board -->|Ask for a view| Desk
    Desk -->|Save a night or read a view| Counts
```

The [listener](../workers/telemetry/src/hear.ts) receives completed runs outside the response path. It counts requests, errors and times by fixed label, such as `GET /api/conferences/:id`, and calls and row reads and writes by object class. An open line counts on close. Setting an alarm costs a row write outside these totals. An unreadable run or an unsuccessful series of retries can leave a gap.

The [nightly count](../workers/bbs/src/ops/census.ts) reads bucket listings and file headers to count files and bytes. Watch counts its own rows and asks Access directly. For copied objects it uses the newest qualifying list within 17 days. A departed account can still count. An unreadable list can yield zero measured rows. See [retention](../workers/telemetry/stores.txt) and [reading the graphs](telemetry.md).

## Sharing work among readers

A conference numbers its posts. Each reader keeps a mark and exceptions. A new post needs no write to every reader. The browser puts the member’s marks over shared data.

The edge keeps versioned copies of the tree and public material. The [board cache](../workers/bbs/src/board/copies.ts) spaces fresh requests on one machine by one second per key. A closed conference never enters a shared copy. Its readers always ask the conference itself. The tree can show a card for a BBS that accepts requests to join while hiding its activity.

A member’s number and `LOBBIES` choose a lobby. Quiet connections can stay open while an object sleeps. A lobby still visits its connections to send changes and checks seats for private updates. The [page](areas/board.md) applies moves and spreads fresh requests over time if its version still trails. See [capacity](capacity.md) for the measurements, limits and estimates for 100,000 members.

The door of the public pages adds [a mark](../workers/bbs/src/public/shell.ts) to each answer that a browser may keep. The mark is an `ETag` made from the bytes of the page. A browser that sends the same mark back receives `304` with no body. An answer marked `no-store` has no mark. The Worker still builds the page to compare it, so this saves the transfer and leaves the reads as they were.

The object of a member keeps the number of unread letters in memory. [Every write](../workers/bbs/src/mail/box.ts) of that object clears it before and after, except the save of a draft, which cannot change it. An object that wakes counts again from its rows.

## Limits of use

These defaults come from [the settings](../workers/bbs/wrangler.jsonc). [Sign-in](../workers/bbs/src/sign/counts.ts) also has its own limits. The board can delay delivery of a message that reaches the sending limit. A counted door can return `WAIT`. The [sign-in card](areas/sign.md) shows when to ask again.

| Limit | Value |
|---|---|
| Messages during the first day | 12 at once, then one every 20 seconds |
| Messages after the first day | 30 at once, then one every 10 seconds |
| New correspondents during the first week | 10 a day |
| Lines of talk | 5 at once, then one every second |
| One file | 25 MiB |
| All the files of a member | 100 MiB |
| Reports | See [automatic folding](operator.md#reports-and-replies). |

## When the network falls

The page saves selected reads and queued messages on the device when it can. The [mail queue](areas/mail.md) uses a draft number for retries and can return a message to its writer. A message held only on the page disappears when the page closes.

## Releases

Each [release command](operator.md#ship-a-change) selects one place. The [build](../workers/bbs/build.mjs) gives bundled assets names based on their contents and keeps earlier page assets for seven days on an upgrade. Icons retain their names and have a [one-day cache rule](../workers/bbs/src/pages.ts). Tables change by numbered steps. A released step stays unchanged.
