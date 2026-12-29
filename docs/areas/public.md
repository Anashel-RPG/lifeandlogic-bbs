# Public pages and shared links

Follow a shared board link. A visitor can read the plain page when the conference grants access. The same address can open a Desktop window.

## Files

| File | Purpose |
|---|---|
| [public/doors.ts](../../workers/bbs/src/public/doors.ts) and [public/shell.ts](../../workers/bbs/src/public/shell.ts) | The handlers select the page and the shell lays its words into HTML. |
| [words/links.ts](../../workers/bbs/src/words/links.ts) | It maps familiar names to board numbers. |
| [shell/rules.ts](../../workers/bbs/app/shell/rules.ts) | It matches a path to a window and builds the return path. |
| [sign/card.ts](../../workers/bbs/app/sign/card.ts) | It sends the destination with a link request and restores it on return. |

## Data owner

Public pages own no member records. `Board.branches` supplies the list of boards. `Conference` owns the description and `Conference.posts`. See the [store register](../../workers/bbs/stores.txt#L43-L57).

## Doors

The open routes include `GET /conferences`, `GET /c/:id`, `GET /c/:id/:n` and their named board pages. The table also lists the public papers, window previews and sign-in page. See the [door table](../../workers/bbs/doors.txt#L132-L161).

## From the click to the store

1. Open `/board/introduce-yourself`. The public handler resolves the name to `c-arrivals` and checks the public tree.
2. To build a fresh page, it asks the conference for its visitor view and posts. The shell returns HTML with `/c/c-arrivals` as the board’s own path.
3. The browser maps the path to a conference window. When a member action requires sign-in, the card sends the return path with the request. The [link](sign.md) brings the reader back to the selected window.

## Protection

An unknown board name gives a missing page. A tree entry alone never grants access to a post. A page without an app window can display its text without loading the app.

## Tests

[public/pages.test.ts](../../test/public/pages.test.ts) checks names, missing pages and languages. [shell/rules.test.ts](../../test/shell/rules.test.ts) checks the return path.

## Where to start a change

For another shared address, start with the names and compare the server route with the shell match. For new text see [Words](words.md).

[All areas and shared files](README.md)
