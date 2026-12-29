// follows: simple, quiet
// Every word that the Directory, a profile and the list of blocked people show or say.
import { speak } from '../tongues/speak';


export const DIRECTORY = {
  title: 'Directory', name: 'Name', list: 'Names', show: 'Show', all: 'All', people: 'People', online: 'Online', conferences: 'Bulletin Boards', homes: 'BBSes',
  cancel: 'Cancel', select: 'Select', openRow: 'Open',
  among: 'BBS', everybody: 'The whole board', nobodyIn: 'No member of this BBS is listed here.',
  picked: 'Selected names', remove: (name: string): string => `Remove ${name}`, removed: (name: string): string => `${name} is removed.`,
  looking: 'Looking…', conference: 'Board', home: 'BBS', by: (name: string): string => `by ${name}`, here: 'Online', noChat: 'No chat', noChatSaid: 'Online, not available for chat',
  nobody: (typed: string): string => `Nobody listed has the name “${typed}”.`,
  noConference: (typed: string): string => `No board has the name “${typed}”.`, noHome: (typed: string): string => `No BBS or maker of a BBS has the name “${typed}”.`,
    nothing: (typed: string): string => `No name matches “${typed}”.`,
  noPeople: 'Nobody is listed yet.', noOnline: 'Nobody shows that they are online right now.', noConferences: 'No board is open to you yet.',
  noHomes: 'No member has made a BBS yet.', empty: 'No names yet.',
  count: (n: number, more: boolean): string => (n === 0 ? 'No names' : `${n}${more ? ' or more' : ''} ${n === 1 ? 'name' : 'names'}`), again: 'Try Again',
} as const;

export const PERSON = {
  title: 'Profile', location: 'Location', since: 'Member since', now: 'Now', chat: 'Chat', online: 'Online', away: 'Not online', free: 'Available', notFree: 'Not available',
  picture: (name: string): string => `Picture of ${name}`, blocked: 'Blocked', write: 'Write', invite: 'Invite…', block: 'Block', unblock: 'Unblock', report: 'Report…', edit: 'Edit My Profile',
    about: 'About',
  gone: 'This person is no longer a member, or this profile is not open to you.', close: 'Close',
  isBlocked: (name: string): string => `${name} is blocked. Their mail, invitations, posts and chat lines stay hidden from you.`, isFree: (name: string): string => `${name} is no longer blocked.`,
  areFree: (n: number): string => `${n} people are no longer blocked.`,
} as const;

export const PROFILE = {
  title: 'My Profile', member: (board: string): string => `Member · ${board}`, name: 'Name', location: 'Location', about: 'About me', choose: 'Choose a Picture…', take: 'Remove Picture',
    cancel: 'Cancel', save: 'Save',
  mine: 'Your picture', saving: 'Saving…', sending: 'Your picture is on its way…', saved: 'Your profile is saved.', removed: 'The picture is removed when you save.',
  empty: 'Write your name.', type: 'Choose a PNG, JPEG, GIF or WebP picture.', lost: 'The picture did not arrive. Choose it again.',
  unsaved: 'My Profile', unsavedText: 'You changed your profile and did not save it.', keep: 'Keep Editing', discard: 'Discard', again: 'Try Again',
} as const;

export const BLOCKED = { title: 'Blocked People', list: 'Blocked people', name: 'Name', since: 'Blocked', none: 'You have blocked nobody.', unblock: 'Unblock', close: 'Close' } as const;
export const LISTED = { yes: 'You are listed in the Directory.', no: 'You are no longer listed in the Directory.' } as const;
speak('people', { DIRECTORY, PERSON, PROFILE, BLOCKED, LISTED });
