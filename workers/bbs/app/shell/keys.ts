// follows: simple
// The clicks and the keys of the board. One place hears them, so an act runs once however it was asked.
import type { Look } from '../../src/shapes/base';
import { canRun, run } from './commands';
import { movingByKeys } from './drag';
import { lettersOn, typesIn } from './letters';
import { closeMenu, contextAt, menuIsOpen, windowMenu } from './menu';
import { opensAt } from './rules';
import { S, frontOne, ofNode, placeNow } from './state';
import { commandOfKey } from './tables';
import { openWindow } from './windows';

const HOLD = 500, OWN_MENU = 'input,textarea,select,a[href],video,audio,dialog,[contenteditable]:not([contenteditable=false])';
const doubles = (look: Look): string => (look === 'stripes' ? 'shade' : 'zoom');

export function startKeys(): void {
  const { stage } = S;
  /** After a long press, the finger that leaves is no click. */
  let swallow = 0;
  stage.addEventListener('click', (e) => {
    if (swallow > e.timeStamp) { e.preventDefault(); e.stopPropagation(); swallow = 0; }
  }, true);
  stage.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    const target = e.target as Element, act = target.closest<HTMLElement>('[data-go]');
    if (act) {
      if (act.matches(':disabled,[aria-disabled=true]')) return;
      const name = act.dataset['go']!;
      if (name === 'sys') windowMenu(act); else void run(name, placeNow(act));
      return;
    }
    const o = ofNode(target);
    if (o?.small) { void run('zoom', placeNow(o.frame)); return; }
    // A link of ours opens its window here. With a key held, the browser opens a tab as usual.
    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target || link.hasAttribute('download') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const to = new URL(link.href, location.href), known = to.origin === location.origin ? opensAt(to.pathname, to.hash) : null;
    if (known && S.screens.has(known.kind)) { e.preventDefault(); openWindow(known.kind, known.given, { from: link }); }
  });
  stage.addEventListener('dblclick', (e) => {
    const target = e.target as Element, title = target.closest('.title'), o = ofNode(target);
    if (title && o && !o.small && !target.closest('button')) void run(doubles(S.look), placeNow(o.frame));
  });

  // ── The right button and the long press ──
  let timer = 0, from: { x: number; y: number } | null = null;
  const stop = (): void => { clearTimeout(timer); from = null; };
  stage.addEventListener('contextmenu', (e) => {
    const target = e.target as Element, kind = (e as Partial<PointerEvent>).pointerType, touch = kind === 'touch' || from !== null, byKeys = !touch && e.button !== 2;
    if (target.closest('#menu,#menubar')) { e.preventDefault(); return; }
    if (target.closest(OWN_MENU)) return;
    e.preventDefault();
    if (touch) { if (menuIsOpen()) return; stop(); swallow = e.timeStamp + 900; }
    const box = target.getBoundingClientRect();
    contextAt(target, byKeys ? box.left + 12 : e.clientX, byKeys ? box.top + Math.min(24, box.height) : e.clientY, byKeys);
  });
  stage.addEventListener('pointerdown', (e) => {
    stop();
    const target = e.target as Element;
    if (e.pointerType !== 'touch' || !e.isPrimary || target.closest(`${OWN_MENU},#menu,#menubar,#palette,.title,.bottom i,.divider`)) return;
    from = { x: e.clientX, y: e.clientY };
    timer = window.setTimeout(() => { const at = from; stop(); if (!at || menuIsOpen()) return; swallow = performance.now() + 900; contextAt(target, at.x, at.y, false); }, HOLD);
  });
  stage.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) stop(); });
  stage.addEventListener('pointerup', stop);
  stage.addEventListener('pointercancel', stop);

  document.addEventListener('keydown', keyed);
}

const SENDS = /^(?:text|search|email|url|tel|number|date|time|checkbox|radio)$/;
function keyed(e: KeyboardEvent): void {
  const target = e.target as Element;
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || menuIsOpen() || movingByKeys() || target.closest('dialog')) return;
  if (e.key === 'Escape') {
    const top = frontOne();
    // The Desktop and the first page stay. A key never signs anybody out.
    if (!top || e.repeat || top.kind === 'desktop' || top.kind === 'splash') return;
    e.preventDefault();
    void run('close', placeNow(top.frame));
    return;
  }
  if (e.key === 'Enter') {
    if (!(target instanceof HTMLInputElement) || !SENDS.test(target.type) || e.repeat) return;
    // The list of people that is open under a field takes Enter for itself.
    if (target.getAttribute('role') === 'combobox' && target.getAttribute('aria-expanded') === 'true') return;
    const main = (target.closest('.form') ?? ofNode(target)?.frame)?.querySelector<HTMLButtonElement>('button.default');
    if (main && !main.disabled) { e.preventDefault(); main.click(); }
    return;
  }
  // A question is there, or on its way: a letter is meant for its field, and never for the board behind it.
  if (S.windows.some((o) => o.screen.modal)) return;
  if (e.key.length !== 1 || e.repeat || !lettersOn() || typesIn(target)) return;
  const name = commandOfKey(e.key), at = placeNow(target === document.body ? null : target);
  if (!name || !S.hello || !canRun(name, at)) return;
  e.preventDefault();
  closeMenu();
  void run(name, at);
}
