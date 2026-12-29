// follows: simple
// Every word of the windows in Korean, one file for each area.
import { chat } from './ko/chat';
import { conf } from './ko/conf';
import { dates } from './ko/dates';
import { desk } from './ko/desk';
import { files } from './ko/files';
import { guide } from './ko/guide';
import { home } from './ko/home';
import { kit } from './ko/kit';
import { leave } from './ko/leave';
import { mail } from './ko/mail';
import { opening } from './ko/opening';
import { ops } from './ko/ops';
import { people } from './ko/people';
import { portal } from './ko/portal';
import { search } from './ko/search';
import { shell } from './ko/shell';
import { sign } from './ko/sign';
import type { Pack } from './types';

export const ko: Pack = { chat, conf, dates, desk, files, guide, home, kit, leave, mail, opening, ops, people, portal, search, shell, sign };
