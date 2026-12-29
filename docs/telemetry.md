# Telemetry

Telemetry answers three questions for the person who looks after a board. Are people able to use it? Is it quick? What is filling up? It answers with totals. It cannot tell you who came or what they wrote.

**On this page:** [Open it](#open-it) · [The Requests page](#the-requests-page) · [The Objects page](#the-objects-page) · [The Files page](#the-files-page) · [A five-minute check](#a-five-minute-check) · [How a visit becomes a number](#how-a-visit-becomes-a-number) · [Who may look](#who-may-look) · [The count of the night](#the-count-of-the-night) · [What is kept, and for how long](#what-is-kept-and-for-how-long) · [When a figure looks wrong](#when-a-figure-looks-wrong) · [Turn it on or off](#turn-it-on-or-off)

## Open it

Sign in as an operator, then choose **Service → Operator’s Console → Telemetry**. The window has three pages, **Requests**, **Objects** and **Files**. You can try it on the [practice board](../README.md#read-a-discussion) of your own computer with the address `operator@example.test`. The graph will be almost empty there, because counting began when you started the board.

![The Operator’s Console, with its Telemetry button](pictures/screen-console.png)

## The Requests page

A request is one question from a browser to the board. Opening a window sends a few of them.

![The Requests page with five numbered notes](pictures/telemetry-window.png)

**The four large figures** sum up the period.

| Figure | What it means | How to read it |
|---|---|---|
| Requests | How many questions the board received | Compare it with the same hour of another day |
| Errors | How many ended in a fault of the board | Zero is normal. A visitor who closes the page early does not count as an error |
| Typical time | Half of the answers were quicker than this | The everyday experience. Under 100 ms feels immediate |
| Where the slowest tenth begins | One answer in ten took longer than this | The experience of somebody who is unlucky. This is the first figure to move when trouble starts |

One millisecond (ms) is a thousandth of a second. The times are estimates taken from narrow bands, so a figure can be off by several percent.

**The graph** has one column for each minute, quarter hour or day. The last column is still filling, so it looks short. A dashed vertical line marks a new version of the board. If the errors start at a dashed line, the new version is the first suspect.

**The table** has one row for each way into the board, the busiest first. The names are those of the code. `GET` means that a page asked for something, and `POST` that a person did something. `POST /api/drafts/:id/send`, for example, is the Send button. The `:id` stands for any number. The telemetry never knows which one.

## The Objects page

Objects are the cabinets of the board. [How the board works](how-it-works.md#where-the-data-lives) introduces them.

![The Objects page, with a row for each class](pictures/screen-telemetry-objects.png)

| Column | What it means |
|---|---|
| How many | How many cabinets of this kind exist. `Person` is close to your number of members |
| Rows held | How many lines are filed in all of them together |
| Calls | How many times a clerk was asked something in the period |
| Rows read | How many lines the clerks looked at to answer |
| Rows written | How many lines they added or changed |

Divide the rows read by the calls. If the result climbs from week to week while your members do the same things, some question is getting heavier, and it is time to look at [Capacity](capacity.md). Cloudflare also charges for rows beyond the monthly allowance, so these columns explain part of the bill.

The first two columns come from the copies of the night, so they change once a day. A dash means that the board has no nightly count of that kind.

## The Files page

![The Files page, with the weight of the files and of the night copies](pictures/screen-telemetry-files.png)

This page weighs the two storerooms. **Files of the members** are the photos, sounds and documents. **Copies of the night** are the safety copies. The tables below the graphs say what the files are for, what type they are, and what the copies were made from. The page changes once a night.

A slow, steady climb is healthy. A sudden step usually means that one person sent a lot of files. Each member has a limit of 100 MB.

*The figures in the pictures of this page are invented.*

## A five-minute check

Do this once a week, and after each new version.

1. Open **Requests** and choose **Day**. Are the errors at zero, or close to it?
2. Look at **Where the slowest tenth begins**. Is it near what you saw last week?
3. If one of them looks wrong, go down the table and find the row that has the errors or the long time. Its name tells you the area. [The area index](areas/README.md) says which file to open.
4. Check whether the trouble started at a dashed line. If it did, read [Go back](operator.md#go-back).
5. Open **Files**. Would the next three months, at the same pace, still fit your budget?

## How a visit becomes a number

![Four steps: the board answers, a slip is passed on, most of it is dropped, the sums are added](pictures/telemetry-path.png)

The counting happens after the answer has left. Cloudflare hands each finished visit to a separate program, `ll-bbs-telemetry`, which is called a Tail Worker. The visitor never waits for it, and if it stops, the board goes on without it.

Here is the same path with everybody who takes part. Time runs from top to bottom.

![A sequence in nine steps, from the click of the visitor to the notebook of the listener](pictures/sequence-visit.png)

The listener reads a few things and lets the rest go. For a request it takes the label of the door, whether it failed, and how long it took. The label comes from a fixed list, so an address typed by a visitor can never become a label. For a cabinet it takes the kind, the call, and the rows read and written. It also notes which version of the board answered.

Then it adds a batch of visits into one sum and gives that sum a number. If the sum cannot be filed, the listener tries again, three times in all. The number lets the counter recognise a sum that it already has, so a repeated attempt does not count twice.

## Who may look

Only an operator sees the figures, and two doors check it. The front desk checks the person. The listener checks that the board itself is calling.

![A sequence in nine steps: the operator asks, both doors check, and the figures come back](pictures/sequence-open.png)

The Requests and Objects pages read their figures again about once a minute while the window is in sight. Press **Refresh** to read them at once.

## The count of the night

Weighing every file takes too long to do while you wait, so a cabinet named `Watch` does it once a night. It begins after the night copies, walks through the two storerooms a page at a time, and sends the totals to the listener.

![A sequence in eight steps: the watch walks through the copies and the files, then sends the totals](pictures/sequence-night.png)

This is why the Files page and the first two columns of Objects are empty on the first day of a new board.

## What is kept, and for how long

![Hour, Day and 90 Days: the size of a column and how long it is kept](pictures/telemetry-kept.png)

The three views are three separate notebooks, filled at the same time. A minute is forgotten after two hours, a quarter hour after two days, and a day after 90 days. The nightly weights stay for 90 days, and the mark of a version for 180 days after its last answer. The columns of **90 Days** begin at midnight in Montréal.

The [register of the telemetry](../workers/telemetry/stores.txt) lists each table with its reader and its lifetime.

## When a figure looks wrong

| What you see | What it means | What to do |
|---|---|---|
| No Telemetry button | The board was shipped without the listener, or your account is not an operator | See [Turn it on or off](#turn-it-on-or-off) and [the operators](operator.md#add-an-operator-or-take-one-away) |
| A striped area | Nothing was counted then, usually because counting had not begun | Nothing. The area moves off the graph with time |
| A total lower than you expected | A few sums were lost. A lost sum lowers the total and leaves no visible hole | Look for `STORE_FAILED` on `Counts` in the log of `ll-bbs-telemetry` |
| A row named **Not known** (`other` in the code) | A visit whose label is not in the list | Normal in small numbers |
| Few requests, many people online | An open Desktop keeps one line open, and that line counts when it closes | Nothing |
| Old figures in Files or Objects | The last nightly count has not finished | Look again the next day, then read [the nightly count](architecture.md#what-is-counted) |

A graph with no errors says that the visits which were counted went well. It does not prove that the board was reachable, because a visitor who never got through leaves no visit to count. To check that, open the board from another network, or ask `/health` as in [Check the running release](operator.md#check-the-running-release).

## Turn it on or off

The practice place always includes the listener. For your live board, add this line to your place file and ship again.

```
"telemetry": { "live": true }
```

Set it to `false` and ship again to stop counting. The listener needs the Workers Paid plan of Cloudflare. It has no public address and no secret, and only your board can read it.

---

Next: [the operator’s guide](operator.md) · [how the board works](how-it-works.md) · [glossary](glossary.md) · [contents](README.md)
