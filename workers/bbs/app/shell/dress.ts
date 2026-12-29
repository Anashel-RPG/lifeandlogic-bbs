// follows: simple, quiet
// The colours: those that the operator gave to the board, and in the windows of a member's BBS, those of that BBS. The look and the icons stay the reader's own.
import type { Theme } from '../../src/shapes/home';
import { desk, homes, settings, tree } from '../kit/store';
import { onShell, S } from './state';

function put(node: HTMLElement, theme: Theme): void {
  if (theme === 'reader') delete node.dataset['dress']; else if (node.dataset['dress'] !== theme) node.dataset['dress'] = theme;
}
export function startDress(signal: AbortSignal): void {
  let last = '';
  function draw(): void {
    const own = settings().ownLook, board = own ? 'reader' : tree.get()?.dress?.theme ?? 'reader', all = new Map(own ? [] : homes().map((one) => [one.id, one.home?.theme ?? 'reader'] as const));
    const now = JSON.stringify([board, S.windows.map((o) => [o.key, all.get(o.given['id'] ?? '')])]);
    if (now === last) return;
    last = now;
    put(S.stage, board);
    for (const o of S.windows) put(o.frame, all.get(o.given['id'] ?? '') ?? 'reader');
  }
  onShell((what) => { if (what === 'windows') draw(); });
  tree.watch(draw, signal);
  desk.watch(draw, signal);
}
