// follows: simple
// What the calendar gives to the shell: its two windows, and the commands that act in them.
import type { Part } from '../kit/types';
import { calendar, commands } from './calendar';
import { date } from './event';
import { commands as answerCommands } from './invitation';

export const part: Part = { screens: [calendar, date], commands: [...commands, ...answerCommands] };
