# Shared requests and live updates

Open **Bulletin Boards** and leave it open. The first list comes from a request. A later change can arrive on a live line. Shapes describes both exchanges and has no window of its own.

## Files

| File | Purpose |
|---|---|
| [shapes/doors.ts](../../workers/bbs/src/shapes/doors.ts) | It pairs each typed request with its input and result. |
| [shapes/lines.ts](../../workers/bbs/src/shapes/lines.ts) | It describes messages from members, lobbies, conferences and rooms. |
| [kit/api.ts](../../workers/bbs/app/kit/api.ts) and [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) | These helpers send requests and interpret live messages. |
| [desk/board.ts](../../workers/bbs/app/desk/board.ts) and [kit/store.ts](../../workers/bbs/app/kit/store.ts) | The window watches the tree held by the page. |

## Data owner

Shapes owns no records. In this example `Board` owns `Board.branches` and `Board.v`. See the [store register](../../workers/bbs/stores.txt#L16-L28).

## Doors

Shapes registers no doors. The example uses the open `GET /api/desk/board` and the member line `GET /api/lobby`. See the [door table](../../workers/bbs/doors.txt#L130-L131).

## From the click to the store

1. Open the window with no tree on the page. The store asks for a tree with an optional version number. The typed result is `Tree`.
2. [board/doors.ts](../../workers/bbs/src/board/doors.ts) selects the reader’s view. On a cache miss [board/board.ts](../../workers/bbs/src/board/board.ts) builds the tree from the saved branches and rooms.
3. A lobby update of type `LobbySays` with `say` set to `board` gives the version and may include moves. The page applies the moves. If its tree still trails, it schedules another read.

## Protection

Types describe the exchange. The door checks the caller at runtime. A seat or session can end while a line opens. The board can close that line and require the page to connect again.

## Tests

Use [board/line-and-session.test.ts](../../test/board/line-and-session.test.ts) for changes during connection and [board/tree.test.ts](../../test/board/tree.test.ts) for the versioned read.

## Where to start a change

Change the shape beside its related messages. Check the handler and both page helpers with the [type and behaviour checks](../../CONTRIBUTING.md#before-you-send-a-change).

[All areas and shared files](README.md)
