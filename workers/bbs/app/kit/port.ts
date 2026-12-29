// follows: simple
// What a screen asks of the shell. The shell gives itself here when it starts, so the kit never imports it.
import type { Given, Place, Win } from './types';

export interface Shell {
  /** Opens a window, or brings it to the front. `from` is the node that gets the focus back. */
  open(kind: string, given?: Given, how?: { readonly from?: Element | null; /** The focus stays where it is. */ readonly quiet?: boolean }): Promise<Win | null> | Win | null | void;
  /** Runs a command by its name, where the person is, or at the given place. */
  run(name: string, at?: Place): unknown;
  front(): Win | null;
  windows(): readonly Win[];
  closeAll(): unknown;
  /** The name of a command as the menus say it, and its drawing: a key of art/roles.ts. */
  word(name: string): { readonly label: string; readonly icon: string };
}
let shell: Shell | null = null;
export const setShell = (given: Shell): void => { shell = given; };
const there = (): Shell => { if (!shell) throw new Error('the shell has not started'); return shell; };

export const open: Shell['open'] = (kind, given, how) => there().open(kind, given, how);
export const run: Shell['run'] = (name, at) => there().run(name, at);
export const front: Shell['front'] = () => there().front();
export const windows: Shell['windows'] = () => there().windows();
export const closeAll: Shell['closeAll'] = () => there().closeAll();
export const word: Shell['word'] = (name) => there().word(name);
