# Desktop, Settings and the User Guide

A member opens **Settings**, chooses a look and presses **Save**. Their choice follows them to their other devices. **Help → User Guide** opens the book.

## Files

| File | What it does |
|---|---|
| [desk/index.ts](../../workers/bbs/app/desk/index.ts) and [guide/index.ts](../../workers/bbs/app/guide/index.ts) | The Desktop adds the User Guide to the Help menu. The guide loads its reader and offers the PDF |
| [desk/settings.ts](../../workers/bbs/app/desk/settings.ts) and [kit/store.ts](../../workers/bbs/app/kit/store.ts) | Find what the member changed in the form, and apply it on the page |
| [desk/doors.ts](../../workers/bbs/src/desk/doors.ts) and [desk/person.ts](../../workers/bbs/src/desk/person.ts) | Check the values, then save them in the member’s object |

## Stored data

`Person.settings` holds the choices that differ from the default settings. The same object holds the window layouts, icon positions, shortcuts, list of conferences and what the member has read. The object named `Desk` is something else: it belongs to the operator. See the [register](../../workers/bbs/stores.txt#L62-L70).

## Routes

`GET /api/desk`, and every change under `/api/desk/`, require `member`. The [User Guide](public.md) also has a public address. See the [list](../../workers/bbs/doors.txt#L11-L17).

## What happens when a member saves a new look

1. The form compares its values with the current settings.
2. The page shows the new look right away. If the person is signed in, it also sends `PUT /api/desk/settings`.
3. The route calls `settle` on the member’s object, which checks that they’re still a member, saves the look and sends a `desk` update.
4. The page applies the settings it receives. When [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) receives the update on another device, that page reads the Desktop and account details again.

## Access and errors

If the board refuses the change, the page goes back to the previous settings and says so. A visitor’s choice stays in their browser. If the reader of the User Guide can’t load, the link to the PDF still works.

## Tests

[desk/desk.test.ts](../../test/desk/desk.test.ts) covers other devices, invalid settings, and a member who is suspended while the change is being saved.

## Where to start a change

- For a new setting, start with the form, then add the accepted values in [desk/settings.ts](../../workers/bbs/src/desk/settings.ts).
- To move the User Guide in the menu, change `desk/index.ts`. For the way it looks, use the `guide` folder.

[All the area guides](README.md)
