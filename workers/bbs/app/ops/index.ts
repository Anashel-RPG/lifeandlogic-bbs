// follows: simple, door
// The reports of the members and the windows of the operator. The board decides every right again.
import type { Command, Part, Place } from '../kit/types';
import { open } from '../kit/port';
import { caseScreen } from './case';
import { consoleScreen } from './console';
import { log, notice } from './log';
import { acts, members, standingOf, type Kind } from './members';
import { report, reports } from './report';
import { personAt, pointed } from './rules';
import { telemetry } from './telemetry';
import { unbar } from './unbar';
import { isStaff, myNumber } from './view';

const onPerson = (name: Kind, fits: (standing: string) => boolean): Command => ({
  name,
  can: (at) => { const id = personAt(at, myNumber()); return isStaff() && id !== null && fits(standingOf(id)); },
  run: (at) => void open(name, { id: personAt(at, myNumber())! }, { from: at.from }),
});
const caseAt = (at: Place): string | null => (at.chosen.length === 1 && at.chosen[0]!.startsWith('case:') ? at.chosen[0]!.slice(5) : null);

const commands: readonly Command[] = [
  // A visitor signs in first: the shell asks, and brings them back.
  { name: 'report', can: (at) => myNumber() !== '' && pointed(at, myNumber()) !== null, run: (at) => void open('report', pointed(at, myNumber())!, { from: at.from }) },
  { name: 'open', can: (at) => isStaff() && caseAt(at) !== null, run: (at) => void open('case', { id: caseAt(at)! }, { from: at.from }) },
  { name: 'notice', can: isStaff, run: (at) => void open('notice', {}, { from: at.from }) },
  { name: 'telemetry', can: isStaff, run: (at) => void open('telemetry', {}, { from: at.from }) },
  { name: 'unbar', can: isStaff, run: (at) => void open('unbar', {}, { from: at.from }) },
  onPerson('suspend', (s) => s !== 'suspended' && s !== 'barred' && s !== 'leaving'),
  onPerson('unsuspend', (s) => s !== 'member' && s !== 'new'),
  onPerson('ban', (s) => s !== 'barred' && s !== 'leaving'),
  // Nobody goes from member to erased in one act: the suspension comes first, and the facts are checked meanwhile.
  onPerson('erase', (s) => s === 'suspended'),
];

export const ops: Part = { screens: [report, reports, consoleScreen, caseScreen, log, members, telemetry, notice, unbar, ...acts], commands };
