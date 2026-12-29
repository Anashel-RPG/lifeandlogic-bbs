// follows: simple
// Every word of the windows in French, one file for each area.
import { chat } from './fr/chat';
import { conf } from './fr/conf';
import { dates } from './fr/dates';
import { desk } from './fr/desk';
import { files } from './fr/files';
import { guide } from './fr/guide';
import { home } from './fr/home';
import { kit } from './fr/kit';
import { leave } from './fr/leave';
import { mail } from './fr/mail';
import { opening } from './fr/opening';
import { ops } from './fr/ops';
import { people } from './fr/people';
import { portal } from './fr/portal';
import { search } from './fr/search';
import { shell } from './fr/shell';
import { sign } from './fr/sign';
import type { Pack } from './types';

export const fr: Pack = { chat, conf, dates, desk, files, guide, home, kit, leave, mail, opening, ops, people, portal, search, shell, sign };
