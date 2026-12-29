// follows: simple, quiet
// Every word of a member's own BBS: its splash, the window that makes it, the one that customizes it, and the same for the board.
import type { Art, Entry, Theme } from '../../src/shapes/home';
import { iconPlace } from '../kit/ground-name';
import { speak } from '../tongues/speak';

export const THEME_NAMES: Readonly<Record<Theme, string>> = { reader: 'Plain', harbour: 'Harbour', forest: 'Forest', brick: 'Brick', plum: 'Plum', sand: 'Sand', night: 'Night' };
export const ART_NAMES: Readonly<Record<Art, string>> = { icon: 'The icon', harbour: 'The harbour' };
export const ENTRY_NAMES: Readonly<Record<Entry, string>> = { open: 'Every member', ask: 'Members who ask', invite: 'People you invite' };
export const ENTRY_MORE: Readonly<Record<Entry, string>> = {
  open: 'They look around, and one press joins.', ask: 'They see its name, and you answer each request.', invite: 'Only the people you add know that it exists.',
};
const people = (n: number): string => (n === 1 ? '1 request' : `${n} requests`);

export const DOOR = {
  site: 'opens another website',
  title: 'BBS', unread: 'Unread', report: 'Report', by: (name: string): string => `Run by ${name}`, loading: 'Opening…', again: 'Try Again',
  enter: 'Enter', join: 'Join', look: 'Look Around', ask: 'Ask to Join', back: 'Take Back My Request',
  waiting: 'Your request is sent. The answer opens this BBS for you.', joined: (name: string): string => `You are a member of ${name}. Its icon is ${iconPlace()}.`,
  sent: 'Your request is sent.', taken: 'Your request is taken back.', visiting: 'You are looking around. Members of this BBS write here.', requests: people, waits: (n: number): string => `${people(n)} ${n === 1 ? 'waits' : 'wait'} for your answer.`, answer: 'Answer…',
  gone: { NOT_FOUND: 'This BBS does not exist any more, or it is not open to you.', CLOSED: 'This BBS is closed to you.' },
} as const;

export const MAKE = {
  title: 'Create My BBS', name: 'Name', about: 'Welcome', entry: 'Who gets in', theme: 'Colours', art: 'Poster', icon: 'Icon', pick: 'Choose…', make: 'Create', cancel: 'Cancel',
  picture: 'Picture', choose: 'Choose a Picture…', remove: 'Remove', type: 'Choose a PNG, JPEG, GIF or WebP picture.', cutting: 'Preparing your picture…', sending: 'Your picture is on its way…',
  lost: 'The picture did not arrive. Choose it again.',
  noName: 'Give it a name.', taken: 'The board has this name. Choose another one.', yours: 'Your BBS', made: (name: string): string => `${name} is open. Its icon is ${iconPlace()}.`,
} as const;

export const EDIT = {
  title: (name: string): string => `Customize ${name}`, look: 'Look', folders: 'Folders', members: 'Members', tabs: 'Parts of this BBS', save: 'Save', cancel: 'Cancel', close: 'Close', saved: 'Saved.',
  drop: 'Delete This BBS…', loading: 'Reading…', again: 'Try Again',
  // Folders
  list: 'Folders of this BBS', none: 'No folder yet.', fresh: 'New Folder', one: 'Folder', inside: 'Inside', first: 'First window', add: 'Add Folder', keep: 'Save Folder', up: 'Move Up', down: 'Move Down',
  remove: 'Remove…', noName: 'Give the folder a name.', added: (name: string): string => `${name} is added.`, moved: (name: string): string => `${name} has moved.`, removed: (name: string): string => `${name} is removed.`,
  removing: (name: string): string => `Remove ${name}?`, removeText: 'Its messages and folders move up one place. Nothing is deleted.', removeIt: 'Remove the Folder', stay: 'Keep It',
  shows: 'Shows', shelves: [['none', 'Its messages'], ['stories', 'Official Stories'], ['ideas', 'Agents’ Stories'], ['rewards', 'Rewards'], ['events', 'Its calendar']],
  full: 'This BBS has all the folders it can hold.', deep: 'Folders stand three deep at most.', parent: 'A folder cannot stand inside itself.',
  // Members
  entry: 'Who gets in', requests: 'Requests', noRequest: 'Nobody waits for an answer.', yes: 'Let In', no: 'Decline', roles: 'Members and Roles…', invites: 'Invite…',
  entered: (name: string): string => `${name} is a member.`, declined: (name: string): string => `The request of ${name} is declined.`, late: 'This request was answered or taken back already.',
  opening: 'Open it to every member?', openWords: (n: number): string => `Every member can then read all its messages.${n ? ` ${people(n)} ${n === 1 ? 'waits' : 'wait'} for an answer. ${n === 1 ? 'That person joins' : 'These people join'} at once.` : ''}`, openIt: 'Open It',
} as const;

export const COMMUNITY = {
  title: 'Community', count: (n: number): string => (n === 1 ? '1 BBS' : `${n} BBSes`), open: 'Double-click a BBS to call it', none: 'Nobody has made a BBS yet. The first one can be yours.', fresh: 'New BBS',
  haveOne: 'You Have a BBS', one: (name: string): string => `Each member can have one BBS, and yours is ${name}.`, close: 'Close', openIt: 'Open It',
  view: 'View', icons: 'Icons', list: 'List', order: 'Sort by', orders: [['made', 'Newest'], ['members', 'Most members'], ['at', 'Latest message'], ['name', 'Name']],
  name: 'Name', by: 'Run by', members: 'Members', made: 'Created', at: 'Latest message',
} as const;
export const PICK = { title: 'Choose an Icon', find: 'Find', use: 'Use Icon', cancel: 'Cancel' } as const;
export const BOARD = {
  title: 'Customize This Board', head: 'The board', under: 'Everybody sees these colours and this welcome.', theme: 'Colours', words: 'Welcome', save: 'Save', cancel: 'Cancel', saved: 'The board has its new colours and its new welcome.',
} as const;
speak('home', { THEME_NAMES, ART_NAMES, ENTRY_NAMES, ENTRY_MORE, DOOR, MAKE, EDIT, COMMUNITY, PICK, BOARD });
