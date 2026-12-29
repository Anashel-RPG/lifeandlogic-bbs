# Operator’s Console and Telemetry

Choose **Service → Operator’s Console** to handle reports, check members and read the log. Open **Telemetry** and choose **Requests** to see a graph for the selected period.

## Files

| File | Purpose |
|---|---|
| [ops/console.ts](../../workers/bbs/app/ops/console.ts) and [ops/telemetry.ts](../../workers/bbs/app/ops/telemetry.ts) | The console controls the button. The graph window requests a page and range. |
| [ops/doors.ts](../../workers/bbs/src/ops/doors.ts) and [ops/telemetry.ts](../../workers/bbs/src/ops/telemetry.ts) | The console reports whether counts are available. The graph door checks the request. |
| [ops/census.ts](../../workers/bbs/src/ops/census.ts) | It collects the nightly storage figures separately. |
| [index.ts](../../workers/telemetry/src/index.ts) and [counts.ts](../../workers/telemetry/src/counts.ts) | The telemetry Worker accepts private calls and reads saved totals. |

## Data owner

The board’s `Desk` owns cases and the log. `Access` keeps staff rights. `Watch` tracks alerts and census progress. The private telemetry service also has a class called `Desk`. Its [`Counts` object](../../workers/telemetry/stores.txt) owns the graph data. See the [store register](../../workers/bbs/stores.txt#L100-L122).

## Doors

Member reports use `/api/reports`. Filing one counts `report`. Console routes under `/api/ops` and case files require the staff right `operate`. See the [door table](../../workers/bbs/doors.txt#L108-L124).

## From the click to the store

1. Open the console. `GET /api/ops` tells the page whether the telemetry binding exists. The page hides the button when it is absent.
2. Choose Requests and a range. `GET /api/ops/telemetry` checks staff access and the allowed page and range.
3. The board calls the private `view` method. It checks the caller and inputs and asks `Counts` for the period. The object reads `Counts.doors` and release marks. The window draws the returned columns.

## Protection

A direct graph request without the binding fails. A period before collection has no measurement. An unmeasured time appears as a dash. See [graph checks](../operator.md#the-telemetry) before treating a gap as downtime.

## Tests

[ops-page/telemetry.test.ts](../../test/ops-page/telemetry.test.ts) checks the display. [ops/gate.test.ts](../../test/ops/gate.test.ts) checks staff access and [telemetry/door.test.ts](../../test/telemetry/door.test.ts) checks the private caller.

## Where to start a change

Start in the graph window for labels. For missing data follow the [collection diagram](../architecture.md#what-is-counted) before changing the read path.

[All areas and shared files](README.md)
