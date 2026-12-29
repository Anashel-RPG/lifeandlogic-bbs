# Conferences and Community

Open a discussion from **Bulletin Boards**. Use **About This Board** to read the description and **Permissions** to inspect roles. **Community** lists the member boards you can find.

## Files

| File | Purpose |
|---|---|
| [conf/list.ts](../../workers/bbs/app/conf/list.ts) and [home/community.ts](../../workers/bbs/app/home/community.ts) | These windows draw discussions and the member board list. |
| [conf/doors.ts](../../workers/bbs/src/conf/doors.ts) and [conf/homes.ts](../../workers/bbs/src/conf/homes.ts) | These files handle conferences and the entry, folders and appearance of a member’s BBS. |
| [conf/rules.ts](../../workers/bbs/src/conf/rules.ts) and [conf/conference.ts](../../workers/bbs/src/conf/conference.ts) | The rules compute access. The object keeps the description and individual grants. |
| [conf/copies.ts](../../workers/bbs/src/conf/copies.ts) and [conf/posts.ts](../../workers/bbs/src/conf/posts.ts) | These files choose a suitable copy or read the posts themselves. |

## Data owner

`Conference` owns `Conference.about`, `Conference.rights`, `Conference.posts` and requests to join. A member’s BBS uses a conference with home settings. See the [store register](../../workers/bbs/stores.txt#L43-L57).

## Doors

`GET /api/conferences/:id` and its posts can take visitor requests. Changing rights and using `/api/homes` require `member`. Creating a conference or BBS counts `make-conference`. See the [door table](../../workers/bbs/doors.txt#L44-L73).

## From the click to the store

1. Open a conference in list view. The window asks `GET /api/conferences/:id/posts` with the selected sort and folder.
2. The door identifies the reader. If there is no suitable shared copy, the conference applies its roles and reads the saved posts. Open a row to read its permitted contents.
3. In Community, [kit/store.ts](../../workers/bbs/app/kit/store.ts) combines the tree and the member’s seats. A board that accepts requests can show a card without activity. An invitation-only board stays outside the shared tree.

## Protection

A named role can raise or lower a member’s default rights. A new conference can let members contribute while visitors see nothing. Visitors need public reading rights and cannot download attachments. A private board with a controller can be invisible even to an operator.

## Tests

[conf/rights.test.ts](../../test/conf/rights.test.ts) compares a visitor, a member, a suspended reader and an operator. Check the missing-board response too.

## Where to start a change

Start with the role calculation for permission changes. For a Community listing check the branch in the object and then the page’s combined list.

[All areas and shared files](README.md)
