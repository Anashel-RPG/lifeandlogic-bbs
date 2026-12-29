# Connect and sign in

Choose **Connect…**, enter an address and select **Send the link**. Open the letter’s link in the same browser. A new member chooses a name before using the Desktop.

## Files

| File | Purpose |
|---|---|
| [sign/card.ts](../../workers/bbs/app/sign/card.ts) and [sign/login.ts](../../workers/bbs/app/sign/login.ts) | The card asks for a letter. Login reads the address fragment. |
| [sign/arrival.ts](../../workers/bbs/app/sign/arrival.ts) | It submits the link and handles a retry or a return to the card. |
| [sign/doors.ts](../../workers/bbs/src/sign/doors.ts) and [sign/enter.ts](../../workers/bbs/src/sign/enter.ts) | The doors register the requests. The entry code looks up the address and sets the cookie. |
| [sign/person.ts](../../workers/bbs/src/sign/person.ts) | It records the link request and opens the session. |

## Data owner

`PrintIndex.person` maps an address print to a member. `Person` owns `Person.links`, `Person.sessions` and the work to send a letter. `Tries` counts requests. See the [store register](../../workers/bbs/stores.txt#L142-L157).

## Doors

`POST /sign-in/ask` counts `ask-link` and `POST /sign-in` counts `use-link`. Neither requires an existing session. `POST /api/join` needs `self`. Session management and the personal line require `member`. See the [door table](../../workers/bbs/doors.txt#L3-L10).

## From the click to the store

1. Send the link passes the address, language and return path. For an eligible request the board finds the member by print. The member object records work to send a link.
2. Open the link. The browser’s first request omits the fragment. Login reads it and Arrival sends it in the body of `POST /sign-in`.
3. The handler reads the link and prepares a session. The member object spends the link and saves the session in one change. The response sets a cookie and returns the next destination.

## Protection

The board checks the return path. A link for an ended account cannot open a session. If the link expires, return to the card. For a missing letter, check the [delivery guide](../operator.md#when-a-sign-in-letter-does-not-arrive).

## Tests

[sign/sign-in.test.ts](../../test/sign/sign-in.test.ts) checks the first visit and the letter. [sign/session.test.ts](../../test/sign/session.test.ts) checks session access and expiry.

## Where to start a change

Start with Arrival for link handling and the member object for session lifetime. Check [public links](public.md) when changing the return path.

[All areas and shared files](README.md)
