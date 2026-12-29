# Find and search results

Open **Find**, type a phrase and choose where to search. Open a result to read the letter or post in its own window.

## Files

| File | Purpose |
|---|---|
| [search/index.ts](../../workers/bbs/app/search/index.ts) | It builds the query, draws results and opens a selection. |
| [search/doors.ts](../../workers/bbs/src/search/doors.ts) and [search/reach.ts](../../workers/bbs/src/search/reach.ts) | The handler chooses the sources. The reach calculation selects conferences from the tree and the member’s places. |
| [search/words.ts](../../workers/bbs/src/search/words.ts) | It writes and queries the shared index. |
| [mail/box.ts](../../workers/bbs/src/mail/box.ts) | It searches the member’s own letters. |

## Data owner

`Index` at `words-1` owns `Index.words`, `Index.places` and `Index.sources`. The conference owns the post itself. Mail uses [`Person.letter_words`](../../workers/bbs/stores.txt#L88) in the member’s own store. See the [store register](../../workers/bbs/stores.txt#L134-L141).

## Doors

`GET /api/search` is open and counts `search`. Its scope is `all`, `mail`, `conferences`, `files` or `here`. See the [door table](../../workers/bbs/doors.txt#L107).

## From the click to the store

1. Search from an open conference and choose the current place. The results window sends the phrase, scope and conference number.
2. The door reads the tree and the member’s places. This scope includes the conference and those inside it. The index returns candidate post numbers.
3. The handler asks each conference to read the current post as this reader. It checks the current words before returning a match.
4. For a MailBox search the door asks the member object directly. A search across all sources can combine both paths.

## Protection

Visitors can search public posts. A private conference can give the same answer as a missing one. A removed post or a lost right can invalidate a match. If a source cannot answer, the page can show partial results with a warning.

## Tests

[search/door.test.ts](../../test/search/door.test.ts) checks scope, current rights and changed posts. Check both the result and the window it opens.

## Where to start a change

Start with reach for a missing conference. For a stale result compare the index entry with the current post. For mailbox results start in the mail layer.

[All areas and shared files](README.md)
