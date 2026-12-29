// follows: simple, edge
// Nodes made one by one. No text ever becomes markup, so a post that holds code is shown as it was written.

export type Kid = Node | string | number | null | undefined | false | readonly Kid[];
type Listeners = { readonly [K in keyof HTMLElementEventMap]?: (e: HTMLElementEventMap[K]) => void };
export interface Props {
  readonly class?: string;
  readonly data?: Readonly<Record<string, string | number | null | undefined>>;
  readonly style?: Readonly<Record<string, string>>;
  readonly on?: Listeners;
  readonly [name: string]: unknown;
}

const LIVE = new Set(['value', 'checked', 'selected', 'disabled', 'muted', 'indeterminate']), NEVER = /^(?:on.|innerhtml$|outerhtml$|srcdoc$)/i, ADDRESS = new Set(['href', 'src', 'action',
  'formaction', 'poster']);
/** An address that a member wrote may name a program. Only pages, files and letters open. */
const opens = (address: string): boolean => { try { return ['http:', 'https:', 'blob:', 'mailto:'].includes(new URL(address, 'https://here.invalid').protocol); } catch { return false; } };

function put(node: HTMLElement, name: string, value: unknown): void {
  if (NEVER.test(name)) throw new Error(`« ${name} » would write markup or code in the page`);
  if (LIVE.has(name)) { if (value !== undefined && value !== null) (node as unknown as Record<string, unknown>)[name] = value; return; }
  if (value === undefined || value === null || (value === false && !name.startsWith('aria-'))) return;
  if (ADDRESS.has(name) && !opens(String(value))) return;
  node.setAttribute(name, value === true && !name.startsWith('aria-') ? '' : String(value));
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: readonly Kid[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag), { class: name, data, style, on: heard, ...rest } = props ?? {};
  if (name) node.className = name;
  for (const [key, value] of Object.entries(data ?? {})) if (value !== undefined && value !== null) node.dataset[key] = String(value);
  // The children first: the value of a choice needs its options.
  add(node, children);
  for (const [key, value] of Object.entries(rest)) put(node, key, value);
  for (const [key, value] of Object.entries(style ?? {})) node.style.setProperty(key.startsWith('--') ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), value);
  for (const [event, fn] of Object.entries(heard ?? {})) node.addEventListener(event, fn as EventListener);
  return node;
}
export function add(node: Node, kids: readonly Kid[]): void {
  for (const kid of kids) {
    if (kid === null || kid === undefined || kid === false) continue;
    if (Array.isArray(kid)) add(node, kid as readonly Kid[]);
    else node.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
}

/** The last press: Safari calls the click of a finger a mouse, and gives it the number of the press that made it. An older one gives the click no number at all. */
let press: { readonly pointerId: number; readonly pointerType: string } | null = null;
document.addEventListener('pointerdown', (e) => { press = e; }, { capture: true });
/** Whether a finger made this click. */
export function byFinger(e: Event): boolean {
  const { pointerType, pointerId } = e as Partial<PointerEvent>;
  return pointerType === 'touch' || (press?.pointerType === 'touch' && (pointerId === undefined || pointerId === press.pointerId));
}

/** A listener that ends with the window. */
export function on<K extends keyof HTMLElementEventMap>(node: EventTarget, event: K, fn: (e: HTMLElementEventMap[K]) => void, signal: AbortSignal, how: AddEventListenerOptions = {}): void {
  node.addEventListener(event, fn as EventListener, { ...how, signal });
}

// ── A list drawn again ──
const itemOf = (node: Element): string => (node as HTMLElement).dataset.item ?? '';
/** What the person did to a row, and that a new drawing does not know. */
function carry(from: Element, to: Element): void {
  to.classList.toggle('selected', from.classList.contains('selected'));
  for (const name of ['aria-selected', 'tabindex']) { const was = from.getAttribute(name); if (was === null) to.removeAttribute(name); else to.setAttribute(name, was); }
}
function scrollerOf(node: HTMLElement): HTMLElement | null {
  for (let at: HTMLElement | null = node; at; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  return null;
}
/** The way from a row to a node inside it, so that the same button of the new row takes the focus. */
function wayTo(row: Element, inside: Element): number[] {
  const way: number[] = [];
  for (let at = inside; at !== row && at.parentElement; at = at.parentElement) way.unshift([...at.parentElement.children].indexOf(at));
  return way;
}

/** Draws the rows of a list again. The same key keeps its node when nothing changed in it. The focus, the choice and the scroll stay, and what somebody reads does not move. */
export function replace(list: HTMLElement, rows: readonly HTMLElement[], how: { readonly stick?: boolean; readonly key?: (row: Element) => string } = {}): void {
  const key = how.key ?? itemOf, before = [...list.children], olds = new Map(before.map((row) => [key(row), row] as const).filter(([k]) => k));
  const scroller = scrollerOf(list), top = scroller?.getBoundingClientRect().top ?? 0, active = document.activeElement;
  const low = scroller ? scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 8 : false;
  const held = active && active !== list && list.contains(active) ? before.find((row) => row.contains(active)) ?? null : null;
  const way = held && active ? wayTo(held, active) : [], place = held ? before.indexOf(held) : -1, name = held ? key(held) : '';
  // The browser's own help would add to ours.
  if (scroller && scroller.scrollTop > 0) scroller.style.setProperty('overflow-anchor', 'none');

  const next = rows.map((row) => {
    const old = olds.get(key(row));
    if (!old) return row;
    carry(old, row);
    return old.isEqualNode(row) ? old as HTMLElement : row;
  });
  const kept = new Set<Element>(next), names = new Set(next.map(key));
  const seen = scroller && scroller.scrollTop > 0 ? before.find((row) => row.getBoundingClientRect().bottom > top && names.has(key(row))) : undefined;
  const was = seen?.getBoundingClientRect().top ?? 0, seenName = seen ? key(seen) : '';
  for (const row of before) if (!kept.has(row)) row.remove();
  let at = list.firstChild;
  for (const row of next) { if (row === at) at = at.nextSibling; else list.insertBefore(row, at); }

  if (scroller && how.stick && low) scroller.scrollTop = scroller.scrollHeight;
  else if (scroller && seen) { const now = next.find((row) => key(row) === seenName); if (now) scroller.scrollTop += now.getBoundingClientRect().top - was; }
  if (!held || (active?.isConnected && document.activeElement === active)) return;
  const row = (name ? next.find((one) => key(one) === name) : undefined);
  let to: Element | undefined = row;
  for (const step of way) to = to?.children[step];
  const goes = (to ?? row ?? next[Math.min(place, next.length - 1)] ?? list) as HTMLElement;
  goes.focus({ preventScroll: true });
}

// ── What is read aloud ──
let news: string[] = [], soon = 0;
/** Written in `#say`. Two news of the same moment are read together, and the same words are read again. */
export function say(text: string): void {
  if (!text.trim()) return;
  if (!news.includes(text)) news.push(text);
  if (soon) return;
  const place = document.getElementById('say');
  if (place) place.textContent = '';
  soon = window.setTimeout(() => { if (place) place.textContent = news.join(' '); news = []; soon = 0; }, 120);
}
