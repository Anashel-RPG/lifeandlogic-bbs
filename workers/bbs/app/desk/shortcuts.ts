// follows: simple, quiet
// A shortcut is made and removed here, whether by a command or by the hand. The original is never touched.
import type { IconLayout, Shortcut } from '../../src/shapes/desk';
import { call, troubleOf, wordsFor } from '../kit/api';
import { leaveNow, mayLeave } from '../conf/leaving';
import { ask, tellBriefly } from '../kit/ask';
import { say } from '../kit/dom';
import { front, windows } from '../kit/port';
import { conferences, desk, homes, inHome, tree } from '../kit/store';
import { has, THINGS, type Target } from './rules';
import { SAY } from './words';

/** Written where the person looks, and read aloud. A refusal stays until the next act of that window. */
function tell(sentence: string, wrong = false): void {
  say(sentence);
  const win = front() ?? windows()[0];
  if (win) if (wrong) win.status(sentence); else tellBriefly(win, sentence, 4_000);
}
/** Its name and its first drawing, from what the page has, or from the board. */
async function described({ kind, target }: Target): Promise<Pick<Shortcut, 'name' | 'icon'>> {
  if (kind === 'conference') {
    const known = conferences().find((c) => c.id === target) ?? homes().find((c) => c.id === target);
    return known ?? await call('GET /api/conferences/:id', { id: target });
  }
  if (kind === 'room') return { name: tree.get()?.rooms.find((r) => r.id === target)?.name ?? (await call('GET /api/rooms/:id', { id: target }, {})).name, icon: 'chat' };
  if (kind === 'thing') { const one = THINGS.find((t) => t.key === target)!; return { name: one.label, icon: one.icon }; }
  if (kind === 'person') return { name: (await call('GET /api/people/:id', { id: target })).name, icon: 'user' };
  return { name: (await call('GET /api/mail/folders', {})).rows.find((f) => f.id === target)?.name ?? '', icon: 'folder' };
}
const put = (change: (all: readonly Shortcut[]) => readonly Shortcut[]): void => { const now = desk.get(); if (now) desk.set({ ...now, shortcuts: change(now.shortcuts) }); };

const making = new Set<string>();
/** Gives the shortcut that was made, or null when there is none to place. */
export async function addShortcut(to: Target): Promise<Shortcut | null> {
  const key = `${to.kind}:${to.target}`, there = has(desk.get()?.shortcuts ?? [], to);
  if (there) { tell(SAY.already(there.name)); return there; }
  if (!desk.get() || making.has(key)) return null;
  making.add(key);
  try {
    const { name, icon } = await described(to);
    if (!name) { tell(SAY.noShortcut.NOT_FOUND, true); return null; }
    const made = await call('POST /api/desk/shortcuts', {}, { ...to, name, icon });
    put((all) => (all.some((s) => s.id === made.id) ? all : [...all, made]));
    tell(SAY.added(name));
    return made;
  } catch (e) { tell(wordsFor(e, SAY.noShortcut), true); return null; } finally { making.delete(key); }
}
/** The icons stand there at once, and the account keeps the places for this size of grid. With no place, that size goes back to what it was before the first move. */
export async function keepIcons({ size, places }: IconLayout): Promise<void> {
  const now = desk.get(); if (!now) return;
  const others = (now.icons ?? []).filter((one) => one.size !== size);
  desk.set({ ...now, icons: Object.keys(places).length ? [{ size, places }, ...others] : others });
  try { await call('PUT /api/desk/icons', {}, { size, places }); } catch (e) { tell(wordsFor(e, SAY.notSaved), true); }
}
export async function removeShortcuts(ids: readonly string[]): Promise<void> {
  const names: string[] = [];
  let trouble: unknown = null;
  for (const id of ids) {
    const one = desk.get()?.shortcuts.find((s) => s.id === id);
    if (!one) continue;
    // The icon of a BBS that one joined: it may go alone, or the person leaves the BBS with it.
    if (one.kind === 'conference' && inHome(one.target)?.runs === false && mayLeave(one.target)) {
      const said = await ask({ title: SAY.iconGone(one.name), text: SAY.iconText, choices: [['leave', SAY.leaveToo], ['icon', SAY.iconOnly], ['keep', SAY.cancel]], main: 'icon', danger: 'leave' });
      if (said !== 'leave' && said !== 'icon') continue;
      if (said === 'leave') try { await leaveNow(one.target); } catch (e) { trouble = e; break; }
    }
    try { await call('DELETE /api/desk/shortcuts/:id', { id }); names.push(one.name); put((all) => all.filter((s) => s.id !== id)); } catch (e) {
      // Leaving a closed BBS takes its icon away by itself.
      if (troubleOf(e)?.code === 'NOT_FOUND') { names.push(one.name); put((all) => all.filter((s) => s.id !== id)); } else { trouble = e; break; }
    }
  }
  if (trouble) tell(wordsFor(trouble, SAY.notSaved), true); else if (names.length) tell(SAY.removed(names.join(', ')));
}
