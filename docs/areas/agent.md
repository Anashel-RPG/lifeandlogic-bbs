# Connect Your Agent

In a member’s BBS, open a portal folder and choose **Connect Your Agent**. The portal asks for the connection. On return the board can reopen the same folder and file.

## Files

| File | Purpose |
|---|---|
| [home/front.ts](../../workers/bbs/app/home/front.ts) | It opens the portal view for a configured folder. |
| [portal/agent.ts](../../workers/bbs/app/portal/agent.ts) | It starts the connection, handles the return and offers Disconnect. |
| [agent/doors.ts](../../workers/bbs/src/agent/doors.ts) and [agent/portal.ts](../../workers/bbs/src/agent/portal.ts) | The handlers check the folder and use the portal service. |
| [agent/person.ts](../../workers/bbs/src/agent/person.ts) | The member object checks the session and records the connection. |

## Data owner

`Person.agent-ask` holds the pending request and return location. `Person.agent` keeps the portal’s sealed handle. `Person.agent-vote` holds a pending vote and `Person.agent-ending` tracks handles awaiting disconnection. See the [store register](../../workers/bbs/stores.txt#L12-L15).

## Doors

These doors require `member`. Connect and finish count `agent`. `GET /api/agent` reads the status. The folder, media and voting doors use `/api/portal/` or `/files/portal/`. Voting counts `vote`. See the [door table](../../workers/bbs/doors.txt#L74-L80).

## From the click to the store

1. Choose Connect. `POST /api/agent/connect` checks the folder and saves the session, proof and destination on the member object. Only a print of the proof goes in the portal address.
2. The return window sends the code to `POST /api/agent/finish`. The board asks the portal to finish with the code and saved proof.
3. The member object checks the session and standing again, saves the handle and records any pending vote. The page returns to the saved destination.

## Protection

Another session cannot finish the request. The handle stays off the page. **Disconnect** calls `POST /api/agent/disconnect`. The active link disappears locally. If the portal fails to answer, the pending handle stays for another attempt.

## Tests

[agent/agent.test.ts](../../test/agent/agent.test.ts) checks a different session, cancellation, a late code and a return with one vote.

## Where to start a change

Start in the return window for navigation, the member object for pending work and the service adapter for portal responses.

[All areas and shared files](README.md)
