// follows: simple
// Every sentence of the copy of the account, of its end and of the receipt. The privacy page says the same facts in French and in English.
import { count, number } from '../kit/words';
import { speak } from '../tongues/speak';

/** The board asks for a sign-in of less than this many hours. */
export const HOURS = 12;

export const COPY = {
  title: 'Copy of My Account', head: 'A copy of your account',
  what: 'One ZIP file with your profile, your messages, your posts, your chat lines, your dates and your files. A person reads index.html and a program reads data.json.',
  make: 'Make a Copy', again: 'Make a New Copy', download: 'Download the Copy', close: 'Close',
  making: 'The board is making your copy.', wait: 'You can close this window. A letter tells you when the copy is ready.',
  ready: 'Your copy is ready.', made: 'Made', size: 'Size', until: 'Kept until',
  failed: 'The board could not finish your copy. Make a new one.',
} as const;

/** For both acts, once the sign-in is older than 12 hours. */
export const RECENT = { text: `You signed in more than ${HOURS} hours ago. Get a new link by email, then come back here.`, act: 'Get a New Link' } as const;

export const LEAVE = {
  title: 'Delete My Account', head: 'Delete your account',
  goes: 'This is erased at once', stays: 'This stays',
  gone: ['Your address, your profile and your settings', 'Your mailbox, your drafts, your folders and your files', 'The text of your posts, your chat lines and your dates'],
  kept: ['The private messages that others received, signed “Former member”', 'A board or a chat room that you opened, with the name that you gave it',
    'The place of a post that has answers, marked “Message removed by its author”',
    'A receipt with a number and dates', 'The operator’s log and the counts against abuse, with a number or a print and no name',
    'The number of your account, with no name, in the places where you were', 'The number of a report, with its decision and its reason and no name',
    'An item that is sealed for the law, until its legal end', 'The safety copies of the nights before, for 30 days at most'],
  copy: 'Copy of My Account…', offer: 'Take a copy of your account first if you want to keep anything.', cancel: 'Cancel', next: 'Continue',
  last: 'This cannot be undone', ask: (name: string): string => `Type ${name} to delete this account and close all your sessions.`, sure: 'Name of the account', act: 'Delete My Account',
  wrong: (name: string): string => `This is not the name of the account. Type ${name}.`, working: 'Deleting your account…', back: 'Go Back',
} as const;

export const RECEIPT = {
  title: 'Receipt', head: (n: string): string => `Receipt ${n}`, keep: 'Keep this number. It opens this page again without an account.',
  asked: 'Asked', ended: 'First visit finished', still: 'The board is visiting each store.', again: 'Second visit', done: 'finished',
  store: 'Store', removed: 'Erased', left: 'Still there', visited: 'Visited', notYet: 'not yet',
    waiting: (places: number): string => `waiting for ${number(places)} ${places === 1 ? 'place' : 'places'}`,
  some: (removed: number, left: number): string => `${number(removed)}, ${number(left)} still there`,
  stays: 'What stays', until: 'Until',
  none: 'No receipt has this number. Check the number and try again.', field: 'Number of the receipt', open: 'Open', close: 'Close',
  order: (n: number): string => `${count(n, 'store')}, in the order of the visits`, total: (n: number): string => `${number(n)} erased`,
} as const;
/** The stores, by the name that the receipt gives. */
export const STORES: Readonly<Record<string, string>> = {
  account: 'Your account', prints: 'Prints of your address', files: 'Your files', 'letters-files': 'Files of your messages', conferences: 'Bulletin Boards', rooms: 'Chat rooms',
  agent: 'Your connected agent', people: 'Mailboxes of others', directory: 'Directory', words: 'Search', desk: 'Reports', exports: 'Copies of your account',
};
export const STAYS: Readonly<Record<string, string>> = {
  letters: 'Private messages that others received, signed “Former member”', opened: 'The boards and chat rooms that you opened, with the name that you gave them',
  'answered-posts': 'The places of your posts that have answers, with no text and no name',
    receipt: 'This receipt: a number, dates and counts',
  log: 'The operator’s log, with a number and no name', counts: 'The counts against abuse, with a print and no name', barred: 'The print of an address that the operator barred',
  'account-number': 'The number of your account, with no name, in the places that were visited', reports: 'The number of a report, with its decision and its reason and no name',
  'sealed-for-the-law': 'An item sealed for the law', copies: 'The safety copies of the nights before', 'visit-list': 'The list of places for the second visit',
};
export const UNTIL: Readonly<Record<string, string>> = {
  reader: 'their reader deletes them', 'its-end': 'each one ends', conference: 'the board ends', 'no-end': 'no end date', 'days-31': '31 days at most', operator: 'the operator lifts the bar',
    'legal-end': 'its legal end', 'days-30': '30 days at most',
  'second-visit': 'the second visit is finished',
};
speak('leave', { COPY, RECENT, LEAVE, RECEIPT, STORES, STAYS, UNTIL });
