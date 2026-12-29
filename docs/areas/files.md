# Attachments and File Library

A member chooses **Attach a File…** in a draft and sees the progress of the upload. When they open an attached photo, it appears in the picture viewer.

## Files

| File | What it does |
|---|---|
| [files/attach.ts](../../workers/bbs/app/files/attach.ts) and [files/uploads.ts](../../workers/bbs/app/files/uploads.ts) | Add the file to the message, prepare it and send the parts that are missing |
| [files/photo.ts](../../workers/bbs/app/files/photo.ts) and [files/viewer.ts](../../workers/bbs/app/files/viewer.ts) | The first removes hidden information from photos when it can. The second shows pictures, text, sound and video |
| [files/doors.ts](../../workers/bbs/src/files/doors.ts) and [files/parts.ts](../../workers/bbs/src/files/parts.ts) | Receive the parts, complete the file in the bucket and check its contents |
| [files/person.ts](../../workers/bbs/src/files/person.ts) and [files/kinds.ts](../../workers/bbs/src/files/kinds.ts) | Record the progress of the upload, and check the type of the file from its bytes and its extension |

## Stored data

`Person.uploads` lists the member’s files, and `Person.upload_parts` the number and bucket tag of each part. The file itself is in the bucket `FILES`. Other records in the bucket link the file to the places that use it. See the [register](../../workers/bbs/stores.txt#L71-L78).

## Routes

`POST /api/files` is limited by the counter `upload`. Changing a file or downloading an attachment requires `member`. `GET /api/conferences/:id/library`, which lists files, is an open route. See the [list](../../workers/bbs/doors.txt#L96-L106).

## What happens when a member attaches a photo

1. The page prepares the photo, then sends its identifier, name and size to start the upload. The member’s object records it.
2. Each `PUT /api/files/:id/parts/:n` saves one part in the bucket, and the member’s object records its tag. If the connection breaks, the page can ask which parts have arrived.
3. `POST /api/files/:id/finish` completes the upload and checks the file. The page can then open the saved photo from the draft.

## Access and errors

The board checks the member’s rights again during the upload. If the bucket no longer has the upload, it may have to start again from the beginning. Before you change the way photos are handled, read [what the data guide says about files](../data.md#files).

## Tests

[files/upload.test.ts](../../test/files/upload.test.ts) covers interrupted uploads and parts sent twice. [files/download.test.ts](../../test/files/download.test.ts) covers who can open a file.

## Where to start a change

- For progress and new attempts, start in `files/uploads.ts`.
- If an upload doesn’t complete, look at `files/parts.ts` and the member’s record together.

[All the area guides](README.md)
