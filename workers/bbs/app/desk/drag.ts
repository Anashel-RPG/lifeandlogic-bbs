// follows: simple
// An object of the board, a conference, a room, a person or a folder that the hand brings out of its window becomes a shortcut on the background. The command « Add to Desktop » does the same without the hand.
import { glyph } from '../kit/icons';
import { desk } from '../kit/store';
import type { Placed } from '../kit/placed';
import { targetOf, type Target } from './rules';
import { addShortcut } from './shortcuts';
import { standing } from './things';

/** Less than this, and the press is still a press. */
const FAR = 6;
interface Hold { readonly id: number; readonly x: number; readonly y: number; readonly to: Target; readonly kind: string; ghost: HTMLElement | null }

export function startDragging(ground: HTMLElement, grid: Placed, signal: AbortSignal): void {
  const stage = document.getElementById('stage');
  if (!stage) return;
  let hold: Hold | null = null;
  const how = { signal }, over = (e: PointerEvent): boolean => ground.contains(document.elementFromPoint(e.clientX, e.clientY));
  const end = (): void => { if (hold?.ghost) { hold.ghost.remove(); grid.aim(null); } hold = null; };

  stage.addEventListener('pointerdown', (e) => {
    end();
    const row = (e.target as Element).closest<HTMLElement>('.window [data-item]'), to = targetOf(row?.dataset['item']);
    // A finger scrolls: on a touch screen the menu of the row has the command.
    if (!row || !to || !desk.get() || e.button !== 0 || e.pointerType === 'touch') return;
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, to, kind: row.querySelector<HTMLElement>('.glyph')?.dataset['kind'] ?? 'document', ghost: null };
  }, how);
  stage.addEventListener('pointermove', (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    if (!hold.ghost) {
      if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < FAR) return;
      hold.ghost = glyph(hold.kind);
      Object.assign(hold.ghost.style, { position: 'absolute', zIndex: '9400' });
      stage.append(hold.ghost);
    }
    const box = stage.getBoundingClientRect();
    Object.assign(hold.ghost.style, { left: `${Math.round(e.clientX - box.left - 24)}px`, top: `${Math.round(e.clientY - box.top - 24)}px` });
    grid.aim(over(e) ? grid.squareAt(e.clientX, e.clientY) : null);
  }, how);
  stage.addEventListener('pointerup', (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    const { to, ghost } = hold, dropped = ghost !== null && over(e), square = dropped ? grid.squareAt(e.clientX, e.clientY) : null;
    end();
    // One that stands there already goes to the square, and nothing is made.
    const there = standing(to);
    if (dropped && there) { if (square) grid.place(there, square); return; }
    if (dropped) void addShortcut(to).then((made) => { if (made && square) grid.place(`shortcut:${made.id}`, square); });
  }, how);
  stage.addEventListener('pointercancel', end, how);
  // Escape lets go, and closes nothing.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && hold?.ghost) { e.preventDefault(); e.stopPropagation(); end(); } }, { ...how, capture: true });
}
