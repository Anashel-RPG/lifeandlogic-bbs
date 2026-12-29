// follows: simple, quiet
// The words of the kit, which every window shares: the refusals, the lists, the questions, the network, and the few phrases that the board itself sends in English.
import { speak } from '../tongues/speak';

/** By reason (« why »). An area that knows more gives its own sentence to `wordsFor`. */
export const REASONS: Readonly<Record<string, string>> = {
  taken: 'Somebody already has this name. Choose another one.',
  letters: 'Use letters of one alphabet, figures, spaces, dots, hyphens and apostrophes.',
  short: 'This is too short. Write a little more.',
  kept: 'This name is kept for the board. Choose another one.',
  full: 'There is no room left here. Try again later.',
  slow: 'That was a lot in a short time. Wait a minute, then try again.',
  old: 'This was changed since you opened it. Open it again to see the new version.',
  closed: 'This is closed for now.',
  reader: 'You can read here. You cannot post.',
  suspended: 'Your account is suspended. The window that opened says why.',
  type: 'This type of file cannot be kept here. Use PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV or MP4.',
  size: 'This file is too large. A file can be up to 25 MB.',
  room: 'Your storage is full. Delete some files, then try again.',
  who: 'Nobody has this name. Check the names in To, Cc and Bcc.',
  choose: 'Several people have a name like this one. Choose the right one.',
  empty: 'Something is missing. Fill in the empty field.',
  sure: 'Please confirm first.',
  changed: 'This was changed on another screen. Open it again to see the new version.',
  byChoice: 'You chose to work offline. Connect again in the Offline window, then try again.',
};
/** By word: ours, those of the request itself, and those that say the answer was not ours. */
export const WORDS: Readonly<Record<string, string>> = {
  BAD_REQUEST: 'The board could not read this. Check what you wrote and try again.',
  SIGN_IN: 'You are signed out. Sign in to continue.',
  CLOSED: 'You do not have the right to do this.',
  NOT_FOUND: 'This does not exist, or it is not open to you.',
  CHANGED: 'This was changed on another screen. Open it again to see the new version.',
  TOO_LARGE: 'This is too long. Make it shorter and try again.',
  WAIT: 'That was a lot in a short time. Wait a minute, then try again.',
  TRY_AGAIN: 'The board could not do this. Try again in a moment.',
  OFFLINE: 'You are offline. Check your connection and try again.',
  TIMEOUT: 'The board did not answer in time. Try again.',
  NOT_SENT: 'This was not sent. Your text is still here. Change it a little or try again later.',
};
export const LISTS = { unread: (n: number): string => `${n} unread`, isUnread: 'Unread', none: 'Nothing here yet.', state: 'State', commands: 'Commands' } as const;
export const ASK = {
  away: 'Open Another Website?', awayText: (name: string, host: string): string => `${name} is on ${host}. It opens in a new page, and the board stays here.`, no: 'No', yes: 'Yes',
  unsaved: { title: 'Leave without saving?', text: 'What you typed in this window is not saved.', leave: 'Do Not Save', stay: 'Go Back' },
} as const;
export const NET = { chosen: 'You are working offline.', joined: 'You are connected.', back: 'You are online again.', cut: 'You are offline. What you write waits here.' } as const;
/** Where a member finds the icon of a BBS, as the end of a sentence. */
export const PLACE = { phone: 'in Bulletin Boards', desk: 'on your Desktop' } as const;
/** What the board sends in English to everybody. A phrase that is not here is shown as it came. */
export const SENT: Readonly<Record<string, string>> = {
  'Former member': 'Former member',
  'Message removed by its author': 'Message removed by its author', 'Message removed by a moderator': 'Message removed by a moderator', 'Message removed by the operator': 'Message removed by the operator',
  'Message closed after a report': 'Message closed after a report',
  'A computer': 'A computer', 'A phone': 'A phone', 'A tablet': 'A tablet',
  // The acts of the operator's log
  'closed with no action': 'closed with no action', removed: 'removed', 'opened again': 'opened again', folded: 'folded', suspended: 'suspended', barred: 'barred', sealed: 'sealed',
  'gave the item back after a mistaken report': 'gave the item back after a mistaken report', 'read a reported letter': 'read a reported letter', 'read a reported post': 'read a reported post',
  'read a reported line': 'read a reported line', 'opened a file of a reported letter': 'opened a file of a reported letter', 'opened a file of a reported post': 'opened a file of a reported post',
  'sealed with another case': 'sealed with another case', 'folded after reports': 'folded after reports', 'police notified': 'police notified', 'gave the sealed copy': 'gave the sealed copy',
  'destroyed the sealed item': 'destroyed the sealed item', restored: 'restored', 'erased the account': 'erased the account', 'gave the receipt of the deletion': 'gave the receipt of the deletion',
  'sent a notice': 'sent a notice', 'changed the settings': 'changed the settings', 'No reason was asked for.': 'No reason was asked for.',
  'To decide on the report.': 'To decide on the report.', 'The legal time is over.': 'The legal time is over.',
};
export const sent = (phrase: string): string => (Object.hasOwn(SENT, phrase) ? SENT[phrase]! : phrase);
/** The title of a post. Of one that is away, the board sends a phrase in the place of the title. */
export const titleOf = ({ state, subject }: { readonly state: string; readonly subject: string }): string => (state === 'removed' || state === 'folded' ? sent(subject) : subject);
speak('kit', { REASONS, WORDS, LISTS, ASK, NET, PLACE, SENT });
