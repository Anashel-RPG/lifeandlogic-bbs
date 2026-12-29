// follows: simple, quiet
// Every word that the Calendar and a date show or say.
import type { Answer } from '../../src/shapes/dates';
import { speak } from '../tongues/speak';

export const W = {
  calendar: 'Calendar', titled: (month: string): string => `Calendar • ${month}`, of: (name: string, month: string): string => `${name} • ${month}`, week: 'Week', day: 'Day', month: 'Month', scales: 'Day, week or month', time: 'Time', noon: 'Noon',
    wholeDay: 'All day',
  theirTime: (place: string): string => `${place} time`, foot: 'Select an event to see details', shown: 'Press the event again to close its details',
  today: 'Today', before: { day: 'Previous day', week: 'Previous week', month: 'Previous month' }, after: { day: 'Next day', week: 'Next week', month: 'Next month' }, add: 'New Event', open: 'Open',
  nothing: 'Nothing is planned.', hint: 'Choose an event to see its time, its place, its author and its note.', held: (n: number): string => (n ? `, ${n === 1 ? '1 event' : `${n} events`}` : ''),
    others: (n: number): string => `${n} more`,
    othersOn: (n: number, day: string): string => `${n} more on ${day}. Open the day.`,
  empty: 'Nothing is planned this week.', isToday: ' (today)', goesOn: 'continues', by: (name: string): string => `by ${name}`, to: 'to',
  there: (when: string, name: string, place: string): string => `${when} for ${name} (${place} time)`,
  // One date
  fresh: 'New Event', one: 'Event', title: 'Title', place: 'Place', note: 'Note', on: 'Day', starts: 'Starts', until: 'Last day', ends: 'Ends', whole: 'All day', colour: 'Colour',
    colours: ['Green', 'Pink', 'Yellow', 'Blue', 'Violet'],
  calendarOf: 'Calendar', mine: 'My calendar', sharedHint: 'Everybody who reads this board sees the event.', guests: 'Invite',
    guestsHint: 'Type a whole name and press Enter, or choose a person in the list. Each guest receives a message and answers there.',
  people: 'People with this name', nobody: (name: string): string => `Nobody is listed as “${name}”. Check the name.`,
    several: (name: string): string => `Choose the person for “${name}” in the list.`, yourself: 'You do not need an invitation to your own event. Remove your name.',
    zoneNote: (place: string): string => `The hours are those of ${place}.`,
  save: 'Save', saving: 'Saving…', saved: (title: string): string => `“${title}” is in the calendar.`, close: 'Close', cancel: 'Cancel Event…', author: 'Author', when: 'When',
    theirs: 'Author’s time', answers: 'Guests', answer: 'Your answer', shared: 'Board',
  sure: 'Cancel this event?', sureText: (title: string, guests: number): string =>
    (guests ? `“${title}” leaves your calendar, and each guest is told that it is cancelled.` : `“${title}” leaves the calendar.`), goBack: 'Keep Event', yesCancel: 'Cancel Event',
  cancelled: (title: string): string => `“${title}” is cancelled.`, unsaved: 'Leave without saving?', unsavedText: 'What you changed in this event is not saved.', stay: 'Go Back',
    leave: 'Do Not Save',
  wrongTitle: 'Give the event a title.', wrongDay: 'Choose a day.', wrongStarts: 'Choose the hour when it starts.', wrongLast: 'Choose a last day. It cannot be before the first one.',
    wrongEnds: 'Choose the hour when it ends. It cannot be before the start.',
  // Answers
  accept: 'Accept', maybe: 'Maybe', decline: 'Decline', loading: 'Opening the event…', gone: 'This event was cancelled, or it is not open to you any more.', invitation: 'Invitation',
  answered: { yes: 'You accepted. The event is in your calendar.', maybe: 'You answered maybe. The event is not in your calendar.', no: 'You declined. The event is not in your calendar.' } as const,
} as const;
export const ANSWERED: Readonly<Record<Answer, string>> = { waiting: 'no answer yet', yes: 'accepted', no: 'declined', maybe: 'maybe' };
/** The sentences for the refusals of the calendar, by reason. */
export const REFUSED = {
  title: W.wrongTitle, day: W.wrongDay, starts: W.wrongStarts, ends: 'An event ends after it starts, and lasts 100 days at most. Choose another end.',
    invite: 'An event can have 50 guests at most. Remove some names.',
  who: 'One of these people cannot be invited. Check the names.', conference: 'You cannot write in the calendar of this board. Choose another calendar.',
    full: 'This calendar is full. Cancel some old events first.', NOT_FOUND: W.gone,
} as const;
speak('dates', { W, ANSWERED, REFUSED });
