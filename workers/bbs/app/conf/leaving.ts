// follows: simple, door
// A member leaves a private conference where somebody gave them a place. The server decides again, and it keeps the last controller.
import type { ConferenceView, RightRow } from '../../src/shapes/conf';
import { call, wordsFor } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { say } from '../kit/dom';
import { windows } from '../kit/port';
import { askDesk, askTree, conferences, inHome, me, quiet, tell } from '../kit/store';
import type { Win } from '../kit/types';
import { forgetView, nameOfConference } from './known';
import { runsAlone } from './order';
import { ACCESS, LEAVE } from './words';

export const boardChanged = (): void => { void Promise.all([askTree(), askDesk()]).then(() => tell('board')).catch(quiet); };
const ABOUT_IT = ['conf', 'home', 'home-edit', 'files', 'post', 'reason', 'access', 'about'];
/** Its windows close. `last` is the one where the person acted, and the focus goes back from there. */
export async function closeAll(id: string, last: Win | null = null): Promise<void> {
  for (const win of windows()) if (win !== last && win.given['id'] === id && ABOUT_IT.includes(win.kind)) await win.close();
  if (last && last.given['id'] === id && ABOUT_IT.includes(last.kind)) await last.close();
}

/** Whether this person runs a conference alone, once the list of its rights said it. */
const alone = new Map<string, boolean>();
export function learnRights(id: string, people: readonly RightRow[], whole: boolean): void { alone.set(id, whole && runsAlone(people, me()?.id ?? null)); }
/** Only somebody who has a place by name knows a closed conference, and the desk holds it for them. The BBS of a member is left by whoever joined it. */
export const mayLeave = (id: string): boolean => Boolean(me()) && alone.get(id) !== true && (inHome(id) !== undefined || conferences().some((c) => c.id === id && c.kind !== 'home' && c.closed));
/** The button of About waits for the list when a controller looks, so it never shows and then goes. */
export const showsLeave = (view: ConferenceView): boolean => mayLeave(view.id) && (view.role !== 'controller' || alone.has(view.id));

async function leave(id: string, win: Win | null): Promise<void> {
  await call('PUT /api/conferences/:id/rights', { id }, { person: me()!.id, role: 'none' });
  forgetView(id);
  await closeAll(id, win);
}
/** With no question: the person answered one already. */
export async function leaveNow(id: string): Promise<void> { await leave(id, null); boardChanged(); }
let asking = false;
export async function leaveConference(id: string, win: Win | null): Promise<void> {
  const who = me(), name = nameOfConference(id);
  if (!who || asking) return;
  asking = true;
  try {
    if (await ask({ title: LEAVE.title, text: LEAVE.text(name), choices: [['leave', LEAVE.leave], ['keep', LEAVE.keep]], main: 'keep', danger: 'leave' }) !== 'leave') return;
    await leave(id, win);
    say(LEAVE.left(name));
    boardChanged();
  } catch (e) { const own = { kept: ACCESS.last }; if (win) tellTrouble(win, e, own); else say(wordsFor(e, own)); } finally { asking = false; }
}
