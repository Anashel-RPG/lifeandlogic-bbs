// follows: simple
// This part registers the Desktop, Bulletin Boards, Settings, Customize This Icon, Offline, Help and the User Guide.
import { guide, openGuide } from '../guide';
import type { Part } from '../kit/types';
import { board } from './board';
import { commands } from './commands';
import { desktop } from './desktop';
import { ground } from './ground';
import { help } from './help';
import { icons } from './icons';
import { offline } from './offline';
import { settings } from './settings';

export const part: Part = { screens: [desktop, board, settings, icons, offline, help, guide], commands: [openGuide, ...commands], ground };
