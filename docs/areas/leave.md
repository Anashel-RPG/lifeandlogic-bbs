# Copy or delete an account

In **Settings → More settings…**, **Copy of my account…** prepares a ZIP file. **Delete my account…** ends all the member’s sessions and opens a receipt, which can show that some of the work is still in progress.

## Files

| File | What it does |
|---|---|
| [leave/export.ts](../../workers/bbs/app/leave/export.ts) | Asks for a copy, shows its progress and offers the download |
| [leave/leave.ts](../../workers/bbs/app/leave/leave.ts) and [leave/receipt.ts](../../workers/bbs/app/leave/receipt.ts) | Ask the member to type their name, then show the receipt |
| [leave/doors.ts](../../workers/bbs/src/leave/doors.ts) and [leave/person.ts](../../workers/bbs/src/leave/person.ts) | Check the member’s identity and that they signed in recently, then start the work |
| [leave/copy.ts](../../workers/bbs/src/leave/copy.ts) and [leave/receipt.ts](../../workers/bbs/src/leave/receipt.ts) | Build the ZIP file, and turn the number of records removed into a receipt |

## Stored data

`Person.copy` follows the copy. `Person.leaving` holds the receipt number and the progress of the cleanup. The bucket `FILES` holds the parts of the copy, and the receipts. See the [register](../../workers/bbs/stores.txt#L79-L86).

## Routes

`GET /api/export`, `POST /api/export`, `GET /files/export/:part` and `POST /api/leave` require `self`, the right of a person over their own account. `GET /api/receipts/:number` is open to anybody who has the receipt number. See the [list](../../workers/bbs/doors.txt#L125-L129).

## What happens when a member deletes their account

1. The member chooses **Delete my account…** and types their name. The page sends it to `POST /api/leave`.
2. The route checks how long ago they signed in. The member’s object compares the name. In a single change, it marks the account as deleted, starts the cleanup and ends every session.
3. The board writes the first receipt and returns its number, and the page opens it. If the receipt can’t be written at that moment, the cleanup writes it later.

## Access and errors

If the name is wrong, nothing changes. If the session is too old, the member needs a new sign-in link before they can delete the account or download the copy. The receipt number should stay private. To understand the numbers in a receipt, read [what stays](../data.md#what-stays).

## Tests

[leave/end.test.ts](../../test/leave/end.test.ts) covers the confirmation, suspension and the end of the sessions. [leave/copy.test.ts](../../test/leave/copy.test.ts) opens the ZIP file and checks its contents.

## Where to start a change

- For the text and questions, start in the window concerned.
- If a number in the receipt doesn’t change, compare the [list of places to clean up](../data.md#delete-an-account) with the member’s object and `leave/receipt.ts`.

[All the area guides](README.md)
