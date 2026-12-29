# Capacity

This page is for somebody who plans a large board. For the bill of a small one, start with [What it costs](cloudflare.md#what-it-costs).

This estimate uses 100,000 member records. A program fills the stores. The [saved runs](../tools/load/figures.json) measure individual operations and browser sessions. They do not measure 100,000 people using a live board.

With the assumed day, the busiest chat room fills first: its 500 places are taken with about 56,000 members, and the operator then opens a second room. The model puts the other objects below their initial limits at 100,000 members. The busiest conference needs the operator after about 10 months, and the Index after about 12. The estimated monthly bill is about US$487.

## The runs

| Command | What it fills or opens |
|---|---|
| `node tools/load/run.mjs directory` | 100,000 names |
| `node tools/load/run.mjs conference` | One conference with 200,000 posts and 500 roles |
| `node tools/load/run.mjs index` | The words of 490,000 posts, then 10,000 more |
| `node tools/load/run.mjs board` | 1,000 conferences and 16 lobbies |
| `node tools/load/run.mjs room` | One room with 1,000,000 lines and 499 people |
| `node tools/load/run.mjs mail` | One member with 50,000 letters in 100 folders |
| `node tools/load/run.mjs readers` | Up to 2,000 readers of the same thing at once |
| `node tools/load/run.mjs visitors` | The pages that a visitor reads without signing in |
| `node tools/load/run.mjs people` | Real pages in a browser, on the practice place |

The saved runs start on 25 December 2026. The opening records give times without a commit, so repeat the runs to measure your revision. With no name [the runner](../tools/load/run.mjs) selects all the runs. Allow about an hour. Use `--keep` to save results with the start time and revision information. The run notes give the processor as an Intel Core i9-9900K with 32 GB of memory. Other work ran at the same time. The software versions are Node.js 24.11 and workerd 1.20261217.1. Compare row counts separately from elapsed times, which depend on the host.

Use `node tools/load/run.mjs bill` to apply [the usage and price assumptions](../tools/load/assumed.mjs) to saved figures. Change the assumptions to match your board.

### Other checks

| Check | What it covers |
|---|---|
| [Post delivery](../test/conf/posts.test.ts) | One post reaches 1,000 open lines. |
| [Tree requests](../test/board/tree.test.ts) | Two groups of 1,000 readers share one tree call. The allowed calls for the board’s version depend on elapsed time. |
| [Exercise 55](../tools/accept/55.mjs) | Fifty people use the practice board for ten minutes. The live check reads a billing record. |
| [Exercise 54](../tools/accept/54.mjs) | The 95th percentile must stay below one second for 100 page loads and half a second for 200 answers. |

## The assumed day

| In one day | All members together |
|---|---|
| Members who come | 20,000. Half of them come twice, and each visit lasts 2 hours. |
| Open pages | 2,500 on average, and 5,400 at the busiest moment |
| Posts | 5,000 in 1,000 conferences. The busiest conference receives 668 of them. |
| Letters and searches | 20,000 letters, 6,000 searches |
| Lines of talk | 100,000. Half of them are said in one room. |
| Files | 2,500, of 1 MB each |

## Measured work per question

| Question | Rows read | Rows written | Bytes of the answer |
|---|---:|---:|---:|
| 100,000 names: a page after the 90,000th | 53 | 1 | 5,171 |
| 100,000 names: « elodie », a first name of 3,000 people | 52 | 1 | 5,378 |
| 100,000 names: « elodie tremblay » | 8,821 | 0 | 5,744 |
| 200,000 posts: the first page | 561 | 0 | 10,032 |
| 200,000 posts: a page in the middle, sorted by name | 2,482 | 1 | 10,115 |
| 200,000 posts: 200 answers of a discussion of 2,000 | 206 | 1 | 40,067 |
| 200,000 posts: a new post | 27 | 19 | 27 |
| 500,000 posts to search: a rare word | 11 | 1 | 294 |
| 500,000 posts to search: a word of one post in three | 40 | 0 | 1,208 |
| 500,000 posts to search: a new post enters | 9 | 5 | 4 |
| 50,000 letters in 100 folders: the whole Desktop | 398 | 0 | 43,479 |
| 50,000 letters: the first page of the MailBox | 90 | 0 | 10,178 |
| 50,000 letters: a new letter | 1,718 | 22 | 6 |
| 50,000 letters: a draft, each time that the page saves it again | 23 | 14 | 9 |
| 1,000,000 lines of talk: the last 100, and the 499 people there | 1,106 | 0 | 42,970 |
| 1,000,000 lines of talk: a new line | 11 | 5 | 22 |
| 1,000 conferences: the tree, drawn after a change | 2,085 | 1 | 217,082 |

A search by two names reads everybody who has one of them. This member had 1,500 unread letters. The object counts them one by one after it wakes and after each letter that comes, is read or leaves, so a new letter reads them all, and so does the first save of a draft on an object that has just woken (1,711 rows). It then remembers the number. The rows of the Desktop and of the draft were measured again on 28 December 2026, after this memory was added, on a computer other than the one described above. A page sorted by name reads the posts of the author where it begins.

## Measured work in one browser

A real page did these things in a browser. The sample records requests, object calls and rows read and written.

| What the page does, or hears | Requests | Calls to objects | Rows read | Rows written |
|---|---:|---:|---:|---:|
| It opens: the Desktop | 14 | 26 | 318 | 30 |
| It opens a conference | 5 | 13 | 117 | 3 |
| It reads three posts | 24 | 63 | 507 | 16 |
| It writes an answer, saved while it is typed, and sends it | 14 | 61 | 667 | 178 |
| It enters a room and says three lines | 9 | 51 | 484 | 69 |
| It stays in the room for one quiet minute | 0 | 4 | 72 | 20 |
| Somebody posts in the conference on its screen | 3 | 37 | 433 | 119 |
| Somebody posts in another conference | 0 | 30 | 375 | 124 |
| A letter arrives | 1 | 16 | 249 | 126 |
| A notice goes to everybody | 1 | 27 | 267 | 27 |

During one minute of the assumed day, 1,000 open pages make 1,332 requests. The stores of the members receive 1,988 calls, the conferences 1,147, the rooms 128, the lobbies 75, the Directory 54, the Index 3 and the board 11.

## Many readers of the same thing

The model assumes 100 machines at the edge. Readers on one machine can share recent answers for the board and eligible conferences. The table counts the calls that still reach an object.

| What people read within three seconds, on one machine | 1 reader | 100 readers | 2,000 readers |
|---|---:|---:|---:|
| The list of a conference, when a line told them of a new post | 2 | 4 | 8 |
| The same list, when nothing told them of the post | 2 | 101 | 1,976 |
| The new post | 2 | 4 | 7 |
| The tree, after a change | 2 | 2 | 4 |
| Their own stores, for the session of each one | 1 | 100 | 2,000 |

Somebody who opens a conference without news of it asks the conference itself, so that they never read an older list. Those who ask in the same instant share one answer. A visitor can read a cached public page. During the measure, one machine gave 1,273 messages a second, 868 conferences a second, or 312 lists of 1,000 conferences a second.

## News for every page at once

In the browser sample, a post in another conference takes 30 object calls and 124 row writes. The [lobby](areas/board.md) still checks open lines. A page can apply a move locally or ask for the tree when its version falls behind. With 5,400 pages the model spaces board updates at least 5.4 seconds apart.

A notice makes each open page ask one question. Each page first waits for a random time: up to 1.1 seconds with 5,400 pages, and up to 20 seconds with 100,000.

The [reconnection model](../tools/load/bill.mjs) groups requests into an immediate release check and four groups that return after a random wait. Members have personal and lobby connections. Conference and room connections depend on the windows in use. If 1,000 pages all read the same conference, the estimate exceeds 1,000 calls a second there.

| Pages whose lines fall together | Requests in all | In the first second | In the busiest second after it | All are back after | Calls in one second to a conference, if all of them read the same one |
|---|---:|---:|---:|---:|---:|
| 1,000 | 17,000 | 1,000 | 5,316 | 5 seconds | 2,420 |
| 5,400 | 91,800 | 5,400 | 28,443 | 7 seconds | 11,006 |
| 100,000 | 1,700,000 | 100,000 | 54,121 | 54 seconds | 21,368 |

## Configured ceilings

The [gauge](../hub-core/object/ceiling.ts) tracks the peak call rate and logs `CEILING_NEAR` at half a ceiling in its nightly check. The warning itself sends no letter. Room admission separately checks the line limit.

| Class | Calls per second | Lines | Rows | Storage |
|---|---:|---:|---:|---:|
| Conference | 1,000 | 10,000 | 2 million | 5 GB |
| Room | 1,000 | 500 | 1 million | 1 GB |
| Board | 1,000 | 8,000 | 100,000 | 1 GB |
| Directory | 1,000 | 1 | 2 million | 5 GB |
| Index | 100 | 1 | 6 million | 5 GB |
| Desk | 200 | 50 | 1 million | 1 GB |

## The busiest objects, and what fills first

The model uses 1,000 calls per second as a planning limit. [The settings](../workers/bbs/wrangler.jsonc) specify ceilings for six classes. The limit for the Index is 100, because a search is long: among 1,000 conferences it took 0.2 seconds on this computer, so five of them fill a second. The assumed day has fewer than one search a second.

| Object | Calls in its busiest second | Most | Rows read in a day | Rows written in a day | Its first limit | What the operator does |
|---|---:|---:|---:|---:|---|---|
| The board | 253 | 1,000 | 38,142,410 | 195,000 | With 3,000 machines of the edge: its calls | Keep the copies of the edge for longer. This needs code. |
| One lobby of 16 | 1.4 | 1,000 | 170,625 | 0 | 8,000 lines per lobby, or 128,000 pages only with an even split | Raise `LOBBIES`. |
| The Directory | 16 | 1,000 | 1,850,000 | 150,000 | With 423,000 members: the copy of the night takes 20 seconds | Divide it by first letter. This needs code. |
| The Index | 0.9 | 100 | 266,000 | 20,000 | After 12 months: its rows | Open `words-2`. This needs code. |
| The busiest conference | 400 | 1,000 | 2,301,659 | 51,433 | After 10 months: the copy of the night takes 20 seconds | Open a second conference. |
| The busiest room | 19 | 1,000 | 3,458,200 | 1,121,000 | With 56,000 members: its 500 places | Open a second room. |

See [copy coverage](operator.md#copies). An object of more than 16 MB answers nobody meanwhile. Past 20 seconds the copy stops: the operators receive a letter, and the object tries again the next night. We took 100 ms for each page of 1 MB, with six pages on their way at the same time. The line `job` of the log, with `job: copy`, gives the real time. At night, an object that has reached half of a ceiling writes `CEILING_NEAR` in the log. The [room cleanup rule](data.md#where-the-data-of-a-member-is) limits the size of the history. At 200,000 lines the model allows about five seconds for its copy.

## Estimated monthly bill

| Cloudflare counts | In a month | US dollars |
|---|---:|---:|
| Worker, requests | 144 million | $40 |
| Worker, processor | 288 million ms | $5.16 |
| Objects, calls and alarms | 474 million | $71 |
| Objects, time awake | 1.2 million GB-s | $10 |
| Objects, rows written | 280 million | $230 |
| Objects, data kept | 87.1 GB | $16 |
| Buckets, data kept | 1,153 GB | $21 |
| Buckets, writes | 14.7 million | $61 |
| Log, lines received | 155 GB | $26 |
| The plan, and what costs less than a dollar |  | $5.00 |
| Together |  | $487 |

The model uses prices attributed to [Cloudflare's documentation](https://developers.cloudflare.com/workers/platform/pricing/) on 25 December 2026, for the paid plan, and the buckets have their price of January 2027. After one year, the objects keep 51 GB of letters, 31 GB for the members themselves, 1.4 GB of posts, 2.8 GB of words to search and 0.4 GB of talk. The buckets keep 913 GB of files and 240 GB of copies.

## The copy of the night

The library sends the pages of a copy, in `hub-core/object/copy.ts`. The test gave the bucket 100 ms for each page of 1 MB, and copied a member with 50,000 letters. When the pages left one after the other, the copy stopped after 20.1 seconds, with 70 of its 82 pages. With six pages on their way at the same time, it took 10.9 seconds: 4.1 seconds are the work of the object itself, and each page adds 83 ms of waiting. The limits above add the same waiting to the work of each object, and no other object was copied with six pages at once. A member's own store reaches 20 seconds with about 92,000 letters.

## What the saved runs do not measure

- The board on Cloudflare's own network, with its distances, its disks and 128 MB of memory for each object.
- The time that an object takes to write one page of its copy in a bucket. The arithmetic takes 100 ms.
- Thousands of real lines at once, and more than one machine of the edge.
- A real month, and its bill.
