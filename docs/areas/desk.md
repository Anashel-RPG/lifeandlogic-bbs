# Desktop, Settings and the User Guide

Open **Settings**, choose a look and press **Save**. A member’s choice follows them to another device. **Help → User Guide** opens the book.

## Files

| File | Purpose |
|---|---|
| [desk/index.ts](../../workers/bbs/app/desk/index.ts) and [guide/index.ts](../../workers/bbs/app/guide/index.ts) | The Desktop registers the guide command. The guide loads its reader and offers the PDF. |
| [desk/settings.ts](../../workers/bbs/app/desk/settings.ts) and [kit/store.ts](../../workers/bbs/app/kit/store.ts) | The form finds changed fields and the store applies them on the page. |
| [desk/doors.ts](../../workers/bbs/src/desk/doors.ts) and [desk/person.ts](../../workers/bbs/src/desk/person.ts) | The door validates the fields. The member object saves the change. |

## Data owner

`Person.settings` holds the member’s choices over the defaults. The same object keeps layouts, icon positions, shortcuts, conference seats and read marks. The operator’s `Desk` is a different object. See the [store register](../../workers/bbs/stores.txt#L62-L70).

## Doors

`GET /api/desk` and changes under `/api/desk/` require `member`. The public [User Guide](public.md) also has its own address. See the [door table](../../workers/bbs/doors.txt#L11-L17).

## From the click to the store

1. Select a different look and save. The form compares its fields with the current settings.
2. The page applies the new look immediately. With a member record loaded, it sends `PUT /api/desk/settings`.
3. The door calls `settle` on the session owner. The object checks membership, saves the changed look and sends a `desk` update.
4. The page applies the returned settings. [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) asks for the Desktop and account details again when it hears the update.

## Protection

If the board refuses the change, the page restores the previous fields and reports the failure. A visitor’s local choice does not write a member record. If the guide reader fails to load, the PDF link remains available.

## Tests

[desk/desk.test.ts](../../test/desk/desk.test.ts) covers other devices, invalid settings and a suspension between the door and the write.

## Where to start a change

Start with the form for new controls and [desk/settings.ts](../../workers/bbs/src/desk/settings.ts) for accepted values. Change the guide command in the Desktop part and its presentation in the guide folder.

[All areas and shared files](README.md)
