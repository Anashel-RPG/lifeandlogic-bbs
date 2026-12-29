// follows: simple
// The copy of the account, the end of it, and its receipt.
import type { Part } from '../kit/types';
import { copy } from './export';
import { leave } from './leave';
import { receipt } from './receipt';

export const part: Part = { screens: [copy, leave, receipt], commands: [] };
