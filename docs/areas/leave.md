# Account copy, deletion and receipt

In **Settings → More settings…**, use **Copy of my account…** to prepare a ZIP. **Delete my account…** ends your sessions and opens a receipt. The receipt can show work still in progress.

## Files

| File | Purpose |
|---|---|
| [leave/export.ts](../../workers/bbs/app/leave/export.ts) | It requests a copy, follows its progress and offers the download. |
| [leave/leave.ts](../../workers/bbs/app/leave/leave.ts) and [leave/receipt.ts](../../workers/bbs/app/leave/receipt.ts) | These windows confirm the name and display the receipt. |
| [leave/doors.ts](../../workers/bbs/src/leave/doors.ts) and [leave/person.ts](../../workers/bbs/src/leave/person.ts) | The routes check identity and recent sign-in. The member object starts the work. |
| [leave/copy.ts](../../workers/bbs/src/leave/copy.ts) and [leave/receipt.ts](../../workers/bbs/src/leave/receipt.ts) | These files prepare the archive and turn visit counts into the receipt. |

## Data owner

`Person.copy` tracks the export. `Person.leaving` records the receipt number and the progress of the visits. The `FILES` bucket holds separate export pieces and receipt files. See the [store register](../../workers/bbs/stores.txt#L79-L86).

## Doors

`GET /api/export`, `POST /api/export`, `GET /files/export/:part` and `POST /api/leave` use `self`. `GET /api/receipts/:number` is open to someone with the receipt number. See the [door table](../../workers/bbs/doors.txt#L125-L129).

## From the click to the store

1. Choose deletion and type the account name. The page sends the confirmation to the leave door.
2. The door checks the session age. The member object compares the name, records the end and starts the visits in the same change that ends all sessions.
3. The board tries to write the first receipt and returns its number. The page opens the receipt and reads it by number. If the first bucket write fails, the erase job writes it again.

## Protection

Keep the receipt number private. A wrong name leaves the account unchanged. An old session needs a fresh link for deletion or download. Read [what stays](../data.md#what-stays) before interpreting the counts.

## Tests

[leave/end.test.ts](../../test/leave/end.test.ts) checks confirmation, suspension and the end of sessions. [leave/copy.test.ts](../../test/leave/copy.test.ts) opens the ZIP and checks its contents.

## Where to start a change

Start in the relevant window for prompts. For a count that does not change, compare the [visit list](../data.md#the-erase) with the member job and receipt builder.

[All areas and shared files](README.md)
