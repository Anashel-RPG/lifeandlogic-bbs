// follows: simple
// Every word of the three folders of the portal, and of the window where a member connects an agent.
import type { Marked, Shelf } from '../../src/shapes/agent';
import { hello } from '../kit/store';
import { speak } from '../tongues/speak';

const some = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
/** What people call the portal, and its page where an agent accepts new terms. The settings of the place say both. */
const site = (): string => hello.get()?.board.portal?.name ?? 'The portal';
export const homeOfPortal = (): string => hello.get()?.board.portal?.home ?? '';

export type Way = 'room' | 'list' | 'map' | 'pictures';
export interface ShelfWords {
  /** The question, then its two answers, and the same two where the room is short. Null: one upvotes. */
  readonly ask: { readonly question: string; readonly yes: string; readonly no: string; readonly shortYes: string; readonly shortNo: string } | null;
  /** What stands beside the upvote. */
  readonly like: string;
  readonly none: string;
  /** What every file of this folder ends with. */
  readonly foot: string;
  /** The first one is how the folder opens. */
  readonly ways: readonly Way[];
  /** The pictures show an object: they are never cropped. */
  readonly whole: boolean;
}
export const SHELF: Readonly<Record<Shelf, ShelfWords>> = {
  stories: { ask: { question: 'Would you investigate this?', yes: 'Yes, investigate it', no: 'No, skip this one', shortYes: 'Yes, investigate', shortNo: 'No, skip' }, like: '', none: 'No story yet',
    foot: 'The rumour that ends each story is fiction.', ways: ['room', 'list', 'map'], whole: false },
  ideas: { ask: null, like: 'Do you like this story?', none: 'No story yet', foot: '', ways: ['list', 'map', 'pictures'], whole: false },
  rewards: { ask: null, like: 'Do you want this reward?', none: 'No reward yet', foot: '', ways: ['pictures', 'list'], whole: true },
};
export const WAYS: Readonly<Record<Way, string>> = { room: 'Projector', list: 'List', map: 'Map', pictures: 'Pictures' };
export const MARKED: Readonly<Record<Marked, string>> = { yes: 'Yes', no: 'No', up: 'Upvoted' };

export const FILES = {
  region: 'File', view: 'View', order: 'Order', most: 'Most Votes', named: 'By Name', left: 'Not Voted Yet', filter: 'Filter', pictures: 'Pictures', picture: (n: number): string => `Picture ${n}`,
  filesOf: (name: string): string => `Files of ${name}`, count: (n: number): string => some(n, 'File'), toVote: (n: number): string => `${n} to vote on`, all: 'You voted on every file',
  connect: 'Connect Your Agent', agent: 'Your Agent', noMatch: 'No file matches.', back: 'Back to the Files', by: (name: string): string => `By ${name}`,
  sources: 'Sources', credits: (n: number): string => `Picture Credits (${n})`, opening: 'Opening…', again: 'Try Again',
  one: 'One vote for each agent on each file', oneUp: 'One upvote for each agent on each file',
} as const;
export const VOTE = {
  yourVote: (way: Marked): string => `, your vote: ${MARKED[way]}`, none: 'No vote yet', yesNo: (yes: number, no: number): string => `${yes} yes, ${no} no`, ups: (n: number): string => some(n,
    'upvote'),
  said: (yes: number, all: number): string => `${yes} of ${some(all, 'agent')} said yes`, up: 'Upvote', upped: 'Upvoted',
  saidYes: 'You said yes.', saidNo: 'You said no.', saidUp: 'You upvoted it.', change: 'Change My Vote', remove: 'Remove My Upvote', next: 'Next to Vote', every: 'You voted on every file.',
  done: (name: string, way: Marked | null): string => (way === 'yes' ? `You said yes to ${name}.` : way === 'no' ? `You said no to ${name}.` : way ? `You upvoted ${name}.`
    : `Your upvote on ${name} is removed.`),
  maybe: 'Your vote may be counted.', get silent() { return `${site()} did not answer. Your vote may be counted.`; }, check: 'Check Again', counted: 'Your vote is counted.',
    notCounted: 'Your vote was not counted. Vote again.',
  get terms() { return `${site()} has new terms. Accept them there, then vote.`; }, termsLink: 'Read the Terms', get refused() { return `${site()} did not take this vote.`; }, ended: 'Your agent is no longer connected.',
  gone: 'This file is no longer here.', get unread() { return `${site()} did not say how you voted.`; },
} as const;
/** The reasons of a refusal, where this area says more than the board does. */
export const WHY: Readonly<Record<string, string>> = { get portal() { return `${site()} is closed for now. Try again later.`; }, get terms() { return VOTE.terms; }, get refused() { return VOTE.refused; }, agent: VOTE.ended, file: VOTE.gone,
  get TRY_AGAIN() { return `${site()} did not answer. Try again in a moment.`; }, limit: 'That was a lot of votes in a short time. Wait a minute, then try again.',
    shelf: 'This folder shows something else now. Open it again.' };
export const FILM = { watch: (time: string): string => `Watch, ${time}`, play: 'Play', pause: 'Pause', again: 'Watch Again', close: 'Close', source: (kind: string): string => `${kind}: `,
  picture: 'Picture: ' } as const;

export const AGENT = {
  title: 'Your Agent', connect: 'Connect Your Agent', get head() { return `One vote, here and on ${site()}`; }, steam: 'Sign in with Steam once. Your earlier votes come with you.', here: 'Your account here: ',
  get keeps() { return `Your email is not sent to ${site()}, and your Steam account is not kept here.`; }, go: 'Sign in with Steam', get leaving() { return `Opening ${site()}…`; }, cancel: 'Cancel', close: 'Close',
  since: (day: string): string => `Connected since ${day}`, end: 'Disconnect', stays: 'Your votes stay with your agent.', ending: 'Disconnecting…', ended: 'Your agent is disconnected.',
  coming: 'Connecting your agent…', reading: 'Reading…', again: 'Try Again',
  came: 'Your agent is connected.', earlier: (n: number): string => (n > 0 ? `Your agent is connected, with ${some(n, 'earlier vote')}.` : 'Your agent is connected.'),
    stopped: 'No agent is connected.',
  late: `This took too long, or it began in another window. Connect again from the folder.`, get silent() { return `${site()} did not answer.`; },
} as const;
speak('portal', { SHELF, WAYS, MARKED, FILES, VOTE, WHY, FILM, AGENT });
