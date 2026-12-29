# Bulletin Boards and live updates

**Bulletin Boards** shows the tree of conferences and the open chat rooms. If you leave it open while a conference changes, its entry moves without reloading the whole list.

## Files

| File | What it does |
|---|---|
| [desk/board.ts](../../workers/bbs/app/desk/board.ts) and [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) | The window displays the tree, and the live connection receives the updates |
| [board/doors.ts](../../workers/bbs/src/board/doors.ts) and [board/copies.ts](../../workers/bbs/src/board/copies.ts) | Choose the version of the tree that this reader can see, from a shared copy if possible |
| [board/board.ts](../../workers/bbs/src/board/board.ts) and [board/tree.ts](../../workers/bbs/src/board/tree.ts) | Record the changes and build the tree |
| [board/lobby.ts](../../workers/bbs/src/board/lobby.ts) and [board/hall.ts](../../workers/bbs/src/board/hall.ts) | Keep the Desktops connected and send each one the changes it’s allowed to see |

## Stored data

The object `Board` named `board` holds the conferences in `Board.branches`, the open rooms in `Board.rooms` and the version of the tree in `Board.v`. The other `Board` objects are lobbies, which only hold connections. What each person has read is in their own `Person`. See the [register](../../workers/bbs/stores.txt#L16-L28).

## Routes

`GET /api/desk/board` is open to everybody. `GET /api/lobby` requires `member` and a current session. See the [list](../../workers/bbs/doors.txt#L130-L131).

## What happens when a conference changes

1. The window opens. If the page doesn’t have a tree yet, [kit/store.ts](../../workers/bbs/app/kit/store.ts) asks for one. If there’s no shared copy, `board` reads its conferences and rooms.
2. Something changes in a listed conference. [conf/conference.ts](../../workers/bbs/src/conf/conference.ts) tells `board`, which updates its entry and informs the lobbies.
3. Each lobby goes through its connections and sends a `board` message. The page applies the changes it contains. If its version is still behind, it asks for a new tree after a delay. A change in a private conference can make the page read the Desktop again.
4. The window is redrawn from the tree, the conferences the member belongs to and what they’ve read.

## Access and errors

Visitors only receive public conferences. The updates of a private conference go to the connections of its members. If a lobby doesn’t answer, the board saves the update and tries again.

## Tests

[board/lobby.test.ts](../../test/board/lobby.test.ts) covers who can connect, how updates are sent, and notices. [board/tree.test.ts](../../test/board/tree.test.ts) covers repeated reads.

## Where to start a change

- If a conference is missing from the tree, start in `board/tree.ts`.
- If an update doesn’t arrive, start in `board/lobby.ts`.
- For who can see a conference, see [Conferences](conf.md).

[All the area guides](README.md)
