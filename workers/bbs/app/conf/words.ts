// follows: simple, quiet
// Every word that a board, a post, About, New Board and Permissions show or say.
import type { Can, Role } from '../../src/shapes/base';
import { speak } from '../tongues/speak';

export const ROLE: Readonly<Record<Role, readonly [name: string, does: string]>> = {
  none: ['No access', 'does not find this board'],
  browser: ['Browser', 'sees the titles'],
  reader: ['Reader', 'reads and downloads'],
  contributor: ['Contributor', 'reads and posts'],
  approver: ['Approver', 'posts and approves'],
  moderator: ['Moderator', 'also removes messages'],
  controller: ['Controller', 'also changes this window'],
};
export const roleName = (role: Role): string => ROLE[role][0];

export const LIST = {
  visitor: 'Visitor', message: 'Message',
  board: 'Board', who: 'Name', size: 'Size', subject: 'Subject', at: 'Date',
  label: (name: string): string => `Messages of ${name}`, inside: (name: string): string => `Boards inside ${name}`,
  unread: (n: string): string => `${n} unread`, untitled: '(no subject)',
  waiting: 'waiting for approval', refused: 'refused', removed: 'removed', folded: 'From a person you blocked',
  toApprove: (n: string): string => `${n} waiting for approval`,
  waits: 'This message is waiting for approval. You can read it once it is approved.',
  gone: 'This message was removed.', closed: 'You can see the titles here. To read the messages, ask a controller of this board for the right.',
  sort: 'Sort', sortText: 'Choose the order of the list.', byThread: 'By thread', byWho: 'By name', bySize: 'By size', bySubject: 'By subject', byAt: 'By date',
  allRead: 'Every message here is marked read.', markedRead: 'Marked read.', markedUnread: 'Marked unread.',
  noneLeft: 'You have read everything here.', again: 'Try Again', loading: 'Opening the messages…',
  noTitles: 'There are no messages here yet. You will see their titles. To read them, ask a controller of this board for the right.',
} as const;

export const TALK = {
  byThread: 'By Thread', newest: 'Newest First', oldest: 'Oldest First', order: 'Order of the discussions', refresh: 'Refresh', preview: 'Preview', fresh: 'Up to date.', width: 'Preview width',
  answers: (n: string, count: number): string => `(${n} ${count === 1 ? 'answer' : 'answers'})`, answer: 'answer',
  history: (n: string): string => `View entire history (${n})`, older: (n: number): string => `Show ${n} older`, more: (n: number): string => `Show ${n} more`,
  choose: 'Choose a message to read it here.', reading: 'Opening the message…', before: 'The conversation before this message', goTo: (when: string): string => `Show this message in the list, ${when}`,
  reply: 'Reply', replyTo: (name: string): string => `Reply to ${name}`, yours: (name: string): string => `Your reply to ${name}`, send: 'Send', cancel: 'Cancel',
  files: (n: number): string => (n === 1 ? '1 file' : `${n} files`),
  /** One button of a phone holds every order. */
  ordered: 'Order of the list', orders: [['thread', 'Newest Threads', 'Oldest Threads'], ['at', 'Newest Messages', 'Oldest Messages'], ['who', 'Name, Z to A', 'Name, A to Z'], ['subject', 'Subject, Z to A', 'Subject, A to Z'],
    ['size', 'Largest Messages', 'Smallest Messages']],
  unsent: 'Your reply is not sent.', unsentText: 'You wrote a reply in this window, and it is not sent.', leave: 'Do Not Send', stay: 'Go Back',
} as const;

export const FILTER = {
  name: 'Filter', hint: 'Name or subject', clear: 'Clear Filter', found: 'People and subjects', people: 'People', subjects: 'Subjects', untitled: '(no subject)',
  offers: (n: number): string => (n === 1 ? '1 proposal. Use the arrow keys.' : `${n} proposals. Use the arrow keys.`),
  choose: 'Choose a person or a subject.', none: 'No messages match this filter.', looks: 'Looking for messages…', alone: 'The board did not answer. Only the messages in this window are filtered.',
  matches: (n: number, all: string): string => `${all} ${n === 1 ? 'match' : 'matches'}`, messages: (n: number, all: string): string => `${all} ${n === 1 ? 'message' : 'messages'}`,
  of: (n: string, all: string): string => `${n} of ${all} messages`, inThread: 'Show in Thread', results: 'Back to Results',
} as const;

export const POST = {
  pending: 'This message is waiting for approval. Only its author and the people who approve can read it.',
  approve: 'Approve', refuse: 'Refuse…', restore: 'Put Back',
  refused: (why: string): string => (why ? `This message was refused. Reason: ${why}` : 'This message was refused.'),
  removed: 'Message removed', removedWhy: (why: string): string => `This message was removed. Reason: ${why}`, removedPlain: 'This message was removed.',
  canRestore: 'You can put it back for 30 days.',
  reported: 'This message is closed after a report. Only its author and the moderators can read it here.',
  folded: (name: string): string => `You blocked ${name}, so this message is folded.`, show: 'Show the Message',
  last: 'This is the last message of the thread.', first: 'This is the first message of the thread.',
  signIn: 'Sign In to Download', noFiles: 'Files are for members. They stay closed while your account is suspended.',
  approved: 'The message is approved. Everybody who reads here can open it.', restored: 'The message is back in its place.', backWaiting: 'The message is back. It is waiting for approval.',
    backFolded: 'The message is back. It is still closed after a report.', onlyReads: 'You can only read here now, so this message stays removed.', gone: 'The message is removed.',
    sentBack: 'The message is refused, and its author has your reason.',
  missing: 'This message does not exist, or it is not open to you.', openConference: 'Open the Board',
} as const;

export const REASON = {
  several: (n: number): string => `${n} messages`, refuse: 'Refuse a message', remove: 'Remove a message', label: 'Reason', title: 'Message',
  refuseHint: 'The author receives this reason with the text.', removeHint: 'The author receives this reason, and the log of the board keeps it.',
  refuseIt: 'Refuse', removeIt: 'Remove', cancel: 'Cancel', needed: 'Write the reason. The author will read it.',
  own: 'Remove your message?', ownText: 'Its text leaves the board. If it has answers, its place stays with the words “Message removed by its author”.', keep: 'Go Back',
} as const;

const within = (n: number, hidden: boolean): string => (n === 1
  ? `The board inside it goes up one level.${hidden ? ' It stays private, and the people in it keep their places.' : ''}`
  : `The ${n} boards inside it go up one level.${hidden ? ' They stay private, and the people in them keep their places.' : ''}`);
export const ABOUT = {
  title: (name: string): string => `About • ${name}`, none: 'This board has no description yet.',
  inside: 'Inside', messages: 'Messages', made: 'Created', by: 'by', you: 'Your role', everyone: 'Members', visitors: 'Visitors',
  hidden: 'Private: only the people who have a place in it can find it.', supervised: 'Each new message waits for approval.',
  closing: 'When a board becomes private, visitors lose their access. An operator can give it back once the board is open again.',
  change: 'Change…', access: 'Permissions', close: 'Close', save: 'Save', cancel: 'Cancel', saved: 'The changes are saved.', top: 'Bulletin Boards',
  around: 'The changes are saved. This board stays private as long as the board around it is private.',
  drop: 'Delete This Board…', dropTitle: 'Delete this board?',
  dropText: (name: string, inside: number, hidden: boolean): string =>
    `“${name}”, its messages, its files and its dates will be deleted.${inside ? ` ${within(inside, hidden)}` : ''} You cannot undo this.`,
  dropIt: 'Delete', keep: 'Go Back', dropped: (name: string): string => `${name} is deleted.`,
} as const;

export const LEAVE = {
  button: 'Leave This Board…', title: 'Leave this board?', leave: 'Leave', keep: 'Cancel',
  text: (name: string): string => `You will no longer find “${name}”. Its controllers will see that you left.`, left: (name: string): string => `You left ${name}.`,
} as const;

export const NOTICE = {
  title: 'Announcements', unread: (n: number): string => `${n} unread`, new: 'Unread', all: (n: number): string => `Show All ${n}`,
  head: 'New Announcement', under: (name: string): string => `It stands at the bottom of ${name}, for everybody who reads this board.`,
  home: (name: string): string => `The newest one stands in the welcome of ${name}. The others are at the bottom of its first window.`,
  subject: 'Subject', body: 'Text', make: 'Post', keep: 'Cancel', noSubject: 'An announcement needs a subject.', made: 'The announcement is posted.',
  remove: 'Remove', sure: 'Remove this announcement?', removed: 'The announcement is removed.',
};
export const MAKE = {
  title: 'New Board', head: 'New board', under: 'You will be its controller. You decide who can read it and who can post.',
  name: 'Name', about: 'Description', where: 'Inside', top: 'Bulletin Boards, at the first level',
  hidden: 'Private: only the people you choose can find it.', supervised: 'Each new message waits for approval.', library: 'This is a file library.',
  make: 'Create', cancel: 'Cancel', noName: 'Write a name for the board.', taken: 'There is already a board with this name here. Choose another name.',
  made: (name: string): string => `${name} is created.`,
} as const;

export const ACCESS = {
  title: (name: string): string => `Permissions • ${name}`, people: 'People and roles', name: 'Name', access: 'Access',
  everyone: 'All members', visitors: 'Visitors', role: 'Access', add: 'Add People…', who: 'Names', write: 'Write the name of a member first.',
    onlyPeople: 'Only a person can have a role. Remove the boards from the list.',
  save: 'Save', close: 'Close', back: 'Back', saved: (name: string, role: string): string => `${name}: ${role}. Saved.`, readOnly: 'A controller of this board can change these roles.',
  last: 'A board always has a controller. Give this role to somebody else first.', operator: 'Only an operator can open a board to visitors.',
    closed: 'Visitors have no access to a private board.',
  more: 'Show More', shown: (n: string): string => `${n} people are shown.`,
  away: 'Off the list: has what all members have', isAway: (name: string): string => `${name} is off the list. Saved.`,
  self: 'Give up your own role?', selfText: 'You will no longer be able to change this window. Another controller can give the role back to you.', giveUp: 'Give It Up', keep: 'Go Back',
} as const;
/** The five lines of the model, in its order. */
export const RIGHTS: readonly (readonly [label: string, right: keyof Can])[] = [['List items', 'list'], ['Open', 'read'], ['Post', 'post'], ['Approve', 'approve'], ['Edit permissions', 'rights']];
export const HAS = { yes: 'yes', no: 'no' } as const;
speak('conf', { ROLE, LIST, TALK, FILTER, POST, REASON, ABOUT, LEAVE, NOTICE, MAKE, ACCESS, RIGHTS, HAS });
