# Find and search results

A member opens **Find**, types a few words and chooses where to search. Each result opens the message or post in its own window.

## Files

| File | What it does |
|---|---|
| [search/index.ts](../../workers/bbs/app/search/index.ts) | Sends the search, shows the results and opens the one that’s chosen |
| [search/doors.ts](../../workers/bbs/src/search/doors.ts) and [search/reach.ts](../../workers/bbs/src/search/reach.ts) | Choose where to search. The second works out which conferences the person can see |
| [search/words.ts](../../workers/bbs/src/search/words.ts) | Writes and searches the shared index |
| [mail/box.ts](../../workers/bbs/src/mail/box.ts) | Searches the member’s own messages |

## Stored data

The shared index is the object `Index` named `words-1`, with `Index.words`, `Index.places` and `Index.sources`. The post itself stays in its conference. For private messages, the index is [`Person.letter_words`](../../workers/bbs/stores.txt#L88), in the member’s own database. See the [register](../../workers/bbs/stores.txt#L134-L141).

## Routes

`GET /api/search` is open to everybody and limited by the counter `search`. It can search in `all`, `mail`, `conferences`, `files` or `here`. See the [list](../../workers/bbs/doors.txt#L107).

## What happens when a member searches from a conference

1. They choose to search in the current place. The window sends the words, `here` and the number of the conference.
2. The route reads the tree and the list of the member’s conferences. The search covers this conference and the ones inside it. The index returns the numbers of the posts that may match.
3. The route asks each conference for the current post, as this reader sees it. It checks that the words are still there before it returns the result.
4. When the search includes the MailBox, the route asks the member’s own object. A search everywhere combines both.

## Access and errors

Visitors can search public posts. For a private conference, the answer can be the same as for one that doesn’t exist. If a post was removed, or the person lost the right to read it, it disappears from the results. If one source doesn’t answer, the page can show the other results with a warning.

## Tests

[search/door.test.ts](../../test/search/door.test.ts) covers the choice of place, current rights and posts that have changed. When you test a change, check the window that a result opens as well.

## Where to start a change

- If a conference is missing from the results, start in `search/reach.ts`.
- If a result is out of date, compare the index with the current post.
- For private messages, start in `mail/box.ts`.

[All the area guides](README.md)
