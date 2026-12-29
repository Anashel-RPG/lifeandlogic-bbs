# MailBox and New Message

A member chooses **New Message**, writes to somebody and presses **Send**. Drafts are saved on the board, so they can continue on another device. A message that hasn’t been sent yet may exist on this device only.

## Files

| File | What it does |
|---|---|
| [mail/compose.ts](../../workers/bbs/app/mail/compose.ts) and [mail/drafts.ts](../../workers/bbs/app/mail/drafts.ts) | The editor notices changes and saves the draft |
| [kit/offline.ts](../../workers/bbs/app/kit/offline.ts) and [kit/turns.ts](../../workers/bbs/app/kit/turns.ts) | The queue decides when to save a message, send it or return it to its writer |
| [mail/doors.ts](../../workers/bbs/src/mail/doors.ts) and [mail/drafts.ts](../../workers/bbs/src/mail/drafts.ts) | Read the fields, check the version of the draft and save the text |
| [mail/person.ts](../../workers/bbs/src/mail/person.ts) and [mail/box.ts](../../workers/bbs/src/mail/box.ts) | Deliver the messages, and count the unread ones |

## Stored data

The writer’s `Person` holds the draft in `Person.drafts`, their copy of the message in `Person.letters` and the record of the send in `Person.sent`. Each recipient’s `Person` holds its own copy. See the [register](../../workers/bbs/stores.txt#L87-L99).

## Routes

The routes for mail, folders, drafts and addresses require `member`. Looking up an address is limited by the counter `find`, and sending by `send`. See the [list](../../workers/bbs/doors.txt#L25-L43).

## What happens when a member sends a message

1. While the member types, the editor sends `PUT /api/drafts/:id`, in the format defined in [shapes/doors.ts](../../workers/bbs/src/shapes/doors.ts) and through [kit/api.ts](../../workers/bbs/app/kit/api.ts). The route calls `saveDraft` on the member’s object. Each change gives the draft a new version number.
2. **Send** puts the draft in the queue on the device. The queue saves any text that isn’t saved yet, then sends the version number to `POST /api/drafts/:id/send`.
3. The board checks the version, finds the recipients, and saves the outgoing message together with the work of delivering it. Each recipient’s object then accepts the delivery.
4. The live connection, `GET /api/line`, brings the recipient’s new unread count to [kit/lines.ts](../../workers/bbs/app/kit/lines.ts). The page refreshes the windows concerned, and [mail/list.ts](../../workers/bbs/app/mail/list.ts) reads `GET /api/mail`.

## Access and errors

An old edit can’t replace a newer draft. If the answer to a send is lost, the page can try again with the same identifiers, and the message isn’t sent twice.

The message waits in the queue if the device is offline, if the board is slow or asks to wait, or if the member has to sign in again. Any other refusal returns it to the writer, and so does the sixth failure of the service. If the device can’t save the queue, the page has to stay open until the message is sent.

## Tests

[mail/drafts.test.ts](../../test/mail/drafts.test.ts) covers two devices that save the same draft. [mail/send.test.ts](../../test/mail/send.test.ts) covers a repeated send and an interrupted delivery.

## Where to start a change

- For what the writer sees, start in `mail/compose.ts`.
- For conflicts between versions, start in the server’s `mail/drafts.ts`.
- For new attempts, start in the queue.

[All the area guides](README.md)
