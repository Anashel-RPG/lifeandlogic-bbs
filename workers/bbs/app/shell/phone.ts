// follows: simple
// The size of the screen: wide, tablet or phone, and what the keyboard of a phone leaves.
import { settings } from '../kit/store';
import { turnTo } from './layout';
import { closeMenu, drawBar } from './menu';
import { drawPalette } from './palette';
import { sizeOf } from './rules';
import { S } from './state';
import { putAll, putSplit, ranks } from './windows';

export function measure(): void {
  const next = sizeOf({ width: window.innerWidth, height: window.innerHeight });
  if (next !== S.size) {
    turnTo(() => { S.size = next; S.stage.dataset['size'] = next; });
    drawBar();
    drawPalette();
    ranks();
    if (next === 'phone') for (const o of S.windows) Object.assign(o.frame.style, { left: '', top: '', width: '', height: '' });
  }
  putAll();
  for (const o of S.windows) putSplit(o);
}
/** The height that the keyboard leaves. Send stays above it, and the field that has the focus stays in view. */
function seen(): void {
  const view = window.visualViewport;
  if (!view || S.size !== 'phone' || view.scale > 1.05) { S.stage.style.removeProperty('--vv'); S.stage.style.transform = ''; delete S.stage.dataset['typing']; return; }
  S.stage.style.setProperty('--vv', `${Math.round(view.height)}px`);
  // A keyboard takes a quarter of the screen at least. The bars of a browser take less.
  S.stage.toggleAttribute('data-typing', view.height < 0.75 * document.documentElement.clientHeight);
  S.stage.style.transform = view.offsetTop > 1 ? `translateY(${Math.round(view.offsetTop)}px)` : '';
  const field = document.activeElement;
  if (field instanceof HTMLElement && field.matches('input,textarea,select')) requestAnimationFrame(() => field.scrollIntoView({ block: 'nearest' }));
}
/** The size of the text that a person reads and writes, from the settings. */
export function readSize(): void {
  const size = settings().textSize;
  if (size && size !== 100) S.stage.style.setProperty('--read', `${Math.round((S.size === 'phone' ? 16 : 13) * size) / 100}px`); else S.stage.style.removeProperty('--read');
}
export function startSizes(): void {
  let frame = 0;
  window.addEventListener('resize', () => { if (frame) return; frame = requestAnimationFrame(() => { frame = 0; closeMenu(); measure(); seen(); readSize(); }); });
  window.visualViewport?.addEventListener('resize', seen);
  window.visualViewport?.addEventListener('scroll', seen);
  seen();
}
