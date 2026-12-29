// follows: simple, quiet
// Every word that the shell shows or says.
import type { Owed } from '../kit/turns';
import { speak } from '../tongues/speak';

/** The name of each command, in the menus, on the tools and for a screen reader. */
export const WORDS: Readonly<Record<string, string>> = {
  desktop: 'Home Screen', mail: 'MailBox', files: 'File Library', search: 'Find…', close: 'Close Window', open: 'Open',
  'new-folder': 'New Folder…', 'new-conference': 'New Board…', announce: 'New Announcement…',
  attach: 'Attach a File…', download: 'Download', export: 'Copy of My Account…', leave: 'Delete My Account…', 'sign-out': 'Sign Out', login: 'Sign In…',
  undo: 'Undo', redo: 'Redo', select: 'Select All', copy: 'Copy', delete: 'Delete', restore: 'Put Back', move: 'Move to Folder…',
  compose: 'New Message', reply: 'Reply', 'reply-sender': 'Reply to Sender', 'reply-conference': 'Reply to Board', 'reply-all': 'Reply to All', quote: 'Reply with Quote', forward: 'Forward',
  send: 'Send', unsend: 'Unsend', 'save-draft': 'Save Draft', keep: 'Keep Draft and Close', discard: 'Discard Draft', flag: 'Mark Unread', 'read-all': 'Mark All Read',
  next: 'Next Unread', 'next-thread': 'Next in Thread', 'prev-thread': 'Previous in Thread', history: 'History', report: 'Report…',
  board: 'Bulletin Boards', community: 'Community', post: 'New Post', about: 'About This Board', access: 'Permissions', shortcut: 'Add to Desktop', 'leave-conference': 'Leave This Board…',
    approve: 'Approve', refuse: 'Refuse…', remove: 'Remove…',
  'make-home': 'Create My BBS…', 'open-home': 'Open My BBS', 'edit-home': 'Customize My BBS…', 'edit-this-home': 'Customize This BBS…', 'join-home': 'Join This BBS', 'edit-board': 'Customize This Board…',
  directory: 'Directory', chat: 'Public Chat', 'new-room': 'New Room…', invite: 'Invite to Chat…', accept: 'Accept', maybe: 'Maybe', decline: 'Decline', 'leave-room': 'Leave the Room',
  profile: 'My Profile', settings: 'Settings', block: 'Block', unblock: 'Unblock', blocked: 'Blocked People', listed: 'List Me in the Directory', reports: 'My Reports',
    session: 'Session Status', 'end-session': 'Sign Out This Device',
    offline: 'Offline',
  console: 'Operator’s Console', members: 'Members', log: 'Log', telemetry: 'Telemetry', notice: 'Notice to Everyone…', suspend: 'Suspend…', unsuspend: 'End the Suspension or the Bar…',
  calendar: 'Calendar', 'new-date': 'New Event…', today: 'Go to Today', day: 'Day View', week: 'Week View', month: 'Month View', icons: 'Customize This Icon…', 'move-icon': 'Move Icon', 'icons-back': 'Put Icons Back', sort: 'Sort', tile: 'Tile Windows',
    stack: 'Stack Windows', arrange: 'Arrange Windows', cycle: 'Next Window',
  'move-window': 'Move Window', 'size-window': 'Resize Window', zoom: 'Zoom Window', min: 'Minimize Window', shade: 'Roll Up Window', 'restore-positions': 'Restore Window Positions',
  'letter-keys': 'Letter Shortcuts', menus: 'Go to the Menus', help: 'Help', guide: 'User Guide', sysop: 'Support',
};
/** The names of the menus, by the word that `menusOf` uses. */
export const MENUS = { file: 'File', edit: 'Edit', message: 'Message', board: 'Bulletin Boards', service: 'Service', view: 'View', window: 'Window', help: 'Help' } as const;
export const wordOf = (name: string): string => WORDS[name] ?? name;
/** « 3 messages and 1 draft have not left this device. If you sign out now, they are deleted. » */
function owedWords({ messages, drafts }: Owed): string {
  const all = ([[messages, 'message'], [drafts, 'draft']] as const).filter(([n]) => n > 0).map(([n, word]) => `${n} ${word}${n === 1 ? '' : 's'}`), one = messages + drafts === 1;
  return `${all.join(' and ')} ${one ? 'has' : 'have'} not left this device. If you sign out now, ${one ? 'it is' : 'they are'} deleted.`;
}

export const SAY = {
  menus: 'Menus', back: 'Back', menu: 'Menu', palette: 'Floating commands', movePalette: 'Move the palette with the arrow keys', windowMenu: 'Window menu',
  close: 'Close', minimize: 'Minimize', maximize: 'Maximize', zoom: 'Zoom', back1: 'Restore size', collapse: 'Collapse', expand: 'Expand',
  divider: 'Height of the icons',
  opened: (title: string): string => `${title} is open.`,
  waiting: 'Opening…',
  failed: 'This window could not open. Close it and try again.',
  noScreen: 'This window is not available.',
  unavailable: (name: string): string => `${name} is not available here.`,
  moving: 'Move the window with the arrow keys. Press Enter to keep the place, or Escape to go back.',
  sizing: 'Resize the window with the arrow keys. Press Enter to keep the size, or Escape to go back.',
  kept: 'Kept.', given: 'The window is back where it was.',
  tiled: 'The windows are side by side.', stacked: 'The windows are stacked.', arranged: 'The windows are arranged.', restored: 'The windows are back at their first size and place.',
  copied: 'Copied to the clipboard.', copyRefused: 'Your browser did not allow the copy. Use the copy keys of your browser.', selected: 'The whole text is selected.',
  keysOn: 'Letter shortcuts are on.', keysOff: 'Letter shortcuts are off.',
  release: 'A new version of the board is ready. Your windows and your text will come back.', load: 'Load it now', later: 'Later',
  leave: { title: 'Sign out now?', stay: 'Stay', go: 'Sign Out and Delete', owed: owedWords, failed: (why: string): string => `You are still signed in. ${why}` },
  onlyHere: (n: number): string => (n === 1 ? 'This browser keeps nothing, so your message waits in this page. Keep the page open until it has left.'
    : `This browser keeps nothing, so ${n} messages wait in this page. Keep the page open until they have left.`),
  signedOut: 'You are signed out on this device.', signIn: 'Sign In',
  lostMessages: (n: number): string => (n === 1 ? 'One message had not left this device, and it was removed.' : `${n} messages had not left this device, and they were removed.`),
  lastWords: { saved: 'What you had typed is in your drafts.', lost: 'The last words you typed were not saved.' },
  outSilent: 'You are signed out on this device. The board does not answer. Check your connection, then try again.',
  skip: 'Skip to the open window', mail: (n: number): string => (n === 1 ? 'New mail. 1 message is unread.' : `New mail. ${n} messages are unread.`),
  mailFrom: (who: string, subject: string): string => `New mail from ${who}: ${subject}`, offline: 'Offline', offlineLong: 'You are offline. You can read what was open. What you write waits here.',
  cannot: 'The board does not answer',
  notice: 'Notice from the operator', gotIt: 'Close the notice', silent: 'The board does not answer. Check your connection, then try again.', again: 'Try again',
} as const;
speak('shell', { WORDS, MENUS, SAY });
