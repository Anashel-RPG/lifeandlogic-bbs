# Operator’s Console and Telemetry

An operator chooses **Service → Operator’s Console** to answer reports, look up members and read the log. From there, **Telemetry** shows graphs of the board’s activity for the chosen period.

## Files

| File | What it does |
|---|---|
| [ops/console.ts](../../workers/bbs/app/ops/console.ts) and [ops/telemetry.ts](../../workers/bbs/app/ops/telemetry.ts) | The console shows the **Telemetry** button if it’s available. The window asks for a page and a period |
| [ops/doors.ts](../../workers/bbs/src/ops/doors.ts) and [ops/telemetry.ts](../../workers/bbs/src/ops/telemetry.ts) | Tell the console whether Telemetry is available, and check each request for a graph |
| [ops/census.ts](../../workers/bbs/src/ops/census.ts) | Counts the stored data once a night |
| [index.ts](../../workers/telemetry/src/index.ts) and [counts.ts](../../workers/telemetry/src/counts.ts) | The Telemetry Worker, which answers the board and reads the saved totals |

## Stored data

On the board, `Desk` holds the reports and the log, `Access` the operators’ rights, and `Watch` the alerts and the progress of the nightly count. See the [register](../../workers/bbs/stores.txt#L100-L122).

The Telemetry Worker has a class that’s also called `Desk`. Its data for the graphs is in [`Counts`](../../workers/telemetry/stores.txt).

## Routes

Members send reports through `/api/reports`, limited by the counter `report`. The console’s routes, under `/api/ops`, and the files of a case require the operator’s right `operate`. See the [list](../../workers/bbs/doors.txt#L108-L124).

## What happens when an operator opens a graph

1. The console opens. `GET /api/ops` tells the page whether the board is connected to Telemetry. If it isn’t, the page hides the button.
2. The operator chooses **Requests** and a period. `GET /api/ops/telemetry` checks their rights, the page and the period.
3. The board calls the private method `view`. Telemetry checks who is calling and what they asked for, then reads `Counts.doors` and the marks of the versions. The window draws the columns.

## Access and errors

If the board isn’t connected to Telemetry, a direct request for a graph fails. Periods before the counting started have no numbers, and a time that wasn’t measured appears as a dash. Before you conclude that the board was down, read [what an empty column means](../operator.md#telemetry-settings).

## Tests

[ops-page/telemetry.test.ts](../../test/ops-page/telemetry.test.ts) covers the display, [ops/gate.test.ts](../../test/ops/gate.test.ts) the operator’s rights and [telemetry/door.test.ts](../../test/telemetry/door.test.ts) the check on who is calling.

## Where to start a change

- For the text in the window, start in the page’s `ops/telemetry.ts`.
- If numbers are missing, follow [the diagram of the counting](../architecture.md#what-is-counted) before you change how they’re read.

[All the area guides](README.md)
