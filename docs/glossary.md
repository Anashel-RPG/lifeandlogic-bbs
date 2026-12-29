# Glossary

These are the words you’ll meet in the project, in alphabetical order. Some of them are names that only our code uses, such as *door* or *print*. The last column shows where you’ll see each one.

| Word | What it means | Where you’ll see it |
|---|---|---|
| Alarm | A reminder that a Durable Object sets for itself, to finish a task later | [Work for another object](architecture.md#work-for-another-object) |
| BBS | Bulletin board system. In the 1980s and 1990s, a computer that people called by telephone to read and leave messages | [History](history.md) |
| Binding | Permission for one Worker to use something, such as a bucket or another Worker | The files named `wrangler.jsonc` |
| Bucket | A storage folder in R2, Cloudflare’s file storage | [Step 6 of the setup](cloudflare.md#6-create-the-storage) |
| Cache | A copy kept close to the reader, so the original isn’t requested each time | [Why the board is fast](how-it-works.md#why-its-fast) |
| Commit | A saved version of the code, with its own number. Each version of the board shows the commit it was built from | [Send a new version online](operator.md#send-a-new-version-online) |
| Conference | A discussion, with its messages and its own list of roles | [Roles in a conference](how-it-works.md#roles-in-a-conference) |
| DNS | The public system that says which computer answers for each web address | [Step 3 of the setup](cloudflare.md#3-connect-a-domain) |
| Domain | The address people type, such as `example.com` | [Step 3 of the setup](cloudflare.md#3-connect-a-domain) |
| Door | Our code’s name for a route: one kind of request that the board accepts, such as “send this draft” | [doors.txt](../workers/bbs/doors.txt), [Telemetry](telemetry.md#the-requests-page) |
| Dry run | A test of a command that doesn’t send anything | [Step 8 of the setup](cloudflare.md#8-put-a-practice-board-online) |
| Durable Object | A small Cloudflare database that handles one change at a time. Each member, conference and chat room has one | [Where the data is kept](how-it-works.md#where-the-data-is-kept) |
| Edge | The Cloudflare computers closest to the visitor | [Architecture](architecture.md#request-path) |
| ETag | A tag that changes when a page changes. It tells a browser whether the copy it already has is still good | [Sharing work among readers](architecture.md#sharing-work-among-readers) |
| Live | The real board, the one your members use. The other one is the practice board | [Choose a board](operator.md#choose-a-board) |
| Lobby | The Durable Object that keeps the open Desktops connected and tells them when something is new | [The list of conferences](areas/board.md) |
| Median | The middle value: half are smaller and half are larger. Telemetry calls it “Typical time” | [Telemetry](telemetry.md#the-requests-page) |
| Migration | A numbered change to the structure of a database. Each one is applied once, in order | [Architecture](architecture.md#releases) |
| Nameserver | A computer that holds the DNS records of a domain | [Step 3 of the setup](cloudflare.md#3-connect-a-domain) |
| Next | The short name of the practice board in the commands and in Cloudflare | [Cheat sheet](cheat-sheet.md) |
| Operator | The person who runs the board, once called the sysop | [The operator’s guide](operator.md) |
| Place | Our code’s name for where a version runs: on your computer, on the practice board or on the live board. The file `place.json` holds its settings | [Choose a board](operator.md#choose-a-board) |
| Practice board | A complete second board, used to test a version before the members get it | [Step 8 of the setup](cloudflare.md#8-put-a-practice-board-online) |
| Print | A code calculated from an email address or a secret. The board can compare two prints but can’t turn one back into the original | [Data](data.md#email-addresses) |
| R2 | Cloudflare’s file storage | [Step 6 of the setup](cloudflare.md#6-create-the-storage) |
| Release | A version that is sent online | [Send a new version online](operator.md#send-a-new-version-online) |
| Request | One question from a browser to the board | [Telemetry](telemetry.md#the-requests-page) |
| Resend | The company that delivers the board’s emails | [Step 2 of the setup](cloudflare.md#2-open-two-accounts) |
| Row | One line in a database, such as one message or one setting | [Telemetry](telemetry.md#the-objects-page) |
| Seal | The Worker that encrypts and decrypts email addresses and sends the emails. A “sealed” address is an encrypted one | [Data](data.md#email-addresses) |
| Secret | A private setting, such as an encryption key, that isn’t written in the code | [Step 7 of the setup](cloudflare.md#7-set-the-secrets) |
| Secrets Store | The part of a Cloudflare account that holds keys. A saved key is no longer displayed | [Step 5 of the setup](cloudflare.md#5-store-the-email-key) |
| Stand-in | A Worker that replaces the email service on the practice board | [Choose a board](operator.md#choose-a-board) |
| Static asset | A file that is the same for everybody, such as an image. Cloudflare delivers it without asking the board | [Architecture](architecture.md#request-path) |
| Tail Worker | A Worker that receives a record of each request after it has been answered | [Telemetry](telemetry.md#how-requests-are-counted) |
| Terminal | The window where you type commands | [Step 1 of the setup](cloudflare.md#1-try-the-board-at-home) |
| Worker | A program that runs on Cloudflare’s computers | [Eight Cloudflare words](cloudflare.md#eight-cloudflare-words) |
| Wrangler | Cloudflare’s command-line tool | [Step 5 of the setup](cloudflare.md#5-store-the-email-key) |

[Documentation index](README.md)
