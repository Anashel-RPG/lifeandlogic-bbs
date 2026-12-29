# Calendar and invitations

A member opens an invitation in the MailBox and chooses **Accept**. The event appears in their Calendar, and the organizer sees the answer. A conference can also share dates with its readers.

## Files

| File | What it does |
|---|---|
| [dates/event.ts](../../workers/bbs/app/dates/event.ts) and [dates/calendar.ts](../../workers/bbs/app/dates/calendar.ts) | The first saves an event. The second shows a day, a week or a month, and updates when something changes |
| [dates/invitation.ts](../../workers/bbs/app/dates/invitation.ts) and [dates/show.ts](../../workers/bbs/app/dates/show.ts) | Show the invitation and send the answer |
| [dates/doors.ts](../../workers/bbs/src/dates/doors.ts) | Separates personal events from conference dates, and combines them for the period on screen |
| [dates/person.ts](../../workers/bbs/src/dates/person.ts) and [dates/conference.ts](../../workers/bbs/src/dates/conference.ts) | Save the personal events and the shared dates |

## Stored data

The organizer’s `Person` holds the event and its guests, in `Person.guests`. Each guest has a copy in their own `Person.dates`. A conference holds its shared dates in `Conference.dates`. See the [register](../../workers/bbs/stores.txt#L58-L61).

## Routes

All of them require `member`. `PUT /api/dates/:id` saves an event, `GET /api/dates` reads a period, and `POST /api/dates/:id/answer` records a guest’s answer. See the [list](../../workers/bbs/doors.txt#L91-L95).

## What happens when somebody is invited

1. The organizer saves an event with a guest. Their object saves the event and the guest, and prepares the invitation. The guest’s object then saves the date and puts a message in the MailBox.
2. The guest chooses **Accept**, which sends `yes`. The guest’s object updates the date, prepares the answer for the organizer and tells the open windows that the calendar changed.
3. The Calendar reads the period again, and shows accepted events beside the shared dates that the member can see. When the answer reaches the organizer, their list of guests is updated.

## Access and errors

A guest can change their answer. An answer from a person who’s no longer invited is ignored. Conference dates don’t have guests. To add one, a member needs the right to approve messages. To change somebody else’s date, they need the right to remove messages.

## Tests

[dates/dates.test.ts](../../test/dates/dates.test.ts) covers answers, time zones and repeated invitations. [dates/shared.test.ts](../../test/dates/shared.test.ts) covers a member who loses their rights before saving.

## Where to start a change

- For the buttons of an invitation, start in `dates/invitation.ts`.
- If an event is missing, first find out whether it belongs to a person or to a conference. Then look at how the period is read.

[All the area guides](README.md)
