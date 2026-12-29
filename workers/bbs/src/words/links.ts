// follows: simple, setting
// The plain addresses that people share. The server answers each one, and the page opens its window. A board made later has the address of its number, /c/<id>.

/** Three windows with announcements, and a folder for each: a message stands in the window where it was posted, and in no other.
 *  The home screen keeps the first folder of the board, with all that is in it. */
export const OWN = { home: 'c-news', board: 'c-bulletins', news: 'c-headlines' } as const;

/** The boards of the opening day, by the name that people see and by the older ones. The first address of a board is the one to share. */
export const BOARDS: Readonly<Record<string, string>> = {
  'introduce-yourself': 'c-arrivals', 'new-users': 'c-arrivals', 'arrivals': 'c-arrivals', 'arrival': 'c-arrivals',
  'general': 'c-oldboards', 'old-boards': 'c-oldboards',
  'world-news': 'c-world', 'world': 'c-world',
  'games': 'c-gamesandstories', 'games-and-stories': 'c-gamesandstories',
  'arts-and-crafts': 'c-madebymembers', 'made-by-members': 'c-madebymembers',
  'computers-and-tech': 'c-tech', 'tech': 'c-tech',
  'music-movies-and-books': 'c-media', 'media': 'c-media',
  'language-rooms': 'c-languages', 'languages': 'c-languages',
  'english': 'c-langen', 'french': 'c-langfr', 'japanese': 'c-langja', 'korean': 'c-langko', 'spanish': 'c-langes', 'italian': 'c-langit',
  'support': 'c-frontdesk', 'front-desk': 'c-frontdesk',
  'news': OWN.news,
};

/** A window with an address of its own: what the page calls it, then its title and its line in the preview of a shared link. */
export interface Place { readonly kind: string; readonly title: string; readonly about: string }
export const PLACES: Readonly<Record<string, Place>> = {
  '/user-guide': { kind: 'guide', title: 'User Guide', about: 'Every window of the board, page by page, with pictures.' },
  '/community': { kind: 'community', title: 'Community', about: 'The BBSes that members run on the board.' },
  '/chat': { kind: 'chat', title: 'Public Chat', about: 'Talk with the people who are here now.' },
  '/calendar': { kind: 'calendar', title: 'Calendar', about: 'What happens on the board, and when.' },
  '/files': { kind: 'files', title: 'File Library', about: 'The files that members share with everybody.' },
  '/directory': { kind: 'directory', title: 'Directory', about: 'The members of the board.' },
  '/search': { kind: 'search', title: 'Find', about: 'Look for a message, a file or a member.' },
  '/mail': { kind: 'mail', title: 'MailBox', about: 'Your letters.' },
  '/settings': { kind: 'settings', title: 'Settings', about: 'Your look, your icons and your text size.' },
};

/** The number of a board in an address. Undefined: no board has this name. */
export const boardAt = (name: string): string | undefined => (Object.hasOwn(BOARDS, name.toLowerCase()) ? BOARDS[name.toLowerCase()] : undefined);
/** The name of a BBS as an address writes it: « The Night Pier » is found by the-night-pier and by thenightpier. */
export const plain = (name: string): string => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
