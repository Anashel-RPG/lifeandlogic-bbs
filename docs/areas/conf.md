# Conferences and Community

Members open a conference from **Bulletin Boards**. **About This Board** shows its description and **Permissions** shows its roles. **Community** lists the BBSs created by members.

## Files

| File | What it does |
|---|---|
| [conf/list.ts](../../workers/bbs/app/conf/list.ts) and [home/community.ts](../../workers/bbs/app/home/community.ts) | Draw the list of messages and the list of members’ BBSs |
| [conf/doors.ts](../../workers/bbs/src/conf/doors.ts) and [conf/homes.ts](../../workers/bbs/src/conf/homes.ts) | Handle conferences, and the welcome page, folders and look of a member’s BBS |
| [conf/rules.ts](../../workers/bbs/src/conf/rules.ts) and [conf/conference.ts](../../workers/bbs/src/conf/conference.ts) | Work out what a person can do. The object holds the description and the roles given to individual people |
| [conf/copies.ts](../../workers/bbs/src/conf/copies.ts) and [conf/posts.ts](../../workers/bbs/src/conf/posts.ts) | Use a shared copy of the posts when there is one, or read the posts from the conference |

## Stored data

`Conference` holds `Conference.about`, `Conference.rights`, `Conference.posts` and the requests to join. A member’s BBS is a conference with extra settings. See the [register](../../workers/bbs/stores.txt#L43-L57).

## Routes

Visitors can use `GET /api/conferences/:id` and read its posts if the conference allows it. Changing roles and using `/api/homes` require `member`. Creating a conference or a BBS is limited by the counter `make-conference`. See the [list](../../workers/bbs/doors.txt#L44-L73).

## What happens when a member opens a conference

1. The window asks for `GET /api/conferences/:id/posts`, with the folder and the sort order.
2. The route identifies the reader. If there’s no shared copy that this reader can use, the conference applies its roles and reads the posts. Opening a message asks for its text, if the reader is allowed to see it.
3. In Community, [kit/store.ts](../../workers/bbs/app/kit/store.ts) combines the public tree with the conferences the member belongs to. A BBS that accepts requests to join can appear without its activity. An invitation-only BBS isn’t in the public tree.

## Access and errors

A role given to one person can allow more or less than the general role. In a new conference, members can write and visitors see nothing. If a conference is open to visitors, they can read its messages but can’t download the attachments. A private conference that has a controller can be hidden even from an operator.

## Tests

[conf/rights.test.ts](../../test/conf/rights.test.ts) compares what a visitor, a member, a suspended member and an operator can do. When you change access, check the answer for a conference that doesn’t exist too.

## Where to start a change

- For permissions, start with the calculation of roles in `conf/rules.ts`.
- For what Community lists, check the entry in `Board`, then the list that the page builds.

[All the area guides](README.md)
