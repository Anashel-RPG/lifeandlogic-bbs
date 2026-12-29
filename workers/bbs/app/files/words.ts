// follows: simple, quiet
// Every word of the files: the rows of a draft, the library, the viewers.
import type { FileType } from '../../src/shapes/base';
import { speak } from '../tongues/speak';

export const TYPE: Readonly<Record<FileType, string>> = { png: 'PNG', jpeg: 'JPEG', gif: 'GIF', webp: 'WebP', txt: 'TXT', pdf: 'PDF', zip: 'ZIP', mp3: 'MP3', wav: 'WAV', mp4: 'MP4' };

/** A file name as a title: without its ending, and with spaces when dashes hold the words together. The whole name always stands beside it. */
export function bare(name: string): string {
  const title = name.replace(/(.)\.[a-z\d]{2,4}$/i, '$1');
  return title.includes(' ') ? title : title.replace(/(?<=\p{L})[-_](?=\p{L})/gu, ' ');
}

export const UP = {
  attach: 'Attach a File…', photo: 'Take a photo', list: 'Files', stop: 'Stop', remove: 'Remove', view: 'View', again: 'Choose it again…',
  stopOne: (name: string): string => `Stop ${name}`, removeOne: (name: string): string => `Remove ${name}`,
  viewOne: (name: string): string => `View ${name}`, againOne: (name: string): string => `Choose ${name} again`,
  progress: (name: string): string => `${name}, on its way`,
  some: (sent: string, all: string): string => `${sent} of ${all}`,
  waits: 'Waiting for the network', retries: 'Trying again', signedOut: 'Waiting for you to sign in',
  ready: (name: string): string => `${name} is attached.`, removed: (name: string): string => `${name} is removed.`,
  unreadPhoto: 'This photo may still say where and when it was taken, because the board could not read what the camera wrote in it. '
    + 'Remove the photo if you do not want to share that.',
  empty: 'This file is empty. Choose another one.',
  lost: 'This file did not arrive whole. Choose it again on this device to go on, or remove it.',
  other: 'This is another file. Choose the one with the same name and the same size.',
  broken: 'This file changed on its way. Remove it, then attach it again.',
  unread: 'Your device did not let the board read this file. Choose it again.',
  type: 'This file cannot be kept here. Use PNG, JPEG, GIF, WebP, TXT, PDF, ZIP, MP3, WAV or MP4. The name must say the same type.',
} as const;

export const LIB = {
  title: 'File Library', file: 'File', by: 'Shared by', act: 'Action', files: 'Files of this library', unread: 'Unread', pending: 'waiting for approval',
  hint: 'View media here or open a file from this device.', local: 'Open local media…', bottom: 'Media open in a viewer. ZIPs download directly.',
  add: 'Add a file…', view: 'View', viewOne: (name: string): string => `View ${name}`,
  download: (type: string): string => `Download ${type}`, downloadOne: (name: string): string => `Download ${name}`,
  more: 'Show more files', all: (n: string, one: boolean): string => (one ? `${n} file` : `${n} files`), first: (n: string): string => `First ${n} files`, none: 'This library has no files yet.', noLibrary: 'The board has no file library yet.',
  downloads: (n: string, one: boolean): string => (one ? '1 download' : `${n} downloads`),
  notMedia: 'This file cannot open here. Choose a picture, a film or a sound.',
  about: 'Description', put: 'Add to the library',
  describe: 'Write a few words that say what this file is.',
  putSoon: 'It will be in the library when it has arrived whole.', adding: 'Adding it to the library…', offline: 'You are offline. It will be in the library when you are online again.',
  slow: 'It waits its turn, and will be in the library soon.',
  added: (name: string): string => `${name} is in the library.`,
  approved: (name: string): string => `${name} is approved.`, sent: (name: string): string => `${name} is sent to your browser’s downloads.`,
} as const;

export const SEE = {
  kinds: { picture: 'Image viewer', movie: 'Video viewer', sound: 'Audio viewer', text: 'Text viewer' },
  file: 'File', download: 'Download', close: 'Close', here: 'Open only on this device.', mail: 'Message', conference: 'Board', person: 'Profile', draft: 'Draft',
  cannot: 'This browser cannot display that file. You can still save a copy.', cannotHere: 'This browser cannot display that file.',
  gone: 'This does not exist, or it is not open to you.',
  play: 'Press Play to start.', part: (shown: string): string => `Only the first ${shown} show here. Download the file to read the rest.`, blank: 'This file holds no text.',
} as const;
speak('files', { TYPE, UP, LIB, SEE });
