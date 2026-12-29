// follows: simple
// The floating commands of Early, in the place of the tool bars. It moves by the mouse, by a finger or by the arrow keys, and its place is kept.
import { oneStop } from '../kit/controls';
import { h } from '../kit/dom';
import { glyph } from '../kit/icons';
import { paletteRect, putPalette } from './drag';
import { palettePlace } from './layout';
import { S, area, onShell } from './state';
import { DRAWING, PALETTE } from './tables';
import { SAY, wordOf } from './words';

let life = new AbortController();
const BEFORE = new Set(['splash', 'login', 'join', 'suspended']);
const wanted = (): boolean => S.look === 'early' && S.size !== 'phone' && S.windows.length > 0 && !S.windows.every((o) => BEFORE.has(o.kind));

/** Made once for the look that has it, and taken away in the others. */
export function drawPalette(): void {
  const old = document.getElementById('palette');
  if (!wanted()) { if (old) { life.abort(); old.remove(); } return; }
  if (old) { placeIt(old); return; }
  life = new AbortController();
  const tools = PALETTE.map((name) => h('button', { type: 'button', class: 'tool', 'aria-label': wordOf(name).replace('…', ''), data: { go: name } },
    glyph(DRAWING[name] ?? name, { place: 'toolbar' })));
  const node = h('div', { id: 'palette', role: 'toolbar', 'aria-label': SAY.palette }, h('button', { type: 'button', class: 'grip', 'aria-label': SAY.movePalette }), tools);
  oneStop(node, tools, life.signal);
  S.layer.after(node);
  placeIt(node);
}
/** Its first place belongs to the style sheet. A place that the person gave stays inside the board. It covers neither the menu bar nor the words for everybody. */
export function placeIt(node: HTMLElement): void {
  Object.assign(node.style, { left: '', top: '', right: '' });
  const kept = palettePlace(), [left, top] = kept ?? paletteRect(node);
  if (kept || top < (area().top ?? 0)) putPalette(node, [left, top, node.offsetWidth, node.offsetHeight]);
}
onShell((what) => { if (what === 'windows') drawPalette(); });
