# Glossary

The words you meet in this project, in alphabetical order. The third column says where you see each one.

| Word | What it means | Where you meet it |
|---|---|---|
| Alarm | A note that a cabinet leaves for itself, to wake up and finish an errand | [Work for another object](architecture.md#work-for-another-object) |
| BBS | Bulletin board system. In the 1980s and 1990s, a computer that people called by telephone to leave messages | [History](history.md) |
| Binding | Permission for one Worker to use one thing, such as a bucket or another Worker | The files named `wrangler.jsonc` |
| Bucket | A storeroom for files in Cloudflare R2 | [Step 6](cloudflare.md#6-make-the-storerooms) |
| Cache | A copy kept close to the reader, so that the original is not asked each time | [Why it stays quick](how-it-works.md#why-it-stays-quick) |
| Commit | A saved state of the code, with its own number. Each version of the board names one | [Ship a change](operator.md#ship-a-change) |
| Conference | A discussion, with its messages and its own list of rights | [Roles in a discussion](how-it-works.md#roles-in-a-discussion) |
| DNS | The public list that says which computer answers for each address | [Step 3](cloudflare.md#3-bring-a-domain) |
| Domain | The address that people type, such as `example.com` | [Step 3](cloudflare.md#3-bring-a-domain) |
| Door | One way into the board, such as « send this draft ». Developers say route or endpoint | [doors.txt](../workers/bbs/doors.txt), [Telemetry](telemetry.md#the-requests-page) |
| Dry run | A rehearsal of a command that sends nothing | [Step 8](cloudflare.md#8-practise-online) |
| Durable Object | A small store with one clerk. Each member, conference and chat room has one | [Where the data lives](how-it-works.md#where-the-data-lives) |
| Edge | The computers of Cloudflare that are closest to the visitor | [Architecture](architecture.md#request-path) |
| ETag | A mark that changes when a page changes. It lets a browser keep the copy that it has | [Sharing work among readers](architecture.md#sharing-work-among-readers) |
| Lobby | A cabinet that keeps the lines of the open Desktops, to tell them the news | [Board](areas/board.md) |
| Median | The middle value: half are smaller and half are larger. The telemetry calls it « Typical time » | [Telemetry](telemetry.md#the-requests-page) |
| Migration | A numbered change to the shape of a store, made once and in order | [Architecture](architecture.md#releases) |
| Nameserver | The computer that answers questions about a domain | [Step 3](cloudflare.md#3-bring-a-domain) |
| Operator | The person who runs the board. The old boards said sysop | [The operator’s guide](operator.md) |
| Place | Where a version runs: your computer, practice or live | [Choose a place](operator.md#choose-a-place) |
| Practice place | A complete second board, online, for rehearsals. Its short name is `next` | [Step 8](cloudflare.md#8-practise-online) |
| R2 | The file storage of Cloudflare | [Step 6](cloudflare.md#6-make-the-storerooms) |
| Release | A version that goes online | [Ship a change](operator.md#ship-a-change) |
| Request | One question from a browser to the board | [Telemetry](telemetry.md#the-requests-page) |
| Resend | The company that delivers the sign-in letters | [Step 2](cloudflare.md#2-open-two-accounts) |
| Row | One line in a store, such as one letter or one setting | [Telemetry](telemetry.md#the-objects-page) |
| Seal | The Worker that closes and opens email addresses, and sends the letters | [Data](data.md#email-addresses) |
| Secret | A setting that only one Worker may read | [Step 7](cloudflare.md#7-set-the-secrets) |
| Secrets Store | The safe of a Cloudflare account. A key goes in and cannot be read back | [Step 5](cloudflare.md#5-put-the-mail-key-in-the-safe) |
| Stand-in | A Worker that plays the mail service during practice | [Choose a place](operator.md#choose-a-place) |
| Static asset | A ready-made file, such as a picture, handed out without asking the board | [Architecture](architecture.md#request-path) |
| Tail Worker | A Worker that hears about a visit after it is over | [Telemetry](telemetry.md#how-a-visit-becomes-a-number) |
| Terminal | The window where you type commands | [Step 1](cloudflare.md#1-try-it-at-home) |
| Worker | A program that runs on the computers of Cloudflare | [Eight words](cloudflare.md#eight-words-before-you-start) |
| Wrangler | The tool of Cloudflare for the terminal | [Step 5](cloudflare.md#5-put-the-mail-key-in-the-safe) |

[Documentation contents](README.md)
