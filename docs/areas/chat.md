# Public Chat and private rooms

A member opens **Public Chat**, chooses a room and writes a line. If the connection drops for a moment, the room sends the lines they missed, in order.

## Files

| File | What it does |
|---|---|
| [chat/index.ts](../../workers/bbs/app/chat/index.ts) and [chat/talk.ts](../../workers/bbs/app/chat/talk.ts) | Open the room and add new lines to the conversation on screen |
| [chat/sending.ts](../../workers/bbs/app/chat/sending.ts) | Sends the member’s lines one after another, in a queue for each room |
| [chat/doors.ts](../../workers/bbs/src/chat/doors.ts) and [chat/room.ts](../../workers/bbs/src/chat/room.ts) | Identify who is writing. The room checks who can enter, numbers the lines and sends the updates |
| [chat/rule.ts](../../workers/bbs/src/chat/rule.ts) | Sets how many lines can be sent again after a break, and how long lines are kept |

## Stored data

`Room` holds `Room.lines`, `Room.members`, `Room.here` and `Room.last`. `Person` holds the invitations and the member’s list of rooms. See the [register](../../workers/bbs/stores.txt#L29-L42).

## Routes

The routes for rooms and invitations require `member`. `POST /api/rooms/:id/lines` is limited by the counter `say`. `GET /api/rooms/:id/line` opens the live connection. See the [list](../../workers/bbs/doors.txt#L81-L90).

## What happens when a member writes a line

1. The window adds the line to the room’s queue. It’s sent with an identifier that stays the same if it has to be sent again.
2. The route adds the member’s identity. The room checks whether it already has a line from this person with this identifier. If not, it gives the line a number, saves it and tells everyone who is connected.
3. After a break, [kit/lines.ts](../../workers/bbs/app/kit/lines.ts) tells the room the last number it received. The room sends the lines that follow, in order, from its last 5,000. It then sends the list of people who are there. The window uses the numbers to put everything in the right place.

## Access and errors

The room checks that the person can enter and that there’s a place left. If a line is sent twice, the room answers with its original number. If a member writes too fast, the queue waits as long as the room asks.

## Tests

[chat/talk.test.ts](../../test/chat/talk.test.ts) covers separate rooms, repeated lines and the sending limit. [chat/away.test.ts](../../test/chat/away.test.ts) covers the order of the lines after a break.

## Where to start a change

- If a line stays in the queue, start in `chat/sending.ts`.
- If lines are missing after a break, compare the last number the window received with what the room sends back.

[All the area guides](README.md)
