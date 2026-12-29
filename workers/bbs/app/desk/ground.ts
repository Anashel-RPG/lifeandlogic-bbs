// follows: simple, view
// The background, behind every window: the first objects at the left, the board and the shortcuts of this member at the right, each one on the square where the hand put it.
import { guideItem } from '../guide';
import { placedGrid, type Placed } from '../kit/placed';
import { desk, hello, homes, marks, me, member, settings, tree } from '../kit/store';
import type { Ground } from '../kit/types';
import { startDragging } from './drag';
import { BOARD, drawingOf, has, shortName } from './rules';
import { keepIcons } from './shortcuts';
import { aliasRows, askFolders, discordRows, guestRows, leftIds, leftRows, once, portalRows } from './things';
import { SAY } from './words';

let grid: Placed | null = null;
/** For « Move Icon » and « Put Icons Back ». */
export const groundGrid = (): Placed | null => grid;

export function ground(node: HTMLElement, signal: AbortSignal): Ground {
  const icons = grid = placedGrid({ label: SAY.objects, signal, words: SAY, saved: () => desk.get()?.icons ?? [], left: leftIds, mayMove: member, keep: (layout) => void keepIcons(layout) });
  let asked = 0;
  function draw(): void {
    // A guest finds the board behind the first page already. Nothing there is theirs to move.
    const guest = hello.get() !== null && me() === null;
    node.hidden = !guest && (!member() || !desk.get());
    if (node.hidden) { icons.draw([]); return; }
    const board = { id: `desk:${BOARD.key}`, icon: drawingOf(BOARD.key, BOARD.icon, settings().deskIcons), cells: [shortName(hello.get()?.board.name || BOARD.label)] };
    if (guest) { icons.draw([...guestRows(), board, guideItem, ...discordRows()]); return; }
    // At the right, the BBS of the portal comes before the guide, also once it is a shortcut.
    const portal = homes().find((c) => c.home?.portal), to = portal && has(desk.get()?.shortcuts ?? [], { kind: 'conference', target: portal.id });
    const all = aliasRows(), first = all.filter((r) => r.id === `shortcut:${to?.id}`);
    icons.draw([...leftRows(), board, ...portalRows(), ...first, guideItem, ...discordRows(), ...all.filter((r) => !first.includes(r))]);
  }
  const again = once(draw, signal);
  function changed(): void {
    const folders = (desk.get()?.shortcuts ?? []).filter((s) => s.kind === 'folder').length;
    if (folders > asked) void askFolders(signal).then(again);
    asked = folders;
    again();
  }
  node.append(icons.node);
  // A press beside the icons chooses none.
  icons.node.addEventListener('pointerdown', (e) => { if (e.target === icons.node) icons.choose([]); }, { signal });
  for (const one of [marks, tree, hello] as const) one.watch(again, signal);
  desk.watch(changed, signal);
  startDragging(node, icons, signal);
  draw();
  return { chosen: icons.chosen, focus: icons.focus };
}
