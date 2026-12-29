// follows: simple
// A member's own BBS: its splash and its windows, the one that makes it, the one that customizes it, and the same for the board.
import type { Part } from '../kit/types';
import { commands } from './acts';
import { board } from './board';
import { community } from './community';
import { edit } from './edit';
import { home } from './front';
import { make } from './make';
import { pick } from './pick';

export const part: Part = { screens: [home, make, edit, pick, board, community], commands };
