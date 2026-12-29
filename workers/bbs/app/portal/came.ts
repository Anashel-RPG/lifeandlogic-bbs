// follows: edge, vault
// Before the shell reads the address, the page replaces the portal code with the window name. The code stays in memory until the window reads it once.
import type { AgentBack } from '../../src/shapes/agent';

let code = '';
const OPENS = 'agent-back';
function read(): void {
  const said = /^#agent=([\w.-]{1,2000})$/.exec(location.hash)?.[1];
  if (!said) return;
  code = said;
  history.replaceState(null, '', `/#open=${OPENS}`);
}
/** Called once, before the shell reads the address. A tab that stays open hears its address change. */
export function startComing(): void { read(); window.addEventListener('hashchange', read, { capture: true }); }
/** Given once. Empty: this window came back with a reload, and there is nothing to finish. */
export function takeCode(): string { const one = code; code = ''; return one; }

/** The returning agent leaves a vote result under the board and folder IDs. The folder reads it once when it reopens. */
const waits = new Map<string, AgentBack['cast']>();
const keyOf = (id: string, folder: string): string => `${id}/${folder}`;
export const arrives = (id: string, folder: string, cast: AgentBack['cast']): void => { waits.set(keyOf(id, folder), cast); };
export function arrival(id: string, folder: string): AgentBack['cast'] | null { const key = keyOf(id, folder), cast = waits.get(key) ?? null; waits.delete(key); return cast; }
