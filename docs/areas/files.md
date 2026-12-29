# Attachments and File Library

Choose **Attach a File…** in a draft. The attachment row shows progress. Open an attached photo to see it in the picture viewer.

## Files

| File | Purpose |
|---|---|
| [files/attach.ts](../../workers/bbs/app/files/attach.ts) and [files/uploads.ts](../../workers/bbs/app/files/uploads.ts) | The chooser adds a row. The uploader prepares the file and sends missing parts. |
| [files/photo.ts](../../workers/bbs/app/files/photo.ts) and [files/viewer.ts](../../workers/bbs/app/files/viewer.ts) | The first removes photo metadata where possible. The second displays pictures, text, audio and video. |
| [files/doors.ts](../../workers/bbs/src/files/doors.ts) and [files/parts.ts](../../workers/bbs/src/files/parts.ts) | These files route uploads, complete the file in the bucket and check its contents. |
| [files/person.ts](../../workers/bbs/src/files/person.ts) and [files/kinds.ts](../../workers/bbs/src/files/kinds.ts) | The member layer records progress. The type rules check the bytes and extension. |

## Data owner

`Person.uploads` identifies the member’s file. `Person.upload_parts` records part numbers and bucket tags. The bytes go to `FILES`. The bucket’s hold records link the file to places that use it. See the [store register](../../workers/bbs/stores.txt#L71-L78).

## Doors

`POST /api/files` counts `upload`. File changes and attachment downloads require `member`. `GET /api/conferences/:id/library` is an open route for listing files. See the [door table](../../workers/bbs/doors.txt#L96-L106).

## From the click to the store

1. Select a photo. The page prepares the bytes and sends the identifier, name and size to start an upload. The member object records the upload.
2. Each `PUT /api/files/:id/parts/:n` writes a part to the bucket. The member object records its tag. After a break the page can ask which parts are present.
3. `POST /api/files/:id/finish` completes the upload and checks the stored file. The page can use the draft attachment route to open the saved picture.

## Protection

The door checks the member’s right again during upload. A missing upload at the bucket can require a fresh start. See [file privacy and access](../data.md#files) before changing photo handling.

## Tests

[files/upload.test.ts](../../test/files/upload.test.ts) covers interrupted and repeated parts. [files/download.test.ts](../../test/files/download.test.ts) covers access to stored files.

## Where to start a change

Start in the uploader for progress and retries. Check the part handler and the member’s record together for completion problems.

[All areas and shared files](README.md)
