# The format of requests and live updates

The folder `shapes` describes what the page and the board send each other. It has no window of its own. This guide uses **Bulletin Boards** as an example, because the first list comes from a request, and later changes arrive through a live connection.

## Files

| File | What it does |
|---|---|
| [shapes/doors.ts](../../workers/bbs/src/shapes/doors.ts) | Gives the input and the result of each request |
| [shapes/lines.ts](../../workers/bbs/src/shapes/lines.ts) | Describes the live messages of members, lobbies, conferences and rooms |
| [kit/api.ts](../../workers/bbs/app/kit/api.ts) and [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) | Send the requests and read the live messages |
| [desk/board.ts](../../workers/bbs/app/desk/board.ts) and [kit/store.ts](../../workers/bbs/app/kit/store.ts) | The window shows the tree that the page keeps in memory |

## Stored data

`shapes` doesn’t store anything. In this example, the data is in `Board.branches` and `Board.v`. See the [register](../../workers/bbs/stores.txt#L16-L28).

## Routes

`shapes` has no routes of its own. The example uses `GET /api/desk/board`, which is open to everybody, and the live connection `GET /api/lobby`, for members. See the [list](../../workers/bbs/doors.txt#L130-L131).

## What happens when the tree changes

1. The window opens, and the page doesn’t have a tree yet. It asks for one and can give the version it already knows. The result has the type `Tree`.
2. [board/doors.ts](../../workers/bbs/src/board/doors.ts) chooses what this reader can see. If there’s no shared copy, [board/board.ts](../../workers/bbs/src/board/board.ts) builds the tree from the saved conferences and rooms.
3. Later, the lobby sends a message of type `LobbySays`, with `say` set to `board`. It gives the new version and may include the changes. The page applies them. If its tree is still behind, it plans another read.

## Access and errors

The types only describe the messages. The board still checks who is asking each time. If a member loses access or their session ends while a connection opens, the board can close it, and the page has to connect again.

## Tests

[board/line-and-session.test.ts](../../test/board/line-and-session.test.ts) covers changes during a connection. [board/tree.test.ts](../../test/board/tree.test.ts) covers reading the tree with a version.

## Where to start a change

Change the type next to the related messages. Then check the route and both helpers of the page with the [type check and the tests](../../CONTRIBUTING.md#before-you-send-a-change).

[All the area guides](README.md)
