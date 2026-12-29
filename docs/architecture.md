# Architecture

This page is for developers. It follows a request through the code, and shows which part of the board can write each record. If you don’t write code, [How the board works](how-it-works.md) covers the same ground with pictures.

To find the files behind a window, use [the area guides](areas/README.md). To follow a stored record, use [the data guide](data.md).

**On this page:** [The parts](#the-parts) · [One writer for each record](#one-writer-for-each-record) · [Who keeps what](#who-keeps-what) · [Request path](#request-path) · [Work for another object](#work-for-another-object) · [What is counted](#what-is-counted) · [Sharing work among readers](#sharing-work-among-readers) · [Limits of use](#limits-of-use) · [Without a connection](#without-a-connection) · [Releases](#releases)

## The parts

![How a request travels from the browser to the board, its data and its files](pictures/data-plane.png)

| Part | Folder | What it does |
|---|---|---|
| The page | [Browser files](../workers/bbs/app) | Draws the Desktop and its windows. It’s written in TypeScript, without a framework. The build splits it into modules, and the User Guide only loads its reader when somebody opens it. The film in the portal loads some JavaScript of its own |
| The board | [Board Worker](../workers/bbs/src) | A Cloudflare Worker that routes the requests and serves the pages |
| The seal | `workers/seal` | A second Worker, which encrypts email addresses and sends the emails. It stores nothing and has no public address |
| Telemetry | `workers/telemetry` | A separate Worker that counts requests. The board can run without it |
| The library | `hub-core` | The parts of a shared library that the board uses: routes, limits, backups, work to finish later and releases. It’s copied here with its version number and a checksum for each file |
| The stand-in | `workers/stand-in` | Replaces the email service, the Secrets Store and the portal on your computer and on the practice board. It never runs with the live board |

The data is stored in Durable Objects, each with its own SQLite database, and in two R2 buckets. `FILES` holds the members’ files and `COPIES` holds the [nightly backups](operator.md#backups).

## One writer for each record

> **Each record can be written by one object only. Every other part of the board asks that object.**

This is the most important rule in the code. An object handles its changes one at a time, so two people can’t change the same record at once, and the code doesn’t need locks. Before you change anything, find out which object writes the record.

Four patterns appear throughout the code. Read one example of each, and you’ll recognize the others.

| Pattern | How it works | Example |
|---|---|---|
| A route, called a door in the code | Declares the right it needs and the counter that limits it, reads the fields, asks the object that owns the record, and returns the answer | [mail/doors.ts](../workers/bbs/src/mail/doors.ts) |
| A change to the data | Everything happens in one `write`, which also requests the nightly backup. Either all of it is saved or none of it is | [kept.ts](../workers/bbs/src/kept.ts) |
| Work for another object | The task is saved in that same write, and an alarm delivers it. An identifier lets the other object recognize a repeated delivery | [mail/person.ts](../workers/bbs/src/mail/person.ts) |
| A new table | Add a numbered step at the end of the list. Never change a step that has been released | [later.ts](../workers/bbs/src/later.ts) |

## Who keeps what

| Object | How many | What it stores |
|---|---|---|
| `Person` | One for each member | Sessions, encrypted email address, profile, settings, Desktop, private messages, drafts, what has been read, calendar dates and the list of uploads |
| `Conference` | One for each conference | Description, roles, posts, shared dates, and the connections of the pages that have it open |
| `Room` | One for each chat room | The chat lines, who is there and who can enter |
| `Board` | One, named `board` | The tree of conferences, the open rooms, the notices and the version number of all this |
| `Board` | One for each lobby, 16 by default | The connections of the open Desktops only |
| `Directory` | One | The names already taken, and the members who chose to be listed |
| `Index` | One, `words-1` | The words of the posts, for search |
| `Desk` | One | The reports, the decisions and the operator’s log |
| `Access` | One | The operators and their rights |
| `Watch` | One | The alerts |
| `PrintIndex` | One for each address | The member who signs in with that address |
| `Tries` | Shared counters | How often each limited route has been used. Sign-in addresses share 64 objects |
| `Counts` | In the Telemetry Worker | Totals for requests and objects, the versions of the board and the nightly numbers |
| `PostOffice` | On the practice board | Sample emails, calls and portal data |

`Person` and `Conference` are built in layers, where each one extends the layer before it. For a member, the layers start with [sign-in](../workers/bbs/src/sign/person.ts), continue with [the Desktop](../workers/bbs/src/desk/person.ts) and the other areas, and end with [closing the account](../workers/bbs/src/leave/person.ts).

## Request path

Cloudflare can deliver a static file directly. Every other request reaches [the Worker](../workers/bbs/src/index.ts), which chooses a branch from the first part of the address. It records a fixed label for the request before it checks the visitor’s country.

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

[The list of routes](../workers/bbs/doors.txt) shows every registered route. `/health` is in the entry file. If a route doesn’t require a right, the Worker doesn’t check the session first. The code of that route can still look at the session, and the object applies its own rules. See [Service access](../SECURITY.md#service-access).

A [call from one object to another](../workers/bbs/src/ask.ts) usually has five seconds to answer. Joining the board has ten, and starting an upload has twenty. These times are multiplied by `PATIENCE`, which can’t make them shorter. The [counter shared by the routes](../hub-core/door/count.ts) always has five seconds.

## Work for another object

A change in one object often means work for another one, such as delivering a message. A [`Kept` object](../workers/bbs/src/kept.ts) saves that work in the same transaction as the change. If the delivery fails for a temporary reason, an alarm tries it again. An identifier lets the receiving object recognize a repeated delivery.

[Mail](areas/mail.md), [search updates](areas/search.md) and [the cleanup of a deleted account](areas/leave.md) all work this way. Some refusals from the email service are final, and the board then stops trying. [The operator’s guide](operator.md#when-a-sign-in-email-doesnt-arrive) lists what to check.

## What is counted

This diagram shows how the numbers in the Telemetry window are collected and read. [The Telemetry guide](telemetry.md#how-requests-are-counted) shows the same three paths one at a time.

```mermaid
flowchart TD
    Runs[Completed board runs] -->|Tail events| Listener[ll-bbs-telemetry]
    Listener -->|Add a sum| Counts[Counts object]
    Watch[Board Watch] -->|Read copies and files| Buckets[Two R2 buckets]
    Watch -->|Ask for row count| Access[Access object]
    Watch -->|Send nightly totals| Desk[Private telemetry Desk]
    Window[Telemetry window] -->|Request a graph| Board[Board checks staff operate right]
    Board -->|Ask for a view| Desk
    Desk -->|Save a night or read a view| Counts
```

[Telemetry](../workers/telemetry/src/hear.ts) receives each request after the board has answered it. It counts requests, errors and response times under a fixed label, such as `GET /api/conferences/:id`. For each class of object, it counts the calls and the rows read and written. A live connection is counted when it closes. Setting an alarm costs one written row that isn’t in these totals. A request that Telemetry can’t read, or a batch that it fails to save after several tries, leaves a gap.

[The nightly count](../workers/bbs/src/ops/census.ts) reads the lists of the two buckets and the first bytes of the backups to count files and bytes. `Watch` counts its own rows and asks `Access` for its count. For the objects that have backups, it uses the newest complete list from the last 17 days, so an account that was just deleted can still be counted. If it can’t read a list, the number of rows can show as zero. See [how long each number is kept](../workers/telemetry/stores.txt) and [how to read the graphs](telemetry.md).

## Sharing work among readers

**Unread messages.** A conference numbers its posts. Each reader has a bookmark, plus a list of exceptions, so a new post doesn’t need a write for every reader. The browser combines the member’s bookmark with the data that everybody shares.

**Shared copies.** Cloudflare keeps copies of the conference tree and of public content, each with a version. On one machine, the [board’s cache](../workers/bbs/src/board/copies.ts) asks for the same content at most once per second. A private conference is never copied this way, so its readers always ask the conference itself. The tree can still show the card of a BBS that accepts requests to join, without its activity.

**Lobbies.** The member’s number and the setting `LOBBIES` decide which lobby a Desktop connects to. Quiet connections can stay open while the object sleeps. To send an update, the lobby goes through its connections, and checks each member’s access when the update is private. The [page](areas/board.md) applies the changes it receives. If its version is still behind, it asks for fresh data after a random delay, so the pages don’t all ask at once. [The capacity study](capacity.md) has the measurements, the limits and the estimates for 100,000 members.

**Pages that haven’t changed.** The public pages add an [`ETag`](../workers/bbs/src/public/shell.ts), calculated from the bytes of the page, to each answer that a browser can keep. A browser that sends the same tag back receives `304` without a body. Answers marked `no-store` don’t have one. The Worker still builds the page to compare it, so this saves the transfer but not the reads.

**The unread count.** `Person` keeps the number of unread messages in memory. [Every write](../workers/bbs/src/mail/box.ts) to that object clears it before and after, except when a draft is saved, because a draft can’t change it. When the object wakes up, it counts again from its rows.

## Limits of use

These are the default values, from [the settings](../workers/bbs/wrangler.jsonc). [Sign-in](../workers/bbs/src/sign/counts.ts) has its own limits as well. When a member reaches the sending limit, the board can deliver the message later. A limited route can also answer `WAIT`. For sign-in, the [card on the page](areas/sign.md) says when to ask again.

| Limit | Value |
|---|---|
| Messages during the first day | 12 at once, then one every 20 seconds |
| Messages after the first day | 30 at once, then one every 10 seconds |
| New correspondents during the first week | 10 a day |
| Chat lines | 5 at once, then one every second |
| Size of one file | 25 MiB |
| All the files of a member | 100 MiB |
| Reports | See [how items are folded automatically](operator.md#reports-and-replies) |

## Without a connection

When it can, the page saves some of what the member reads, and the messages waiting to be sent, on the device. The [mail queue](areas/mail.md) uses the number of the draft when it tries again, and can return a message to its writer. If the browser couldn’t save a message on the device, that message is lost when the page closes.

## Releases

Each [release command](operator.md#send-a-new-version-online) sends one board online, either the practice board or the live one. The [build](../workers/bbs/build.mjs) names each bundled file after its contents. After an update, it keeps the files of the version before for seven days, for the pages that are still open. Icons keep their names, and browsers can [keep them for one day](../workers/bbs/src/pages.ts). Tables change by numbered steps, and a released step never changes.
