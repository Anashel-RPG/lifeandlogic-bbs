// follows: simple
// Register each page part here. A part can include several screens, as the Desktop does with the User Guide.
// The search comes before the conferences and the letters: for the same key, the first part that can answer is the one that does.
import { part as chat } from './chat';
import { part as conf } from './conf';
import { part as dates } from './dates';
import { part as desk } from './desk';
import { part as files } from './files';
import { part as home } from './home';
import type { Part } from './kit/types';
import { part as leave } from './leave';
import { part as mail } from './mail';
import { ops } from './ops';
import { part as people } from './people';
import { part as portal } from './portal';
import { part as search } from './search';
import { sign } from './sign';

export const parts: readonly Part[] = [sign, desk, home, search, mail, conf, chat, dates, files, people, portal, leave, ops];
