// follows: simple
// The part of the page about people: the Directory, a profile, My Profile and the blocked people.
import { tellTrouble } from '../kit/ask';
import { say } from '../kit/dom';
import { changeSettings, member, settings } from '../kit/store';
import type { Command, Part } from '../kit/types';
import { blocked } from './blocked';
import { directory } from './directory';
import { acts, person } from './person';
import { profile } from './profile';
import { LISTED } from './words';

const listed: Command = {
  name: 'listed', can: member,
  async run(at) {
    const now = !settings().listed, words = now ? LISTED.yes : LISTED.no;
    try { await changeSettings({ listed: now }); } catch (e) { if (at.win) { tellTrouble(at.win, e); return; } throw e; }
    say(words);
    at.win?.status(words);
  },
};
export const part: Part = { screens: [directory, person, profile, blocked], commands: [...acts, listed] };
