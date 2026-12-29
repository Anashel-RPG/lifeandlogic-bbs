# Public pages and shared links

Somebody follows a shared link to a conference. If the conference is open to visitors, they can read it as a plain page without an account. The same address can also open a window on the Desktop.

## Files

| File | What it does |
|---|---|
| [public/doors.ts](../../workers/bbs/src/public/doors.ts) and [public/shell.ts](../../workers/bbs/src/public/shell.ts) | Choose the page and build its HTML |
| [words/links.ts](../../workers/bbs/src/words/links.ts) | Links the readable names in addresses to the numbers of conferences |
| [shell/rules.ts](../../workers/bbs/app/shell/rules.ts) | Finds the window for an address, and builds the address to return to |
| [sign/card.ts](../../workers/bbs/app/sign/card.ts) | Sends that address with the request for a sign-in link, and opens it when the person comes back |

## Stored data

Public pages don’t store anything about members. The list of conferences comes from `Board.branches`, and the description and posts come from `Conference`. See the [register](../../workers/bbs/stores.txt#L43-L57).

## Routes

They’re open to everybody. They include `GET /conferences`, `GET /c/:id`, `GET /c/:id/:n` and the pages with a readable name. The [list](../../workers/bbs/doors.txt#L132-L161) also has the pages of text, the window previews and the sign-in page.

## What happens when somebody follows a link

1. They open `/board/introduce-yourself`. The board finds that this name belongs to the conference `c-arrivals`, and checks that it’s in the public tree.
2. If the page has to be built, the board asks the conference for its posts, as a visitor would see them. The HTML gives `/c/c-arrivals` as the conference’s own address.
3. The browser opens the conference window that matches the address. If the person then does something that needs an account, the sign-in card sends the address with the request. The [sign-in link](sign.md) brings them back to the same window.

## Access and errors

An unknown name gives a “not found” page. Being in the tree doesn’t give anybody access to a post, because the conference checks that itself. A page that has no window can show its text without loading the app.

## Tests

[public/pages.test.ts](../../test/public/pages.test.ts) covers names, missing pages and languages. [shell/rules.test.ts](../../test/shell/rules.test.ts) covers the address to return to.

## Where to start a change

- To add an address, start in `words/links.ts`, then check that the server and the page both recognize it.
- To change text, see [Board text and Help](words.md).

[All the area guides](README.md)
