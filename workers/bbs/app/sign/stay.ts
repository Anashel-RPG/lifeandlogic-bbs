// follows: simple
// Somebody who has no name yet, or who is suspended, has one window. It closes when they sign out, or when their standing changes.
import { run } from '../kit/port';
import { me } from '../kit/store';
import type { Command } from '../kit/types';

let out = false;
const held = (): boolean => { const standing = me()?.standing; return standing === 'new' || standing === 'suspended'; };
export const mayLeave = (): boolean => out || !held();
/** It opens the way, then the sign-out of the shell acts, from a button or from a menu. */
export const signOut: Command = {
  name: 'sign-out', can: () => held() && !out,
  async run() { out = true; try { await run('sign-out'); } finally { out = false; } },
};
