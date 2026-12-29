// follows: simple
// Every sentence that the search says.
import { speak } from '../tongues/speak';

export const SAY = {
  find: 'Find', results: 'Search results',
  word: 'Search for', where: 'Look in',
  about: 'Matches the subject, the text, and the names and descriptions of files. Accents and capitals do not count.',
  aboutVisitor: 'Searches the boards that are open to visitors. Sign in to search your mail and the other boards.',
  cancel: 'Cancel', search: 'Search',
  noWord: 'Write a word to search for.',
  all: 'Everywhere', mail: 'My MailBox', conferences: 'Bulletin Boards', files: 'Files',
  here: (name: string): string => `${name} and the boards inside it`,
  name: 'Name', location: 'Location', subject: 'Subject', date: 'Date',
  nothing: 'No messages found. Check the word, or look in another place.',
  waiting: 'Searching…',
  first: (n: number): string => `These are the ${n} newest results. Add a word to find fewer.`,
  late: 'Part of the board did not answer in time, so some results may be missing. Search again in a moment.',
  count: (n: number): string => (n === 0 ? 'Nothing was found.' : n === 1 ? '1 result.' : `${n} results.`),
  previous: 'Previous Result', next: 'Next Result',
  at: (i: number, n: number, place: string): string => `${i} of ${n} · ${place}`,
  file: 'File',
} as const;
speak('search', { SAY });
