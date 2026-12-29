# Connect and sign in

A person chooses **Connect…**, types their email address and selects **Send the link**. They open the link from the email in the same browser. New members then choose a name before they can use the Desktop.

## Files

| File | What it does |
|---|---|
| [sign/card.ts](../../workers/bbs/app/sign/card.ts) and [sign/login.ts](../../workers/bbs/app/sign/login.ts) | The sign-in card asks for the email. `login.ts` reads the part of the address that comes after `#` |
| [sign/arrival.ts](../../workers/bbs/app/sign/arrival.ts) | Sends the link to the board, and handles a new attempt or a return to the card |
| [sign/doors.ts](../../workers/bbs/src/sign/doors.ts) and [sign/enter.ts](../../workers/bbs/src/sign/enter.ts) | Receive the requests, look up the address and set the cookie |
| [sign/person.ts](../../workers/bbs/src/sign/person.ts) | Records the request for a link, and opens the session |

## Stored data

`PrintIndex.person` finds the member from the print of an address. `Person` holds the links in `Person.links`, the sessions in `Person.sessions` and the email that has to be sent. `Tries` counts the requests. See the [register](../../workers/bbs/stores.txt#L142-L157).

## Routes

`POST /sign-in/ask` is limited by the counter `ask-link`, and `POST /sign-in` by `use-link`. Neither needs a session. `POST /api/join` requires `self`, the right of a person over their own account. Managing sessions and opening the personal live connection require `member`. See the [list](../../workers/bbs/doors.txt#L3-L10).

## What happens when a person signs in

1. **Send the link** sends the email address, the language and the address to return to. If this person can join, the board finds the member from the print of the email address, and the member’s object prepares the email.
2. The person opens the link. The browser doesn’t send the part after `#` when it asks for the page. `login.ts` reads it, and `arrival.ts` sends it in the body of `POST /sign-in`.
3. The board reads the link and prepares a session. In one change, the member’s object marks the link as used and saves the session. The answer sets a cookie and says which page to open.

## Access and errors

The board checks the address to return to. The link of a deleted account can’t open a session. If a link has expired, the person goes back to the card and asks for another one. If the email doesn’t arrive, see [the operator’s guide](../operator.md#when-a-sign-in-email-doesnt-arrive).

## Tests

[sign/sign-in.test.ts](../../test/sign/sign-in.test.ts) covers the first visit and the email. [sign/session.test.ts](../../test/sign/session.test.ts) covers access and the end of a session.

## Where to start a change

- For links, start in `sign/arrival.ts`.
- For how long a session lasts, start in the member’s object.
- If you change the address to return to, check the [public links](public.md) too.

[All the area guides](README.md)
