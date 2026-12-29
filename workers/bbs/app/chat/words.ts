// follows: simple
// The words of the rooms.
import { speak } from '../tongues/speak';

export const CHAT = {
  main: 'Public Chat', room: 'Chat Room', here: 'Participants', andMore: (n: number): string => `and ${n} more`,
  invite: 'Invite…', newRoom: 'New Room…', leave: 'Leave…', send: 'Send', type: 'Type a comment', field: 'Chat text', talk: 'Conversation', rooms: 'Other rooms',
  columns: { name: 'Room', about: 'About', here: 'People' }, privateRoom: 'Private room', publicRoom: 'Public room',
  waiting: 'waiting to be sent', older: 'Older lines', report: 'Report…', show: 'Show',
  hidden: (n: number): string => (n === 1 ? 'A line from a person you blocked is hidden.' : `${n} lines from people you blocked are hidden.`),
  gone: (n: number): string => (n === 1 ? 'A line was removed.' : `${n} lines were removed.`),
  came: (names: string, many: boolean): string => `${names} ${many ? 'are' : 'is'} here.`, left: (names: string, many: boolean): string => `${names} ${many ? 'have' : 'has'} left.`,
  people: (n: number): string => `${n} people`,
  fresh: (n: number): string => (n === 1 ? '1 new line' : `${n} new lines`),
  empty: 'Nobody has written here yet.',
  offline: 'You are offline. The chat opens again when your connection returns.', over: 'This room is closed to you now. You can still read what is on the screen.',
    none: 'This room does not exist, or it is not open to you.',
  full: 'This room is full right now. Try again in a moment.', remove: 'Remove…', and: 'and',
    waits: (n: number): string => (n === 1 ? 'An invitation waits for you' : `${n} invitations wait for you`),
  returned: (why: string): string => `Your text was not sent and is back in the field. ${why}`, retry: 'Try Again',
  leaveTitle: 'Leave the Room', leaveText: (name: string): string => `Do you want to leave “${name}”? You need a new invitation to come back.`, leaveYes: 'Leave', stay: 'Stay',
  removeTitle: 'Remove the Room', removeText: (name: string): string => `Do you want to remove “${name}” and all its lines, for everybody? This cannot be undone.`,
    removeYes: 'Remove', keep: 'Keep',
  unsent: { title: 'Leave without sending?', text: 'What you typed in this window is not sent.', leave: 'Do Not Send' },
} as const;
export const PEOPLE = {
  title: 'Who’s Online', to: 'Invite to', fresh: 'A new private chat', list: 'People online', columns: { name: 'Name', state: 'Chat' },
  inRoom: 'In room', available: 'Available', invited: 'Invited', refused: 'Not available', empty: 'Nobody else is online and available for chat right now.',
  again: 'Look Again', invite: 'Invite', close: 'Close', choose: 'Choose at least one person in the list.', already: 'The people you chose are already in the room.',
  sent: (n: number): string => (n === 1 ? 'The invitation is sent.' : `${n} invitations are sent.`), some: 'One or more people do not take invitations now. The list shows who.',
  refusedNew: 'Nothing was sent: one of the people you chose does not take invitations now.',
} as const;
export const INVITED = {
  title: 'Invitation to Chat', text: ' invites you to this room.', says: (who: string, room: string): string => `${who} invites you to chat in ${room}.`, accept: 'Accept',
    decline: 'Decline', later: 'Later',
  quiet: 'If you decline, the room is told nothing.', more: (n: number): string => (n === 1 ? '1 more invitation waits.' : `${n} more invitations wait.`),
    ended: 'This invitation has ended.', none: 'No invitation waits for you.',
} as const;
export const NEW = {
  title: 'New Room', name: 'Name', about: 'About', aboutHint: 'One sentence that says what people talk about.', hidden: 'Private: only the people you invite can enter.',
    create: 'Create', cancel: 'Cancel',
  empty: 'Give the room a name.', slow: 'You opened many rooms today. Try again tomorrow.',
} as const;
speak('chat', { CHAT, PEOPLE, INVITED, NEW });
