# Bulletin Boards and live changes

Open **Bulletin Boards** to see the conference tree and open rooms. Leave it open while a conference changes. Its entry can move without a full reload.

## Files

| File | Purpose |
|---|---|
| [desk/board.ts](../../workers/bbs/app/desk/board.ts) and [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) | The window watches the tree. The line helper reads lobby updates. |
| [board/doors.ts](../../workers/bbs/src/board/doors.ts) and [board/copies.ts](../../workers/bbs/src/board/copies.ts) | The route selects the reader’s version of the cached tree. |
| [board/board.ts](../../workers/bbs/src/board/board.ts) and [board/tree.ts](../../workers/bbs/src/board/tree.ts) | The main object records changes and builds the tree. |
| [board/lobby.ts](../../workers/bbs/src/board/lobby.ts) and [board/hall.ts](../../workers/bbs/src/board/hall.ts) | The lobby code selects a connection and sends the changes it may hear. |

## Data owner

The `board` instance of `Board` owns `Board.branches`, `Board.rooms` and the tree version `Board.v`. Lobby instances hold connections. Individual marks belong to the member. See the [store register](../../workers/bbs/stores.txt#L16-L28).

## Doors

`GET /api/desk/board` is open. `GET /api/lobby` requires `member` and a current session. See the [door table](../../workers/bbs/doors.txt#L130-L131).

## From the click to the store

1. Open the window. If the page lacks a tree, [kit/store.ts](../../workers/bbs/app/kit/store.ts) asks for it. On a cache miss the main object reads the branches and rooms.
2. A change to a listed conference reaches the board through [conf/conference.ts](../../workers/bbs/src/conf/conference.ts). The main object updates the branch and tells the lobbies.
3. Each lobby checks its connections and sends a `board` message. The page applies supplied moves. If the version still trails, it asks for a fresh tree after a delay. A private change can prompt a new Desktop read.
4. The window redraws from the tree, seats and read marks.

## Protection

Visitors get the public selection. Private updates depend on the places recorded for the connection. The board records work for a lobby that fails to answer.

## Tests

[board/lobby.test.ts](../../test/board/lobby.test.ts) checks admission, distribution and notices. [board/tree.test.ts](../../test/board/tree.test.ts) checks repeated reads.

## Where to start a change

Start with the tree builder for a missing branch and the lobby sender for a missing update. For the rights behind a branch see [conferences](conf.md).

[All areas and shared files](README.md)
