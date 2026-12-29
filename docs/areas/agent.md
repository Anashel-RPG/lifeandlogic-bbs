# Connect Your Agent

A member’s BBS can have a portal folder, which shows content from a website that the operator has set up. In that folder, a member chooses **Connect Your Agent**. The portal asks them to approve the connection, then the board opens the same folder and file again.

## Files

| File | What it does |
|---|---|
| [home/front.ts](../../workers/bbs/app/home/front.ts) | Opens the portal view of a folder |
| [portal/agent.ts](../../workers/bbs/app/portal/agent.ts) | Starts the connection, handles the return and offers **Disconnect** |
| [agent/doors.ts](../../workers/bbs/src/agent/doors.ts) and [agent/portal.ts](../../workers/bbs/src/agent/portal.ts) | Check the folder and call the portal |
| [agent/person.ts](../../workers/bbs/src/agent/person.ts) | Checks the session and saves the connection in the member’s object |

## Stored data

`Person` holds everything, in four records. See the [register](../../workers/bbs/stores.txt#L12-L15).

- `Person.agent-ask`: the request in progress, and where to return afterwards
- `Person.agent`: the encrypted key of the connection
- `Person.agent-vote`: a vote that waits for the connection
- `Person.agent-ending`: the connections that still have to be ended at the portal

## Routes

All of them require `member`. The start and end of a connection are limited by the counter `agent`, and voting by `vote`. `GET /api/agent` reads the status. The routes for folders, media and votes begin with `/api/portal/` or `/files/portal/`. See the [list](../../workers/bbs/doors.txt#L74-L80).

## What happens when a member connects

1. The member chooses **Connect**. `POST /api/agent/connect` checks the folder and saves the session, a secret proof and the destination in the member’s object. The address of the portal only contains a print of the proof.
2. The portal sends the member back with a code, and the page sends it to `POST /api/agent/finish`. The board asks the portal to complete the connection, using the code and the saved proof.
3. The member’s object checks the session again, and whether the member still has the right to do this. It saves the key and records any vote that was waiting. The page returns to the saved destination.

## Access and errors

Another session can’t complete the request, and the key never reaches the page. **Disconnect** calls `POST /api/agent/disconnect`, which ends the connection on the board right away. If the portal doesn’t answer, the board keeps the key so it can try again.

## Tests

[agent/agent.test.ts](../../test/agent/agent.test.ts) covers another session, a cancelled request, a late code, and a return with one vote.

## Where to start a change

- For what the member sees on return, start in the return window.
- For work that’s waiting, start in the member’s object.
- For the portal’s answers, start in `agent/portal.ts`.

[All the area guides](README.md)
