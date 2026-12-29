// follows: simple
// The menu bar and its one shared menu: press, slide and release, or click, or the keys of an ARIA menubar. A command acts once, at the release.
import { h } from '../kit/dom';
import type { Place } from '../kit/types';
import { glyph } from '../kit/icons';
import { reachable } from '../kit/cell';
import { hello as helloCell, online } from '../kit/store';
import { canRun, isOn, run, useMenus } from './commands';
import { drawingOf, titleOf } from './frame';
import { lettersOn } from './letters';
import { isAlone, litOf, stepIn } from './rules';
import { S, frontOne, isMember, isStaff, ofNode, placeNow, onShell } from './state';
import { contextOf, KEYS, menusOf, ONLY_WHEN, WINDOW_MENU, type Menu } from './tables';
import { SAY, wordOf } from './words';

let bar: HTMLElement, menu: HTMLElement;
let owner: HTMLElement | null = null, menus: readonly Menu[] = [], at: Place | null = null;
/** Where the focus was before the menus took it. */
let before: HTMLElement | null = null;
let press: { id: number; heading: HTMLElement; toggle: boolean; changed: boolean } | null = null, pressedAt = -Infinity;

export const menuIsOpen = (): boolean => !menu.hidden;
const headings = (): HTMLElement[] => [...bar.querySelectorAll<HTMLElement>('[data-menu]')];
const rows = (): HTMLElement[] => [...menu.querySelectorAll<HTMLElement>('.cmd')];
/** One line is lit at a time. A mouse that moves gives it, and a key takes it back: the line that has the focus is lit when the mouse is on none. */
function light(hit: HTMLElement | null): void {
  for (const row of rows()) row.classList.toggle('over', row === hit);
  menu.classList.toggle('pointed', hit?.matches('.cmd') ?? false);
}
function rememberFocus(): void {
  const now = document.activeElement;
  if (now instanceof HTMLElement && now !== document.body && !bar.contains(now) && !menu.contains(now)) before = now;
}
function giveBack(): void { const to = before; before = null; if (to?.isConnected && !to.closest('[inert]')) to.focus({ preventScroll: true }); else frontOne()?.frame.focus({ preventScroll: true }); }

/** `to`: the heading that opened it, or the place where the person was. */
export function closeMenu(to: 'heading' | 'before' | 'nowhere' = 'nowhere'): void {
  if (menu.hidden) return;
  const was = owner, inside = menu.contains(document.activeElement);
  was?.setAttribute('aria-expanded', 'false');
  owner = null; press = null; at = null;
  menu.hidden = true;
  menu.classList.remove('sheet', 'drawer', 'pointed');
  menu.replaceChildren();
  nameBar();
  if (to === 'heading' && was?.isConnected) was.focus({ preventScroll: true }); else if (to === 'before' || inside) giveBack();
}
function rowOf(name: string, line: boolean, here: Place): HTMLElement {
  const can = canRun(name, here), on = isOn(name), key = lettersOn() ? KEYS[name] : undefined;
  return h('button', {
    type: 'button', class: `cmd${line ? ' separated' : ''}`, role: on === null ? 'menuitem' : 'menuitemcheckbox', tabindex: '-1', 'data-go': name,
    ...(on === null ? {} : { 'aria-checked': String(on) }), ...(can ? {} : { 'aria-disabled': 'true' }), ...(key ? { 'aria-keyshortcuts': key } : {}),
  }, h('span', {}, wordOf(name)), key ? h('span', { class: 'shortcut', 'aria-hidden': 'true' }, key) : null);
}
function rowsOf(names: readonly string[], here: Place): HTMLElement[] {
  let line = false;
  const made: HTMLElement[] = [];
  for (const name of names) { if (name === '-') { line = made.length > 0; continue; } if (ONLY_WHEN.has(name) && !canRun(name, here)) continue; made.push(rowOf(name, line, here)); line = false; }
  return made;
}
function show(label: string, names: readonly string[], left: number, top: number, by: HTMLElement | null, from: Element | null): void {
  owner?.setAttribute('aria-expanded', 'false');
  owner = by;
  by?.setAttribute('aria-expanded', 'true');
  at = placeNow(from);
  menu.classList.remove('sheet', 'pointed');
  menu.setAttribute('aria-label', label);
  menu.replaceChildren(...rowsOf(names, at));
  menu.hidden = false;
  put(left, top);
}
/** Under a heading the menu keeps its place and scrolls when it is long: over the bar, the release of the press would fall on a command. */
function put(left: number, top: number): void {
  const { clientWidth: width, clientHeight: height } = S.stage, room = owner ? height - top - 2 : height - 4;
  Object.assign(menu.style, { left: '0px', top: '0px', maxHeight: `${room}px`, overflowY: menu.scrollHeight > room ? 'auto' : '' });
  menu.scrollTop = 0;
  const x = Math.max(0, Math.min(left, width - menu.offsetWidth - 2)), y = owner ? top : Math.max(0, Math.min(top, height - menu.offsetHeight - 2));
  Object.assign(menu.style, { left: `${x}px`, top: `${y}px` });
}
function showHeading(heading: HTMLElement): void {
  rememberFocus();
  const one = menus.find((m) => m.name === heading.dataset['menu'])!;
  show(one.name, one.rows, heading.offsetLeft, bar.offsetTop + bar.offsetHeight - 1, heading, before);
}
/** A menu at a point of the board: the right button, a long press, or the control of a title in Early. */
export function showAt(label: string, names: readonly string[], left: number, top: number, from: Element | null, byKeys = false): void {
  closeMenu();
  rememberFocus();
  const box = S.stage.getBoundingClientRect();
  if (S.size === 'phone') { sheet(label, [{ name: label, rows: names }], from); return; }
  show(label, names, left - box.left, top - box.top, null, from);
  if (byKeys) rows()[0]?.focus({ preventScroll: true });
}
export function windowMenu(node: Element): void {
  const o = ofNode(node), box = o?.frame.getBoundingClientRect();
  if (o && box) showAt(SAY.windowMenu, WINDOW_MENU, box.left, box.top + 24, o.frame, document.activeElement === node);
}
/** On a phone, the menu of one thing rises from the bottom. All the menus come from the right, over the whole window, and the bar keeps the button that closes them. */
function sheet(label: string, groups: readonly Menu[], from: Element | null): void {
  at = placeNow(from);
  menu.setAttribute('aria-label', label);
  menu.classList.add('sheet');
  Object.assign(menu.style, { left: '', top: '', maxHeight: '', overflowY: 'auto' });
  const here = at;
  // The commands that act here come under their own name. The others are left out: a thumb should not pass sixty rows that do nothing.
  menu.replaceChildren(...groups.flatMap((g) => {
    const names = g.rows.filter((name) => name !== '-' && canRun(name, here));
    return names.length ? [h('div', { role: 'group', 'aria-label': g.name }, groups.length > 1 ? h('p', { class: 'cmd-group', 'aria-hidden': 'true' }, g.name) : null,
      ...names.map((name) => rowOf(name, false, here)))] : [];
  }));
  menu.hidden = false;
  menu.scrollTop = 0;
  rows()[0]?.focus({ preventScroll: true });
}

// ── The bar ──
/** The look, the size, the person and the board that the bar shows now. */
let shown = '';
/** Draws the bar for this look, this size and this person. The words of the model stay in the model's order. */
export function drawBar(): void {
  // Somebody who has no name yet, or who is suspended, is in too: their menu ends the session. A page without a session offers the sign-in.
  const board = helloCell.get()?.board.name ?? '', isIn = isMember() || Boolean(S.hello?.me?.session), next = [S.look, S.size, isIn, isStaff(), board].join('\n');
  // The board says again who is here after each message that is read. A menu that is open stays open, with the focus of the person.
  if (next === shown) { nameBar(); return; }
  shown = next;
  closeMenu();
  menus = menusOf(S.look, { member: isIn, staff: isStaff() });
  const held = document.activeElement instanceof HTMLElement && bar.contains(document.activeElement);
  if (S.size === 'phone') {
    bar.removeAttribute('role');
    bar.replaceChildren(h('button', { type: 'button', class: 'back', 'data-go': 'close' }, SAY.back),
      h('span', { class: 'own', hidden: true }, OWN.map((name) => h('button', { type: 'button', class: 'tool', 'aria-label': wordOf(name), 'data-go': name }, glyph(name, { place: 'toolbar' })))), h('b', {}, h('span', {})),
      h('button', { type: 'button', class: 'more', 'aria-haspopup': 'menu', 'aria-controls': 'menu', 'aria-expanded': 'false' }, SAY.menu));
  } else {
    bar.setAttribute('role', 'menubar');
    bar.replaceChildren(...menus.map((m, i) => h('button', { type: 'button', class: 'bare', role: 'menuitem', tabindex: i ? '-1' : '0', 'aria-haspopup': 'menu', 'aria-controls': 'menu',
      'aria-expanded': 'false', 'data-menu': m.name }, m.name)),
      h('small', {}, board));
    drawSign();
  }
  nameBar();
  if (held) (bar.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
}
/** The word « Offline », beside the name of the board. On a phone the same word is above the window. */
function drawSign(): void {
  const place = bar.querySelector('small'), old = place?.querySelector('.badge');
  if (!place || Boolean(old) === !reachable()) return;
  if (old) old.remove(); else place.prepend(h('span', { class: 'badge', data: { state: 'offline' } }, SAY.offline), ' ');
}
/** What the Desktop of a phone keeps of its tools, in the place of « Back ». The others are icons under them already. */
const OWN = ['profile', 'settings'];
/** On a phone the bar says which window is shown, with a word about it, and goes back when there is one behind. */
export function nameBar(): void {
  if (S.size !== 'phone') return;
  const o = frontOne(), b = bar.querySelector('b');
  if (!b) return;
  const all = menu.classList.contains('drawer'), drawing = o && !all ? drawingOf(o.kind) : null, brief = all ? '' : o?.frame.dataset['brief'];
  b.replaceChildren(...(drawing ? [glyph(drawing, { place: 'title' })] : []), h('span', {}, all ? SAY.menus : o ? titleOf(o) : '', brief ? h('small', {}, brief) : null));
  bar.querySelector<HTMLElement>('.more')!.textContent = all ? SAY.close : SAY.menu;
  bar.querySelector<HTMLElement>('.back')!.hidden = all || !o || o.kind === 'desktop' || o.kind === 'splash';
  bar.querySelector<HTMLElement>('.own')!.hidden = all || o?.kind !== 'desktop' || !isMember();
}
/** The key that goes to the menus from anywhere. */
export function toMenus(): void { rememberFocus(); if (S.size === 'phone') bar.querySelector<HTMLElement>('.more')?.focus();
  else (headings().find((n) => n.tabIndex === 0) ?? headings()[0])?.focus({ preventScroll: true }); }

function act(row: HTMLElement): void {
  const name = row.dataset['go']!, here = at;
  if (row.getAttribute('aria-disabled') === 'true') return;
  // The focus goes back first, so that a window that opens knows where the person came from.
  closeMenu('before');
  if (here) void run(name, here);
}
const hitOf = (e: { readonly clientX: number; readonly clientY: number }): HTMLElement | null =>
  document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-menu],#menu .cmd') ?? null;
/** Where the mouse is. A browser also says that it moved when the page changes under it. */
let mouse = { clientX: -1, clientY: -1 };
function slide(hit: HTMLElement | null): void {
  if (!hit?.matches('[data-menu]') || hit === owner) return;
  if (press) press.changed = true;
  showHeading(hit);
}

export function startMenus(barNode: HTMLElement, menuNode: HTMLElement): void {
  bar = barNode; menu = menuNode; shown = '';
  useMenus(toMenus);
  online.watch(drawSign, new AbortController().signal);
  // The Tab key brought the person here: Escape takes them back where they were.
  bar.addEventListener('focusin', (e) => { const was = e.relatedTarget; if (was instanceof HTMLElement && !bar.contains(was) && !menu.contains(was) && S.stage.contains(was)) before = was; });
  document.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    const target = e.target as Element, heading = target.closest<HTMLElement>('[data-menu]');
    if (heading && e.button === 0) {
      e.preventDefault(); // the focus and the chosen text stay where they are
      pressedAt = e.timeStamp;
      press = { id: e.pointerId, heading, toggle: owner === heading, changed: false };
      if (owner !== heading) showHeading(heading);
    } else if (menu.contains(target)) { if (e.pointerType === 'mouse') e.preventDefault(); } else if (!target.closest('.more')) closeMenu();
  }, true);
  document.addEventListener('pointermove', (e) => {
    const { clientX, clientY } = e, hovers = e.pointerType !== 'touch', still = hovers && clientX === mouse.clientX && clientY === mouse.clientY;
    if (hovers) mouse = { clientX, clientY };
    if (menu.hidden || still || (press && press.id !== e.pointerId) || !(press || hovers)) return;
    const hit = hitOf(e);
    if (owner) slide(hit);
    light(hit);
  });
  // The wheel moves the lines under a mouse that rests.
  menu.addEventListener('scroll', () => { if (menu.querySelector('.over')) light(hitOf(mouse)); });
  document.addEventListener('pointerup', (e) => {
    if (!press || press.id !== e.pointerId) return;
    const hit = hitOf(e), was = press;
    press = null;
    pressedAt = e.timeStamp;
    if (hit?.matches('#menu .cmd')) { if (hit.getAttribute('aria-disabled') === 'true') closeMenu('before'); else act(hit);
      } else if (!hit || (was.toggle && !was.changed && hit === was.heading)) closeMenu('before');
  });
  document.addEventListener('pointercancel', () => { if (press) closeMenu('before'); });
  window.addEventListener('blur', () => closeMenu('before'));
  bar.addEventListener('click', (e) => {
    const target = e.target as Element, heading = target.closest<HTMLElement>('[data-menu]'), more = target.closest<HTMLElement>('.more');
    // A press was already heard. What comes here alone is a key, or the tool of somebody who cannot press.
    if (heading && e.timeStamp - pressedAt > 700) { if (owner === heading) closeMenu('heading'); else { showHeading(heading); rows()[0]?.focus({ preventScroll: true }); } }
    if (more) {
      if (menuIsOpen()) { closeMenu('heading'); return; }
      rememberFocus();
      sheet(SAY.menus, menus, before);
      menu.classList.add('drawer');
      owner = more;
      more.setAttribute('aria-expanded', 'true');
      nameBar();
    }
  });
  menu.addEventListener('click', (e) => { e.stopPropagation(); const row = (e.target as Element).closest<HTMLElement>('.cmd'); if (row) act(row); });
  document.addEventListener('keydown', keyed, true);
  // A question that opens closes the menu: its keys would take the letters that are meant for the question.
  onShell((what) => { if (what === 'windows' && frontOne()?.screen.modal) closeMenu(); });
}

function keyed(e: KeyboardEvent): void {
  const target = e.target as Element, heading = target.closest<HTMLElement>('[data-menu]'), open = menuIsOpen();
  if ((!open && !heading) || isAlone(e.key)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) { closeMenu('before'); return; }
  if (e.key === 'Tab') { closeMenu('before'); return; }
  const list = rows(), names = list.map((row) => row.textContent ?? ''), tops = headings();
  const now = litOf(list.findIndex((row) => row.classList.contains('over')), list.indexOf(document.activeElement as HTMLElement));
  const taken = (): void => { e.preventDefault(); e.stopImmediatePropagation(); };
  // One Escape closes the menu, and the person is back where they were. On a phone that is the button of the menus.
  if (e.key === 'Escape') { taken(); if (open) closeMenu(owner?.matches('.more') ? 'heading' : 'before'); else giveBack(); return; }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && tops.length && (heading || owner)) {
    taken();
    const from = tops.indexOf((owner ?? heading)!), next = tops[(from + (e.key === 'ArrowLeft' ? -1 : 1) + tops.length) % tops.length]!;
    focusHeading(next);
    if (open) { showHeading(next); rows()[0]?.focus({ preventScroll: true }); }
    return;
  }
  if (e.key === 'Enter' || e.key === ' ') {
    taken();
    if (e.repeat) return;
    if (now >= 0) act(list[now]!); else if (heading) { if (!open) showHeading(heading); rows()[0]?.focus({ preventScroll: true }); }
    return;
  }
  if (!open) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { taken(); showHeading(heading!); rows().at(e.key === 'ArrowDown' ? 0 : -1)?.focus({ preventScroll: true }); return; }
    const to = stepIn(tops.map((n) => n.textContent ?? ''), tops.indexOf(heading!), e.key);
    if (to !== null) { taken(); focusHeading(tops[to]!); }
    return;
  }
  const to = stepIn(names, now, e.key);
  if (to !== null) { taken(); light(null); list[to]?.focus({ preventScroll: true }); }
}
function focusHeading(node: HTMLElement): void { for (const one of headings()) one.tabIndex = one === node ? 0 : -1; node.focus({ preventScroll: true }); }

/** The right button on the board. In Stripes, as in the model, a mouse leaves it to the browser. A finger has it in every look. */
export function contextAt(target: Element, x: number, y: number, byKeys: boolean): void {
  const item = target.closest<HTMLElement>('[data-item]');
  if (item) item.dispatchEvent(new CustomEvent('choose', { bubbles: true }));
  showAt(item ? item.textContent?.trim() || SAY.menus : SAY.menus, contextOf(item?.dataset['item'] ?? null, !!ofNode(target)), x, y, item ?? target, byKeys);
}
