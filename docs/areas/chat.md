# Public Chat and private rooms

Open **Public Chat**, choose a room and send a line. After a short break in the connection, the room shows the missed lines in order.

## Files

| File | Purpose |
|---|---|
| [chat/index.ts](../../workers/bbs/app/chat/index.ts) and [chat/talk.ts](../../workers/bbs/app/chat/talk.ts) | These files open the room and combine incoming lines with the conversation on screen. |
| [chat/sending.ts](../../workers/bbs/app/chat/sending.ts) | It queues outgoing lines in order for each room. |
| [chat/doors.ts](../../workers/bbs/src/chat/doors.ts) and [chat/room.ts](../../workers/bbs/src/chat/room.ts) | The handlers identify the speaker. The room admits readers, numbers lines and sends updates. |
| [chat/rule.ts](../../workers/bbs/src/chat/rule.ts) | It defines the replay and retention limits. |

## Data owner

`Room` owns `Room.lines`, `Room.members`, `Room.here` and `Room.last`. `Person` keeps invitations and the member’s room list. See the [store register](../../workers/bbs/stores.txt#L29-L42).

## Doors

The room and invitation routes require `member`. `POST /api/rooms/:id/lines` counts `say`. `GET /api/rooms/:id/line` opens the live connection. See the [door table](../../workers/bbs/doors.txt#L81-L90).

## From the click to the store

1. Send a line. The window gives it to the room queue. The sender submits the text with an identifier that stays the same on a retry.
2. The door supplies the member identity. The room looks for a line from that speaker with that identifier. A new line gets a number and a saved row. The room tells connected readers.
3. When the connection returns, [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) supplies the last number seen. The room sends later rows in ascending order, within its last 5,000 lines, before the list of people present. The window combines them by number.

## Protection

The room checks access and available places. A repeated submission can recover the original number. After a burst the sender waits for the interval the room gives it.

## Tests

[chat/talk.test.ts](../../test/chat/talk.test.ts) checks separate rooms, repeated sends and pacing. [chat/away.test.ts](../../test/chat/away.test.ts) checks the order after a break.

## Where to start a change

Start with the sender for a stuck outgoing line. For a gap on return compare the window’s last number with the room’s replay query.

[All areas and shared files](README.md)
