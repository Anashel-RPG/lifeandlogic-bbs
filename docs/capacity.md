# Capacity

This page is for people who plan to run a large board. It estimates how much a board with 100,000 members would use and cost. If your board is small, start with [What it costs](cloudflare.md#what-it-costs).

The estimate combines two things. A program filled the databases with 100,000 members and measured individual operations and browser sessions, and we saved [those results](../tools/load/figures.json). We then multiplied them by an assumed day of activity. Nobody has measured 100,000 people using a live board.

**The main results:**

- The estimated bill is about US$487 a month.
- The busiest chat room fills up first. Its 500 places are taken at about 56,000 members, and the operator then opens a second room.
- At 100,000 members, the other objects stay below their first limits. The busiest conference needs the operator’s attention after about 10 months, and the search index after about 12.

**On this page:** [How we measured](#how-we-measured) · [The assumed day](#the-assumed-day) · [Measured work per question](#measured-work-per-question) · [Measured work in one browser](#measured-work-in-one-browser) · [Many readers of the same thing](#many-readers-of-the-same-thing) · [Updates to every open page](#updates-to-every-open-page) · [Limits in the settings](#limits-in-the-settings) · [What fills up first](#what-fills-up-first) · [Estimated monthly bill](#estimated-monthly-bill) · [Nightly backups](#nightly-backups) · [What we haven’t measured](#what-we-havent-measured)

## How we measured

| Command | What it fills or opens |
|---|---|
| `node tools/load/run.mjs directory` | 100,000 names |
| `node tools/load/run.mjs conference` | One conference with 200,000 posts and 500 roles |
| `node tools/load/run.mjs index` | The words of 490,000 posts, then 10,000 more |
| `node tools/load/run.mjs board` | 1,000 conferences and 16 lobbies |
| `node tools/load/run.mjs room` | One room with 1,000,000 chat lines and 499 people |
| `node tools/load/run.mjs mail` | One member with 50,000 messages in 100 folders |
| `node tools/load/run.mjs readers` | Up to 2,000 people reading the same thing at once |
| `node tools/load/run.mjs visitors` | The pages that a visitor reads without signing in |
| `node tools/load/run.mjs people` | Real pages in a browser, on the practice board |

Without a name, [the program](../tools/load/run.mjs) runs all of them, which takes about an hour. Add `--keep` to save the results with the start time and the version of the code.

The first saved results date from 25 December 2026. Their opening records have times but no commit, so run the measurements again if you want numbers for your own version. We used an Intel Core i9-9900K with 32 GB of memory, Node.js 24.11 and workerd 1.20261217.1, and other programs were running at the same time. The times depend on the computer. The numbers of rows don’t, so compare those first.

To calculate the bill from the saved results, run `node tools/load/run.mjs bill`. It uses [our assumptions about activity and prices](../tools/load/assumed.mjs). Change them to match your board.

### Other checks

| Check | What it covers |
|---|---|
| [Post delivery](../test/conf/posts.test.ts) | One post reaches 1,000 open connections |
| [Tree requests](../test/board/tree.test.ts) | Two groups of 1,000 readers share one call for the tree. The number of calls allowed for the board’s version depends on the time that has passed |
| [Exercise 55](../tools/accept/55.mjs) | Fifty people use the practice board for ten minutes. The check on the live board reads a billing record |
| [Exercise 54](../tools/accept/54.mjs) | Out of 100 page loads, 95 must take less than one second. Out of 200 answers, 95% must take less than half a second |

## The assumed day

| In one day | All members together |
|---|---|
| Members who come | 20,000. Half of them come twice, and each visit lasts 2 hours |
| Open pages | 2,500 on average, and 5,400 at the busiest moment |
| Posts | 5,000 in 1,000 conferences. The busiest conference receives 668 of them |
| Private messages and searches | 20,000 messages and 6,000 searches |
| Chat lines | 100,000. Half of them are written in one room |
| Files | 2,500, of 1 MB each |

## Measured work per question

Each row is one question to a Durable Object, with the number of database rows it had to read and write to answer.

| Question | Rows read | Rows written | Bytes of the answer |
|---|---:|---:|---:|
| 100,000 names: a page after the 90,000th | 53 | 1 | 5,171 |
| 100,000 names: « elodie », a first name that 3,000 people have | 52 | 1 | 5,378 |
| 100,000 names: « elodie tremblay » | 8,821 | 0 | 5,744 |
| 200,000 posts: the first page | 561 | 0 | 10,032 |
| 200,000 posts: a page in the middle, sorted by name | 2,482 | 1 | 10,115 |
| 200,000 posts: 200 replies in a discussion of 2,000 | 206 | 1 | 40,067 |
| 200,000 posts: add a post | 27 | 19 | 27 |
| 500,000 posts to search: a rare word | 11 | 1 | 294 |
| 500,000 posts to search: a word found in one post out of three | 40 | 0 | 1,208 |
| 500,000 posts to search: index a new post | 9 | 5 | 4 |
| 50,000 messages in 100 folders: the whole Desktop | 398 | 0 | 43,479 |
| 50,000 messages: the first page of the MailBox | 90 | 0 | 10,178 |
| 50,000 messages: receive a message | 1,718 | 22 | 6 |
| 50,000 messages: save a draft again | 23 | 14 | 9 |
| 1,000,000 chat lines: the last 100, and the 499 people there | 1,106 | 0 | 42,970 |
| 1,000,000 chat lines: add a line | 11 | 5 | 22 |
| 1,000 conferences: build the tree after a change | 2,085 | 1 | 217,082 |

Three of these numbers need an explanation.

- **A search with two names** reads everybody who has either name.
- **A new message** reads all the unread ones, because the object counts them again after a message arrives, is read or leaves. This member had 1,500. After counting, the object remembers the number. If the object has just woken up, the first save of a draft also counts them, and reads 1,711 rows.
- **A page sorted by name** reads all the posts of the author at which the page begins.

We measured the rows for the Desktop and the draft again on 28 December 2026, after the board began to remember the unread count. That was on a different computer from the one described above.

## Measured work in one browser

A real page did these things in a browser. The table shows the requests, the calls to objects, and the rows read and written.

| What the page does or receives | Requests | Calls to objects | Rows read | Rows written |
|---|---:|---:|---:|---:|
| Opens the Desktop | 14 | 26 | 318 | 30 |
| Opens a conference | 5 | 13 | 117 | 3 |
| Reads three posts | 24 | 63 | 507 | 16 |
| Writes a reply, which is saved during typing, and sends it | 14 | 61 | 667 | 178 |
| Enters a room and writes three lines | 9 | 51 | 484 | 69 |
| Stays in the room for one quiet minute | 0 | 4 | 72 | 20 |
| Somebody posts in the conference on its screen | 3 | 37 | 433 | 119 |
| Somebody posts in another conference | 0 | 30 | 375 | 124 |
| A private message arrives | 1 | 16 | 249 | 126 |
| A notice goes to everybody | 1 | 27 | 267 | 27 |

During one minute of the assumed day, 1,000 open pages make 1,332 requests. The members’ databases receive 1,988 calls, the conferences 1,147, the rooms 128, the lobbies 75, the Directory 54, the search index 3 and the board 11.

## Many readers of the same thing

We assume that the readers are spread over 100 Cloudflare machines. Readers on the same machine can share recent answers for the board and for public conferences. This table counts the calls that still reach an object.

| What people read within three seconds, on one machine | 1 reader | 100 readers | 2,000 readers |
|---|---:|---:|---:|
| The list of a conference, after a live update announced the new post | 2 | 4 | 8 |
| The same list, without the live update | 2 | 101 | 1,976 |
| The new post | 2 | 4 | 7 |
| The tree, after a change | 2 | 2 | 4 |
| Each reader’s own database, to check the session | 1 | 100 | 2,000 |

A person who opens a conference without a live update asks the conference itself, so they never see an older list. People who ask at the same instant share one answer. Visitors can read public pages from a cache.

During the measurement, one machine could serve 1,273 messages a second, 868 conferences a second, or 312 lists of 1,000 conferences a second.

## Updates to every open page

**A post in another conference** takes 30 calls to objects and 124 written rows in our browser sample. The [lobby](areas/board.md) still goes through its open connections. A page can apply a change on its own, or ask for the tree if its version is behind. With 5,400 open pages, the model leaves at least 5.4 seconds between two updates of the board.

**A notice to everybody** makes each open page ask one question. Each page waits for a random time first, up to 1.1 seconds with 5,400 pages and up to 20 seconds with 100,000.

**A lost connection** makes many pages reconnect together. In our [model](../tools/load/bill.mjs), each page checks the version of the board right away. The other requests come in four groups, after a random wait. Every member has a personal connection and a lobby connection. The conference and room connections depend on which windows are open. If 1,000 pages all have the same conference open, the estimate is more than 1,000 calls a second to that conference.

| Pages that reconnect together | Total requests | In the first second | In the busiest second after it | Everybody is back after | Calls per second to a conference, if they all read the same one |
|---|---:|---:|---:|---:|---:|
| 1,000 | 17,000 | 1,000 | 5,316 | 5 seconds | 2,420 |
| 5,400 | 91,800 | 5,400 | 28,443 | 7 seconds | 11,006 |
| 100,000 | 1,700,000 | 100,000 | 54,121 | 54 seconds | 21,368 |

## Limits in the settings

The settings give six classes of objects a limit. A [gauge](../hub-core/object/ceiling.ts) follows each object’s highest number of calls per second. Each night, it writes `CEILING_NEAR` in the log if the object has reached half of a limit. This warning doesn’t send an email. Chat rooms also check their number of connections each time somebody enters.

| Class | Calls per second | Connections | Rows | Storage |
|---|---:|---:|---:|---:|
| Conference | 1,000 | 10,000 | 2 million | 5 GB |
| Room | 1,000 | 500 | 1 million | 1 GB |
| Board | 1,000 | 8,000 | 100,000 | 1 GB |
| Directory | 1,000 | 1 | 2 million | 5 GB |
| Index | 100 | 1 | 6 million | 5 GB |
| Desk | 200 | 50 | 1 million | 1 GB |

You can change them in [the settings](../workers/bbs/wrangler.jsonc). We plan for 1,000 calls per second for most objects. The limit of the search index is 100, because a search takes longer. A search among 1,000 conferences took 0.2 seconds on our computer, so five of them fill a second. On the assumed day, there’s less than one search a second.

## What fills up first

| Object | Calls in its busiest second | Limit | Rows read in a day | Rows written in a day | What it reaches first | What the operator can do |
|---|---:|---:|---:|---:|---|---|
| The board | 253 | 1,000 | 38,142,410 | 195,000 | Its limit of calls, with 3,000 Cloudflare machines | Keep the shared copies for longer. This needs a change in the code |
| One lobby out of 16 | 1.4 | 1,000 | 170,625 | 0 | 8,000 connections, which means 128,000 pages if they’re spread evenly | Raise `LOBBIES` |
| The Directory | 16 | 1,000 | 1,850,000 | 150,000 | A nightly backup of 20 seconds, at 423,000 members | Divide it by first letter. This needs a change in the code |
| The search index | 0.9 | 100 | 266,000 | 20,000 | Its limit of rows, after 12 months | Open `words-2`. This needs a change in the code |
| The busiest conference | 400 | 1,000 | 2,301,659 | 51,433 | A nightly backup of 20 seconds, after 10 months | Open a second conference |
| The busiest room | 19 | 1,000 | 3,458,200 | 1,121,000 | Its 500 places, at 56,000 members | Open a second room |

[Old chat lines are deleted](data.md#what-the-board-stores-about-a-member), which limits the size of a room. At 200,000 lines, we estimate that its backup takes about five seconds.

## Estimated monthly bill

| What Cloudflare charges for | In a month | US dollars |
|---|---:|---:|
| Worker, requests | 144 million | $40 |
| Worker, processor time | 288 million ms | $5.16 |
| Durable Objects, calls and alarms | 474 million | $71 |
| Durable Objects, time awake | 1.2 million GB-s | $10 |
| Durable Objects, rows written | 280 million | $230 |
| Durable Objects, stored data | 87.1 GB | $16 |
| R2, stored data | 1,153 GB | $21 |
| R2, writes | 14.7 million | $61 |
| Logs, data received | 155 GB | $26 |
| The plan, and everything that costs less than a dollar |  | $5.00 |
| Total |  | $487 |

The prices come from [Cloudflare’s documentation](https://developers.cloudflare.com/workers/platform/pricing/) on 25 December 2026, for the paid plan. For R2, we used the prices of January 2027.

After one year, the Durable Objects would hold 51 GB of private messages, 31 GB for the members themselves, 1.4 GB of posts, 2.8 GB for search and 0.4 GB of chat. The buckets would hold 913 GB of files and 240 GB of backups.

## Nightly backups

[Most objects have a nightly backup](operator.md#backups). An object of more than 16 MB can’t answer anybody while its backup is running. After 20 seconds, the backup stops, the operators receive an email and the object tries again the next night.

The [backup code](../hub-core/object/copy.ts) sends the data in pages of 1 MB. We assumed that the bucket takes 100 ms to save each page, and tested it with a member who had 50,000 messages, or 82 pages.

- When the pages were sent one after another, the backup was stopped after 20.1 seconds, with 70 pages saved.
- With six pages sent at the same time, it took 10.9 seconds. The object’s own work took 4.1 seconds, and each page added 83 ms of waiting.

The limits in the table above use the same waiting time, but we didn’t test six pages at a time with other objects. A member’s database would reach 20 seconds at about 92,000 messages. To see the real times of your board, look in the log for lines named `job` with `job: copy`.

## What we haven’t measured

- The board on Cloudflare’s own network, with its distances, its disks and its limit of 128 MB of memory for each object.
- The time an object really takes to save one page of its backup in a bucket. We assumed 100 ms.
- Thousands of real connections at once, or more than one Cloudflare machine.
- A real month and its bill.
