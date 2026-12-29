// follows: simple, quiet
// Every word that MailBox, a message, a draft and a history show or say.
import type { Act } from '../../src/shapes/mail';
import { speak } from '../tongues/speak';

export const ENVELOPE = {
  from: 'From', subject: 'Subject', to: 'To', cc: 'Cc', bcc: 'Bcc', untitled: '(no subject)',
  viewIt: 'View', view: (name: string): string => `View ${name}`, downloadIt: 'Download', download: (name: string): string => `Download ${name}`,
  noWindow: 'This type does not open in a window. You can download it.',
} as const;

export const NAMES = {
  found: (field: string): string => `Names for ${field}`, conference: 'Board', remove: (name: string): string => `Remove ${name}`,
  added: (name: string): string => `${name} is added.`, removed: (name: string): string => `${name} is removed.`,
  count: (n: number): string => (n === 1 ? '1 name. Press the down arrow to choose it.' : `${n} names. Press the down arrow to choose one.`),
  nobody: (typed: string): string => `Nobody is called “${typed}”. Correct the name, or open the Directory.`,
  several: (typed: string): string => `“${typed}” can be several names. Choose one in the list.`,
  part: (typed: string, name: string): string => `“${typed}” is a part of a name. Write ${name} in full, or choose it in the list.`,
  offline: (typed: string): string => `“${typed}” can be checked when you are online. Your text stays here.`,
  correct: (name: string): string => `Correct ${name}`,
} as const;

export const COMPOSE = {
  title: 'New Message', titled: (subject: string): string => `New Message • ${subject}`, from: 'From', subject: 'Subject', to: 'To', cc: 'Cc', bcc: 'Bcc', file: 'File',
    message: 'Message', more: 'Cc, Bcc, Priority', attach: 'Attach a File…', directory: 'Directory…', send: 'Send', writeOn: 'Keep Writing',
  priority: 'Priority', priorities: [['normal', 'Normal'], ['urgent', 'Urgent'], ['bulk', 'Bulk']],
  unsent: 'Unsent Message', waiting: 'Waiting for the files', wrote: (name: string, when: string): string => `${name} wrote, ${when}:`,
    goneTo: 'Somebody or something in To, Cc or Bcc does not exist any more. Change the names, then send again.',
    changed: 'This draft was changed on another device a moment ago. Read it, then send again.', saved: 'Saved', device: 'Kept on this device', unkept: 'Not saved yet. Keep this window open.',
  noOne: 'Write a name in To, then send.', noText: 'Write a message or attach a file, then send.', sending: 'Sending…', sent: 'Your message is sent.',
  leaves: (when: string): string => `Your message waits its turn. It leaves by itself ${when}.`, waitsFiles: 'The message leaves by itself when its files are here.',
  fileOut: (name: string): string => `${name} could not be attached. The message was not sent. Attach the file again, or press Send.`,
  /** `there`: the board is reached, and it could not take the message now. */
  waits: (there: boolean): string => (there ? 'The board cannot take your message now. It waits, and it leaves by itself as soon as it can.' :
    'You are offline. Your message waits, and it leaves by itself when you are online.'),
  returned: (why: string): string => `This message was not sent. ${why}`,
  thisOne: 'this conference', reader: (name: string): string => `You can read ${name} now, and you cannot post there. Your text stays here.`,
  twice: 'This draft was also changed on another device. That text is in MailBox, in a draft of its own.',
  other: 'This draft was changed on another device. You see the last text.',
  gone: 'This message was sent or discarded on another device.',
    again: 'This message was sent or discarded on another device. Your last words go on here, in a new draft.', leaving: 'This message is leaving now.',
  ask: { title: 'Close this message?', text: 'It is not sent. You can send it, keep it in MailBox as a draft, or discard it.', send: 'Send', keep: 'Keep', discard: 'Discard' },
  drop: { title: 'Discard this draft?', text: 'Its text and its files are deleted for good.', yes: 'Discard', no: 'Go Back' },
  kept: 'The draft is in MailBox.', keptHere: 'The draft is kept on this device. It goes to the board when it can.', discarded: 'The draft is discarded.',
    notKept: 'The board does not answer and this browser keeps nothing. Copy your text before you close.',
  undone: 'Undone.', redone: 'Redone.', quoted: 'The message is quoted.',
} as const;

export const MAIL = {
  title: 'MailBox', trash: 'Trash', list: 'Messages', folders: 'Folders', columns: { who: 'Name', size: 'Size', subject: 'Subject', at: 'Date' }, empty: 'No messages found.',
    folder: 'Folder', files: (n: number): string => (n === 1 ? '1 file' : `${n} files`), goneFolder: 'This folder does not exist any more.', trashNote: 'What is here can be put back for 30 days.',
  to: (names: string): string => (names ? `To: ${names}` : 'To: nobody yet'),
  unread: (n: number): string => `${n} unread`, inside: (n: number): string => (n === 1 ? '1 message' : `${n} messages`), rename: 'Rename…',
  unsent: 'unsent', waiting: 'waiting', returned: 'not sent', urgent: 'urgent', bulk: 'bulk', here: 'unsent, on this device', leaves: (when: string): string => `leaves ${when}`,
  message: 'Message', leavesAt: (when: string): string => `This message waits its turn. It leaves by itself ${when}.`,
    made: (name: string): string => `The folder “${name}” is made.`, renamed: (name: string): string => `The folder is now called “${name}”.`,
    noFolder: 'You have no folder yet. Make one first.', openDraft: 'This draft is open in its window. Close it first.', again: 'Try Again',
    gone: 'This message does not exist any more, or it is not yours.', inTrash: 'This message is in the Trash.', putBack: 'Put Back', write: 'New Message',
  deleted: (n: number): string => (n === 1 ? 'Moved to the Trash. You can put it back for 30 days.' : `${n} items moved to the Trash. You can put them back for 30 days.`),
    restored: 'Put back.', moved: (to: string): string => `Moved to ${to}.`,
  noUnread: 'No unread message.', markedUnread: 'Marked unread.', markedRead: 'Marked read.', later: 'You are offline. Try again when you are online.',
  dropFull: (name: string, n: number) => ({ title: `Delete “${name}” and what is inside?`,
    text: `It holds ${n === 1 ? '1 item' : `${n} items`}. Everything goes to the Trash, and you can put it back for 30 days.`, yes: 'Delete All', no: 'Go Back' }),
  dropSure: (name: string, n: number) => ({ title: 'Are you sure?', text: `“${name}” and ${n === 1 ? 'the item' : `the ${n} items`} inside leave your MailBox now.`, yes: 'Yes, Delete All', no: 'Go Back' }),
  moveTitle: 'Move to Folder', move: 'Move', cancel: 'Cancel', newFolder: 'New Folder…', folderTitle: 'New Folder', folderName: 'Name', folderIn: 'Inside', create: 'Create',
    renameTitle: 'Rename Folder', renameIt: 'Rename', noName: 'Write a name for the folder.', taken: 'You already have a folder with this name here. Choose another name.',
  room: 'Somebody invites you to a private chat.', roomOpen: 'See the Invitation', answered: { yes: 'You accepted.', no: 'You declined.', maybe: 'You said maybe.' },
} as const;

export const UNSEND = {
  result: 'Unsent: what became of each copy', gone: 'Taken back', kept: 'Kept, because it is in a folder', waiting: 'On its way back', person: 'Person', what: 'Copy',
} as const;

export const HISTORY = {
  title: 'History', event: 'Event', user: 'User', date: 'Date', none: 'Nothing happened yet.',
  acts: { created: 'Created', sent: 'Sent', delivered: 'Delivered', read: 'Read', downloaded: 'Downloaded', replied: 'Answered', forwarded: 'Forwarded', unsent: 'Unsent',
    approved: 'Approved', refused: 'Refused', removed: 'Removed', restored: 'Put back' } satisfies Record<Act, string>,
} as const;
speak('mail', { ENVELOPE, NAMES, COMPOSE, MAIL, UNSEND, HISTORY });
