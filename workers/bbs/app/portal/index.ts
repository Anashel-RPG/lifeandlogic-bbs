// follows: simple
// The folders of a BBS that show what the portal has, and the agent that votes there. The folder itself comes with the first one that opens.
import type { Part } from '../kit/types';
import { agent, comingBack } from './agent';

export const part: Part = { screens: [agent, comingBack], commands: [] };
