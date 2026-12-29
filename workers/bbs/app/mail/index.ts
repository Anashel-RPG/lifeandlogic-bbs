// follows: simple
// MailBox on the page: the lists, a letter, a draft, a history and the folders.
import type { Part } from '../kit/types';
import { commands } from './commands';
import { compose } from './compose';
import { startDrafts } from './drafts';
import { move, newFolder } from './folders';
import { history } from './history';
import { folder, mail } from './list';
import { read } from './read';

startDrafts();
export const part: Part = { screens: [mail, folder, read, compose, history, move, newFolder], commands };
