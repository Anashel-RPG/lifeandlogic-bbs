# Telemetry

The Telemetry window tells operators whether their board is working well. It shows how many requests the board receives, how many fail, how long the answers take and how much space the files use. It only shows totals, so it can’t tell you who visited or what they wrote.

**On this page:** [Open Telemetry](#open-telemetry) · [The Requests page](#the-requests-page) · [The Objects page](#the-objects-page) · [The Files page](#the-files-page) · [A five-minute weekly check](#a-five-minute-weekly-check) · [How requests are counted](#how-requests-are-counted) · [Who can see the numbers](#who-can-see-the-numbers) · [The nightly count](#the-nightly-count) · [How long the numbers are kept](#how-long-the-numbers-are-kept) · [When a number looks wrong](#when-a-number-looks-wrong) · [Turn Telemetry on or off](#turn-telemetry-on-or-off)

## Open Telemetry

Sign in as an operator, then choose **Service → Operator’s Console → Telemetry**. The window has three pages: **Requests**, **Objects** and **Files**.

You can try it on the [practice board](../README.md#read-a-discussion) on your own computer. Sign in as `operator@example.test`. The graph will be almost empty, because the count begins when you start the board.

![The Operator’s Console, with its Telemetry button](pictures/screen-console.png)

## The Requests page

A request is one question from a browser to the board. Opening a window usually sends several.

![The Requests page, with five numbered notes that explain it](pictures/telemetry-window.png)

**The four large numbers** sum up the period you chose.

| Number | What it means | How to read it |
|---|---|---|
| Requests | How many requests the board received | Compare it with the same hour on another day |
| Errors | How many requests failed because of a fault in the board | It should be zero, or close to it. A visitor who closes the page early doesn’t count as an error |
| Typical time | Half of the answers were faster than this | This is what most people experience. Under 100 ms feels immediate |
| Where the slowest tenth begins | One answer in ten took longer than this | This is what the least lucky visitors experience. It often rises before the typical time does |

One millisecond (ms) is a thousandth of a second. The times are estimates and can be off by several percent.

**The graph** has one column for each minute, quarter hour or day. The last column looks short because it’s still filling up. A dashed vertical line marks a new version of the board. If errors start at a dashed line, look at that version first.

**The table** lists the kinds of request, with the busiest first. It uses the names from the code. `GET` usually means that a window asked for something to display, and `POST` that a person did something. For example, `POST /api/drafts/:id/send` is the Send button. The `:id` takes the place of a message number, which Telemetry doesn’t record.

## The Objects page

The board keeps its data in small databases called Durable Objects. There’s one for each member, each conference and each chat room, as [How the board works](how-it-works.md#where-the-data-is-kept) explains. This page shows how much work each kind does.

![The Objects page, with one row for each kind of Durable Object](pictures/screen-telemetry-objects.png)

| Column | What it means |
|---|---|
| How many | The number of databases of this kind. For `Person`, it’s close to your number of members |
| Rows held | The number of rows stored in all of them together |
| Calls | The number of times they were asked for something during the period |
| Rows read | The number of rows they went through to answer |
| Rows written | The number of rows they added or changed |

To see whether your board is getting slower, divide the rows read by the calls. If the result climbs from week to week while your members do the same things, one of the requests is getting heavier. [The capacity study](capacity.md) shows what’s normal for each one. Cloudflare also charges for rows beyond the monthly allowance, so these columns explain part of your bill.

The first two columns come from the nightly backups, so they change once a day. A dash means that this kind isn’t counted at night.

## The Files page

![The Files page, with the space used by members’ files and by nightly backups](pictures/screen-telemetry-files.png)

This page shows how much space your files use. **Files of the members** covers their photos, sounds and documents. **Copies of the night** covers the nightly backups. The tables below the graphs show what the files are used for, their type, and which data the backups contain. The page is updated once a night.

A slow, steady rise is normal. A sudden jump usually means that one person sent a lot of files. Each member can store up to 100 MB.

*The numbers in the pictures on this page are invented.*

## A five-minute weekly check

Do this once a week, and after each new version.

1. Open **Requests** and choose **Day**. Are there any errors?
2. Look at **Where the slowest tenth begins**. Is it close to last week’s number?
3. If either one looks wrong, go down the table and find the request with the errors or the long time. Its name tells you which part of the board it belongs to, and [the area guides](areas/README.md) tell you which file to open.
4. Check whether the trouble started at a dashed line. If it did, read [Go back](operator.md#go-back).
5. Open **Files**. If the files keep growing at this pace, will the next three months fit your budget?

## How requests are counted

![Four steps: the board answers, Cloudflare passes the request on, most details are dropped, and the totals are added up](pictures/telemetry-path.png)

The board answers the visitor first. Cloudflare then passes a record of the finished request to a separate program, `ll-bbs-telemetry`. Cloudflare calls this kind of program a Tail Worker. The visitor never waits for it. If it stops, the board keeps running.

The next picture shows the same path with every part involved. Time runs from top to bottom.

![Nine steps, from the visitor’s click to the moment the request is added to the totals](pictures/sequence-visit.png)

Telemetry keeps only a few details of each request: which kind it was, whether it failed, how long it took, and which version of the board answered. The kind comes from a fixed list, so nothing that a visitor types can end up in the numbers. For a Durable Object, it keeps the kind, the call, and the rows read and written.

It then adds a batch of requests together and gives the batch a number. If a batch can’t be saved, Telemetry tries again, up to three times in all. The number shows whether a batch was already saved, so nothing is counted twice.

## Who can see the numbers

Only operators can see them. The board checks that the person is an operator, and Telemetry checks that the question really comes from the board.

![Nine steps: the operator opens the window, both checks are made, and the numbers come back](pictures/sequence-open.png)

While the window is visible, the Requests and Objects pages update about once a minute. Press **Refresh** to update them right away.

## The nightly count

Measuring every file takes too long to do while you wait, so the board does it once a night. After the nightly backups, a Durable Object named `Watch` goes through the files and the backups and sends the totals to Telemetry.

![Eight steps: Watch goes through the backups and the files, then sends the totals](pictures/sequence-night.png)

That’s why the Files page and the first two columns of the Objects page are empty on a new board’s first day.

## How long the numbers are kept

![Hour, Day and 90 Days, with the size of each column and how long it’s kept](pictures/telemetry-kept.png)

The three views are stored separately. The numbers for one minute are deleted after two hours, those for a quarter hour after two days, and those for a day after 90 days. The nightly totals are kept for 90 days. The mark of a version is kept for 180 days after that version last answered a request. In the **90 Days** view, a day begins at midnight in Montréal.

The [list of stored data for Telemetry](../workers/telemetry/stores.txt) describes each table, who reads it and how long it’s kept.

## When a number looks wrong

| What you see | What it means | What to do |
|---|---|---|
| There’s no Telemetry button | Telemetry is off on this board, or your account isn’t an operator | See [Turn Telemetry on or off](#turn-telemetry-on-or-off) and [Add or remove an operator](operator.md#add-or-remove-an-operator) |
| Part of the graph is striped | Nothing was counted at that time, usually because counting hadn’t started yet | Nothing. The striped part moves off the graph with time |
| A total is lower than you expected | A few batches were lost. The total is too low, and the graph shows no gap | Look for `STORE_FAILED` on `Counts` in the log of `ll-bbs-telemetry` |
| A row is named **Not known** (`other` in the code) | The request isn’t in the fixed list | Nothing, if there are only a few |
| There are few requests although many people are online | An open Desktop keeps one connection open, which is counted when it closes | Nothing |
| The numbers in Files or Objects are old | The last nightly count hasn’t finished | Look again the next day, then read [how the nightly count works](architecture.md#what-is-counted) |

A graph without errors means that the requests that reached the board went well. If somebody couldn’t reach the board at all, there’s nothing to count. To check that people can reach it, open it from another network, or open `/health` as described in [Check the running version](operator.md#check-the-running-version).

## Turn Telemetry on or off

The practice board always has Telemetry. For your live board, add this line to `place.json` and send a new version online.

```
"telemetry": { "live": true }
```

To stop counting, set it to `false` and send a new version. Telemetry needs Cloudflare’s Workers Paid plan. It has no public address, and only your board can ask it for the numbers.

---

Next: [the operator’s guide](operator.md) · [how the board works](how-it-works.md) · [glossary](glossary.md) · [documentation index](README.md)
