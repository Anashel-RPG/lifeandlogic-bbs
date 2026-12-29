# Calendar and invitations

Open an invitation in the MailBox and choose **Accept**. The event appears on your Calendar and the organiser sees your answer. A conference can also share dates with its readers.

## Files

| File | Purpose |
|---|---|
| [dates/event.ts](../../workers/bbs/app/dates/event.ts) and [dates/calendar.ts](../../workers/bbs/app/dates/calendar.ts) | The editor saves an event. Calendar requests a period and refreshes on changes. |
| [dates/invitation.ts](../../workers/bbs/app/dates/invitation.ts) and [dates/show.ts](../../workers/bbs/app/dates/show.ts) | The invitation shows the choices and sends the selected answer. |
| [dates/doors.ts](../../workers/bbs/src/dates/doors.ts) | It separates personal events from conference dates and combines the lists for a period. |
| [dates/person.ts](../../workers/bbs/src/dates/person.ts) and [dates/conference.ts](../../workers/bbs/src/dates/conference.ts) | These layers write the personal and shared records respectively. |

## Data owner

The organiser’s `Person` owns the event and `Person.guests`. Each invitee has a `Person.dates` row. A conference owns `Conference.dates`. See the [store register](../../workers/bbs/stores.txt#L58-L61).

## Doors

All date routes require `member`. `PUT /api/dates/:id` saves an event. `GET /api/dates` reads a period. `POST /api/dates/:id/answer` records a guest’s choice. See the [door table](../../workers/bbs/doors.txt#L91-L95).

## From the click to the store

1. Save a personal event with a guest. The organiser’s object records the date and guest and queues notification. The guest’s object saves the invitation and places a letter in the MailBox.
2. Accept sends `yes`. The guest’s object updates its date, queues an answer and announces a calendar change.
3. Calendar reads the period again. Accepted events appear alongside accessible shared dates. The organiser’s object updates the guest row when the answer arrives.

## Protection

A guest can change an answer. An answer from someone no longer invited cannot update the guest list. Conference dates have no guests. Writing one requires approval rights and changing another author’s date requires removal rights.

## Tests

[dates/dates.test.ts](../../test/dates/dates.test.ts) checks replies, time zones and repeated invitations. [dates/shared.test.ts](../../test/dates/shared.test.ts) checks a loss of rights before saving.

## Where to start a change

Start with the invitation for a new answer control. For a missing event check whether its owner is a person or a conference before changing the period query.

[All areas and shared files](README.md)
