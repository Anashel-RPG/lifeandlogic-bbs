// follows: simple, quiet
// Every word of the Desktop, the Bulletin Boards window, Settings, Customize This Icon, Offline and Help.
import type { IconSet, Look } from '../../src/shapes/base';
import { speak } from '../tongues/speak';

export const LOOK_NAMES: Readonly<Record<Look, string>> = { stripes: 'Stripes', office: 'Office', early: 'Early' };
export const SET_NAMES: Readonly<Record<IconSet, string>> = { workshop: 'Workshop', enamel: 'Enamel', deepspace: 'Deep space', sodapop: 'Soda pop', commands: 'Commands' };
/** The icons of the home screen, by their key. */
export const THING_NAMES = {
  mail: 'MailBox', board: 'Bulletin Boards', community: 'Community', news: 'News', directory: 'Directory', files: 'File Library', chat: 'Public Chat', calendar: 'Calendar', search: 'Find',
  session: 'Session Status', support: 'Support', help: 'Help', desktop: 'Home Screen', 'make-home': 'Create My BBS',
} as const;

export const SAY = {
  // The home screen, and the Desktop behind the windows
  homeIcons: 'Icons of the home screen', objects: 'Icons of your Desktop', news: 'Announcements', noneHere: 'No announcements here yet.',
  page: (page: number, last: number): string => `Page ${page} of ${last}`, previousIcons: 'Previous icons', nextIcons: 'More icons',
  moving: (name: string): string => `Moving ${name}. Use the arrow keys or press a square, then Enter. Escape puts it back.`,
  square: (col: number, row: number): string => `Column ${col}, line ${row}`,
  placed: (name: string): string => `${name} is in its new place.`, unmoved: (name: string): string => `${name} is back in its place.`,
  first: 'Your icons are back in their first places on this size of screen.',
  who: 'Name', size: 'Size', subject: 'Subject', at: 'Date',
  /** The line under the title: how many files, folders and icons. */
  heldFiles: (n: string, one: boolean, more: boolean): string => (more ? `${n}+ Files` : one ? '1 File' : `${n} Files`), heldFolders: (n: number): string => (n === 1 ? '1 Folder' : `${n} Folders`),
    heldIcons: (n: number): string => (n === 1 ? '1 Icon' : `${n} Icons`),
  loading: 'Reading the list…', again: 'Try again', noNews: 'News is not available yet.', noPosts: 'News did not arrive.',
  visiting: 'You are visiting. The open boards, News, Find, Settings and Help are for everybody. The rest needs an account.', signIn: 'Sign In', needs: 'needs an account', away: 'opens another website',
  files: (n: number): string => (n === 1 ? '1 attachment' : `${n} attachments`),
  added: (name: string): string => `${name} is on your Desktop.`,
  already: (name: string): string => `${name} is already on your Desktop.`,
  removed: (names: string): string => `${names} left your Desktop. The original is where it was.`,
  noShortcut: { NOT_FOUND: 'This does not exist any more, or it is not open to you.', full: 'You have as many shortcuts as the board can keep. Remove one, then try again.' },
  notSaved: { TRY_AGAIN: 'The board could not keep this. Try again in a moment.', OFFLINE: 'You are offline, so this was not kept. Try again when you are connected.' },

  // Bulletin Boards
  board: 'Bulletin Boards', kind: 'Board', top: 'Bulletin Boards and chat rooms', openOne: 'Open a board to read its posts',
  private: 'private', here: (n: number): string => (n === 1 ? '1 person here' : `${n} people here`), noBoard: 'The list of boards did not arrive.',

  iconGone: (name: string): string => `Remove ${name} from your Desktop?`, iconText: 'You stay a member of this BBS and can put its icon back. You can also leave the BBS.',
  iconOnly: 'Remove the Icon', leaveToo: 'Leave This BBS',

  // Settings
  settings: 'Settings', boardSettings: 'Board settings', thisDevice: 'This device',
  icons: 'Icons', look: 'Look', remember: 'Remember window sizes and positions', single: 'Open icons and rows with one click', autoplay: 'Play audio and video when opened', ownLook: 'Keep my own colours in every BBS',
  deskIcons: 'Customize Icons…', restore: 'Restore window positions', more: 'More settings…', back: 'Back', cancel: 'Cancel', save: 'Save', saved: 'Your settings are saved.', saving: 'Saving…',
  unsaved: 'The choices that you changed in this window are not saved.',
  lang: 'Language', langHint: 'For the windows, your letters and the dates. The board opens again in the language you choose.', textSize: 'Text size',
  zone: 'Time zone', ownZone: 'The zone of this device',
  sound: 'Play a sound when a message arrives', listed: 'List me in the Directory',
  online: 'Show when I am online', chat: 'Let members invite me to a private chat (needs “Show when I am online”)',
  copyOf: 'Copy of my account…', leave: 'Delete my account…', visitor: 'The look and the icons stay on this device. With an account, your settings follow you to every computer.',

  // Customize This Icon
  change: 'Customize This Icon', item: 'Icon', find: 'Find', hint: 'Name or category', drawings: 'Drawings', nothing: 'Nothing matches this search.',
  pages: (count: number, page: number, last: number): string => `${count} ${count === 1 ? 'icon' : 'icons'} · Page ${page} of ${last}`,
  previous: 'Previous', next: 'Next', original: 'Original', use: 'Use Icon',
  updated: (name: string, drawing: string): string => `Updated ${name} · ${drawing}`,

  // Offline
  offline: 'Offline', connection: 'Connection', isOnline: 'Online', isOffline: 'Offline', noAnswer: 'Offline. The board does not answer.', byChoice: 'Offline, as you chose',
  waiting: (n: number): string => (n === 1 ? '1 message waiting' : `${n} messages waiting`),
  explain: 'Offline replies wait here until the next connection.',
  work: 'Work Offline', connect: 'Connect and send', check: 'Try the connection',
  queue: 'Messages that wait', to: 'To', state: 'State', noTitle: '(no subject)', openIt: 'Open the message',
  states: { waiting: 'Waiting', leaving: 'Leaving', returned: 'Returned' },
  returned: 'A message that came back opens as a draft, with its whole text. Change it and send it again, or discard it.',
  stillOff: 'The board still does not answer. Your messages wait here.',

  // Help
  help: 'Help', keys: 'Keys', keysText: 'Press one of these letters when you are not typing. A list also finds a row by its first letter, and the row wins.',
  lists: 'In a list, the arrow keys move, the space bar chooses and Enter opens. Tab goes to the next control. Escape closes a menu or a window, and takes you back to where you were.',
  letters: 'Letter shortcuts', key: 'Key', act: 'What it does',
} as const;
speak('desk', { LOOK_NAMES, SET_NAMES, THING_NAMES, SAY });
