// follows: simple, setting
// Opening day, once: what the board makes for itself. No member, no post of a member and no count is invented.
import type { PersonRef, Role } from '../shapes/base';
import type { NewConference } from '../shapes/conf';
import type { NewDate } from '../shapes/dates';
import { CONFERENCES, FIRST_NEWS } from '../words/opening';
import { OWN } from '../words/links';
import { fill, type Values } from '../words/say';

type Env = Cloudflare.Env;
export const NEWS = OWN.home, SUPPORT = 'c-frontdesk', LIBRARY = 'c-library', MAIN_ROOM = 'r-main', FIRST_POST = 'first-news', FIRST_DATE = 'opening';
/** The board's own clock: the day of the opening is a day of Québec. */
const ZONE = 'America/Toronto', DAY = 86_400_000;

/** Who makes these things: the board itself. A number of null comes from our own objects only, because every door writes the number of its member. */
export const itself = (env: Env): PersonRef => ({ id: null, name: env.BOARD });
export const valuesOf = (env: Env): Values => ({ board: env.BOARD, operator: env.RUN_BY, contact: env.CONTACT });


/** Only these exact, unedited opening-day descriptions may be replaced on a board that is already open. */
const EARLIER: Readonly<Record<string, Pick<NewConference, 'name' | 'about' | 'icon'>>> = {
  'front-desk': { name: 'Ask the Sysop', icon: 'help',
    about: 'Ask a question about the board or tell us what went wrong. This conversation is public.' },
  'arrivals': { name: 'Arrivals', icon: 'address',
    about: 'Say hello and tell us what brought you here. A first message can be one line about what you like to read, play or make.' },
  'games-and-stories': { name: 'Games and Stories', icon: 'news',
    about: 'The games you play, the puzzles you are stuck on, and the books, films and radio plays you want to talk about. Warn people in the title before you give an ending away.' },
  'made-by-members': { name: 'Made by Members', icon: 'files',
    about: 'Show a game, a story, a program or a drawing you are working on, finished or not. Say what kind of opinion you want, and give yours to somebody else.' },
  'old-boards': { name: 'The Old Boards', icon: 'board',
    about: 'Memories of modems, busy lines and the boards you used to call. If you never saw one, ask the people who did.' },
};

/** A conference of the board: the usual fields, and the three that a member does not choose at the creation. */
export type OwnConference = Omit<NewConference, 'kind'> & { readonly kind: 'talk' | 'library' | 'news'; readonly everyone: Role; readonly visitors: Role; readonly order: number;
  readonly earlier?: Pick<NewConference, 'name' | 'about' | 'icon'> };
export function firstConferences(env: Env): Readonly<Record<string, OwnConference>> {
  const own = { parent: null, hidden: false, supervised: false } as const, values = valuesOf(env), said = { ...own, kind: 'news', everyone: 'reader', visitors: 'reader' } as const;
  const talk = CONFERENCES.map(({ key, name, about, icon, everyone, visitors, parent = null }, i) => {
    const prior = EARLIER[key];
    return [`c-${key.replaceAll('-', '')}`, { ...own, kind: 'talk', parent, name, about: fill(about, values), icon, everyone, visitors, order: i + 1,
      ...(prior && { earlier: { ...prior, about: fill(prior.about, values) } }) }] as const;
  });
  return Object.fromEntries<OwnConference>([
    [NEWS, { ...said, name: env.BOARD, about: fill('Announcements about {board}, written by {operator}.', values), icon: 'news', order: 0 }],
    [OWN.board, { ...said, name: 'Bulletin Boards', about: 'What is new on the bulletin boards.', icon: 'board', order: talk.length + 2 }],
    [OWN.news, { ...said, name: 'News', about: fill('The news, written by {operator}.', values), icon: 'news', order: talk.length + 3 }],
    ...talk,
    [LIBRARY, { ...own, kind: 'library', name: 'File Library', about: 'Files that members share with everybody. Each one has a description, its author and its size.',
      icon: 'files', everyone: 'contributor', visitors: 'none', order: talk.length + 1 }],
  ]);
}
export const firstRoom = { name: 'Public Chat', about: 'The room that is always open, for any member who wants to talk.', hidden: false } as const;
export const firstNews = (env: Env) => ({ id: FIRST_POST, from: itself(env), subject: FIRST_NEWS.subject, body: fill(FIRST_NEWS.body, valuesOf(env)), files: [], parent: null });

/** The whole day of the opening, in the calendar of the home screen. */
export function firstDate(env: Env, at: number): NewDate {
  const two = '2-digit', clock = { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: two, day: two, hour: two, minute: two, second: two } as const;
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-CA', clock).formatToParts(at).map((p) => [p.type, p.value]));
  const starts = Math.floor(at / 1000) * 1000 - (Number(part.hour) * 3600 + Number(part.minute) * 60 + Number(part.second)) * 1000;
  return {
    id: FIRST_DATE, title: fill('{board} opens', valuesOf(env)), place: 'Bulletin Boards and Public Chat', note: 'From this day on, anybody who is 16 or older can join with an email address.',
    starts, ends: starts + DAY, day: `${part.year}-${part.month}-${part.day}`, zone: ZONE, colour: 0, invite: [], conference: NEWS,
  };
}
