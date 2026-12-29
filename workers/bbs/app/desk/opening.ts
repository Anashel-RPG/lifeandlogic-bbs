// follows: simple
// Help, and what an empty list says, in the language of this page. The English is that of the public pages.
import * as opening from '../../src/words/opening';
import { speak } from '../tongues/speak';

const { conference, readOnlyConference, conferences, reports, cases, pending, log, members } = opening.EMPTY;
export const EMPTY = { conference, readOnlyConference, conferences, reports, cases, pending, log, members };
export const HELP = { ...opening.HELP };
speak('opening', { EMPTY, HELP });
