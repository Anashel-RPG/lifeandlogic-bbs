// follows: simple
// The conferences on the page: a conference, one of its messages, About, a new conference and Permissions.
import type { Part } from '../kit/types';
import { about } from './about';
import { access } from './access';
import { commands } from './acts';
import { conf } from './list';
import { make } from './make';
import { announce } from './notices';
import { postScreen } from './post';
import { reason } from './reason';

export const part: Part = { screens: [conf, postScreen, about, make, access, reason, announce], commands };
