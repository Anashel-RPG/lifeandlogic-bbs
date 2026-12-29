# MailBox and New Message

Choose **New Message**, address a letter and press **Send**. A draft can reach another device before you send it. A waiting message can still be on this device alone.

## Files

| File | Purpose |
|---|---|
| [mail/compose.ts](../../workers/bbs/app/mail/compose.ts) and [mail/drafts.ts](../../workers/bbs/app/mail/drafts.ts) | The editor tracks changes and saves the draft. |
| [kit/offline.ts](../../workers/bbs/app/kit/offline.ts) and [kit/turns.ts](../../workers/bbs/app/kit/turns.ts) | The queue decides when to save, send or return a message. |
| [mail/doors.ts](../../workers/bbs/src/mail/doors.ts) and [mail/drafts.ts](../../workers/bbs/src/mail/drafts.ts) | The handler reads the fields. The draft layer checks the revision and writes the text. |
| [mail/person.ts](../../workers/bbs/src/mail/person.ts) and [mail/box.ts](../../workers/bbs/src/mail/box.ts) | The mail layer arranges delivery. The mailbox layer reports the unread count. |

## Data owner

The writer’s `Person` owns `Person.drafts`, the mailbox row in `Person.letters` and the record of a completed send in `Person.sent`. Each recipient’s `Person` keeps its own letter. See the [store register](../../workers/bbs/stores.txt#L87-L99).

## Doors

The mail, folder, draft and address doors require `member`. The address lookup counts `find` and sending counts `send`. See the [door table](../../workers/bbs/doors.txt#L25-L43).

## From the click to the store

1. While you type, the editor uses [shapes/doors.ts](../../workers/bbs/src/shapes/doors.ts) and [kit/api.ts](../../workers/bbs/app/kit/api.ts) to send `PUT /api/drafts/:id`. The door calls `saveDraft` on the session owner. A changed draft gets a new revision.
2. Send puts the draft in the device queue. It saves any unsaved text first and sends the revision to `POST /api/drafts/:id/send`.
3. The server checks the revision, resolves names and records the outgoing letter and delivery work. The recipient’s object accepts the delivery.
4. A separate update on `GET /api/line` tells [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) the unread count. The page tells interested windows to refresh. [mail/list.ts](../../workers/bbs/app/mail/list.ts) reads `GET /api/mail`.

## Protection

An old edit cannot overwrite a newer draft. A lost answer can be retried with the same identifiers. Offline, slow, wait and sign-in responses leave work queued. Other refusals or a sixth service failure return it to the writer. Keep the page open if the device cannot save it.

## Tests

Use [mail/drafts.test.ts](../../test/mail/drafts.test.ts) for competing saves and [mail/send.test.ts](../../test/mail/send.test.ts) for a repeated Send or an interrupted delivery.

## Where to start a change

Change the editor for what the writer sees. Start with the draft layer for revision conflicts and the queue for retries.

[All areas and shared files](README.md)
