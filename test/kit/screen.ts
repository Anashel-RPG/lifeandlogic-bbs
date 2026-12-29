// follows: proof, place
// A small page for the tests that run without a browser: nodes, selectors, events that climb, and the focus. It has no sizes and draws nothing.
// Import it before any file of the page: some of them read `document` when they load. A selector that it cannot read stops the test.

type Hears = (act: Act) => void;
interface How { readonly capture?: boolean; readonly once?: boolean; readonly signal?: AbortSignal }
interface Heard { readonly kind: string; readonly fn: Hears; readonly first: boolean; readonly once: boolean }

/** What a person does, as the page hears it. `more`: the key, the point, the keys that are held. */
export class Act {
  readonly type: string;
  readonly timeStamp = performance.now();
  target: Ears | null = null;
  defaultPrevented = false;
  stopped = 0;
  constructor(type: string, more: object = {}) {
    this.type = type;
    Object.assign(this, { button: 0, detail: 1, isPrimary: true, pointerType: 'mouse', clientX: 0, clientY: 0, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false }, more);
  }
  preventDefault(): void { this.defaultPrevented = true; }
  stopPropagation(): void { this.stopped ||= 1; }
  stopImmediatePropagation(): void { this.stopped = 2; }
}

class Ears {
  #all: Heard[] = [];
  addEventListener(kind: string, fn: Hears, how: boolean | How = false): void {
    const rule: How = typeof how === 'boolean' ? { capture: how } : how, one: Heard = { kind, fn, first: rule.capture ?? false, once: rule.once ?? false };
    if (rule.signal?.aborted) return;
    this.#all.push(one);
    rule.signal?.addEventListener('abort', () => { this.#all = this.#all.filter((x) => x !== one); }, { once: true });
  }
  removeEventListener(kind: string, fn: Hears): void { this.#all = this.#all.filter((one) => one.kind !== kind || one.fn !== fn); }
  hear(act: Act, first: boolean): void {
    for (const one of [...this.#all]) {
      if (one.kind !== act.type || one.first !== first || act.stopped === 2 || !this.#all.includes(one)) continue;
      if (one.once) this.#all = this.#all.filter((x) => x !== one);
      one.fn.call(this, act);
    }
  }
  /** First down to the node, for those who asked to hear first, then up. */
  dispatchEvent(act: Act): boolean {
    const way: Ears[] = [this];
    act.target = this;
    if (this instanceof Knot) for (let at = this.parentNode; at; at = at.parentNode) way.push(at);
    if (way.at(-1) === root) way.push(paper, glass);
    for (const [first, ears] of [[true, [...way].reverse()], [false, way]] as const) for (const ear of ears) { if (act.stopped) return !act.defaultPrevented; ear.hear(act, first); }
    return !act.defaultPrevented;
  }
}

class Knot extends Ears {
  childNodes: Knot[] = [];
  parentNode: Tag | null = null;
  get parentElement(): Tag | null { return this.parentNode; }
  get isConnected(): boolean { return (this as unknown) === root || (this.parentNode?.isConnected ?? false); }
  get nextSibling(): Knot | null { const all = this.parentNode?.childNodes ?? []; return all[all.indexOf(this) + 1] ?? null; }
  get previousSibling(): Knot | null { const all = this.parentNode?.childNodes ?? []; return all[all.indexOf(this) - 1] ?? null; }
  get textContent(): string { return this.childNodes.map((kid) => kid.textContent).join(''); }
  set textContent(text: string) { this.replaceChildren(...(text ? [text] : [])); }
  contains(node: Knot | null): boolean { for (let at = node; at; at = at.parentNode) if (at === this) return true; return false; }
  remove(): void { const all = this.parentNode?.childNodes; if (all) all.splice(all.indexOf(this), 1); this.parentNode = null; }
  insertBefore(kid: Knot, next: Knot | null): Knot {
    kid.remove();
    this.childNodes.splice(next ? this.childNodes.indexOf(next) : this.childNodes.length, 0, kid);
    kid.parentNode = this as unknown as Tag;
    return kid;
  }
  #put(kids: readonly (Knot | string)[], next: Knot | null): void { for (const kid of kids) this.insertBefore(typeof kid === 'string' ? new Words(kid) : kid, next); }
  appendChild(kid: Knot): Knot { return this.insertBefore(kid, null); }
  append(...kids: readonly (Knot | string)[]): void { this.#put(kids, null); }
  prepend(...kids: readonly (Knot | string)[]): void { this.#put(kids, this.childNodes[0] ?? null); }
  replaceChildren(...kids: readonly (Knot | string)[]): void { for (const old of [...this.childNodes]) old.remove(); this.#put(kids, null); }
  before(...kids: readonly (Knot | string)[]): void { const up = this.parentNode; if (up) up.#put(kids, this); }
  after(...kids: readonly (Knot | string)[]): void { const up = this.parentNode; if (up) up.#put(kids, this.nextSibling); }
  replaceWith(...kids: readonly (Knot | string)[]): void { this.before(...kids); this.remove(); }
}
class Words extends Knot {
  data: string;
  constructor(data: string) { super(); this.data = data; }
  override get textContent(): string { return this.data; }
  override set textContent(text: string) { this.data = text; }
  isEqualNode(other: Knot): boolean { return other instanceof Words && other.data === this.data; }
  cloneNode(): Words { return new Words(this.data); }
}

// ── Selectors ──
/** The text cut at some signs, and never inside [] or (). Each part comes with the sign before it. */
function cut(text: string, signs: RegExp): [sign: string, part: string][] {
  const out: [string, string][] = [];
  let deep = 0, sign = '', part = '';
  for (const c of text.trim()) {
    deep += '[('.includes(c) ? 1 : '])'.includes(c) ? -1 : 0;
    if (deep || !signs.test(c)) { part += c; continue; }
    if (part) { out.push([sign, part]); part = ''; sign = ' '; }
    if (c.trim()) sign = c;
  }
  if (part) out.push([sign, part]);
  return out;
}
const STEPS = /[\s>+~]/, PART = /([.#]?)([\w-]+|\*)|\[([\w-]+)(?:([*^$~]?)=(["']?)(.*?)\5)?\]|:([\w-]+)(?:\(((?:[^()]|\([^()]*\))*)\))?/g;
const HOLDS: Readonly<Record<string, (has: string, value: string) => boolean>> = {
  '': (has, value) => has === value, '*': (has, value) => has.includes(value), '^': (has, value) => has.startsWith(value), $: (has, value) => has.endsWith(value),
  '~': (has, value) => has.split(/\s+/).includes(value),
};
function pseudo(node: Tag, name: string, inside: string, scope: Tag | null): boolean {
  if (name === 'scope') return node === scope;
  if (name === 'not') return !fits(node, inside, scope);
  if (name === 'is' || name === 'where') return fits(node, inside, scope);
  if (name === 'disabled') return node.disabled;
  if (name === 'checked') return node.checked;
  if (name === 'focus-visible') return false; // nothing is drawn here: what shows around the focus is tried in a real browser
  if (name === 'has') {
    const [[sign, part] = ['', '']] = cut(inside, STEPS), near = sign === '+' ? [node.nextElementSibling] : sign === '>' ? node.children : node.querySelectorAll('*');
    return near.some((one) => one !== null && fits(one, part, node));
  }
  throw new Error(`the small page does not know « :${name} »`);
}
function plain(node: Tag, part: string, scope: Tag | null): boolean {
  let read = 0;
  for (const [all, kind, name = '', key, sign = '', , value, says, inside = ''] of part.matchAll(PART)) {
    read += all.length;
    if (key !== undefined) { const has = node.getAttribute(key); if (has === null || (value !== undefined && !HOLDS[sign]!(has, value))) return false; continue; }
    if (says !== undefined) { if (!pseudo(node, says, inside, scope)) return false; continue; }
    if (kind === '.' ? !node.classList.contains(name) : kind === '#' ? node.id !== name : name !== '*' && node.localName !== name) return false;
  }
  if (read !== part.length) throw new Error(`the small page cannot read « ${part} »`);
  return true;
}
function reaches(node: Tag | null, way: readonly (readonly [string, string])[], i: number, scope: Tag | null): boolean {
  if (!node || !plain(node, way[i]![1], scope)) return false;
  if (i === 0) return true;
  const sign = way[i]![0], next = (at: Tag): Tag | null => (/[+~]/.test(sign) ? at.previousElementSibling : at.parentElement);
  for (let at = next(node); at; at = next(at)) { if (reaches(at, way, i - 1, scope)) return true; if (/[+>]/.test(sign)) return false; }
  return false;
}
const fits = (node: Tag, css: string, scope: Tag | null): boolean => cut(css, /,/).some(([, one]) => { const way = cut(one, STEPS); return reaches(node, way, way.length - 1, scope); });

// ── What a node carries ──
const dashed = (name: string): string => (name.startsWith('--') ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
function styleOf(all: Map<string, string>): object {
  const put = (name: string, value: string): void => { if (value === '') all.delete(dashed(name)); else all.set(dashed(name), value); }, say = (name: string): string => all.get(dashed(name)) ?? '';
  const own: Readonly<Record<string, unknown>> = { setProperty: put, removeProperty: (name: string) => put(name, ''), getPropertyValue: say };
  return new Proxy(own, {
    get: (_, name: string) => (name === 'cssText' ? [...all].map(([k, v]) => `${k}:${v}`).join(';') : own[name] ?? say(name)),
    set(_, name: string, value: unknown) {
      if (name !== 'cssText') { put(name, String(value)); return true; }
      all.clear();
      for (const one of String(value).split(';').filter(Boolean)) put(one.slice(0, one.indexOf(':')).trim(), one.slice(one.indexOf(':') + 1).trim());
      return true;
    },
  });
}
const dataOf = (node: Tag): Record<string, string | undefined> => new Proxy({}, {
  get: (_, name: string) => node.getAttribute(`data-${dashed(name)}`) ?? undefined,
  has: (_, name: string) => node.hasAttribute(`data-${dashed(name)}`),
  set(_, name: string, value: unknown) { node.setAttribute(`data-${dashed(name)}`, String(value)); return true; },
  deleteProperty(_, name: string) { node.removeAttribute(`data-${dashed(name)}`); return true; },
});
class Classes {
  readonly #node: Tag;
  constructor(node: Tag) { this.#node = node; }
  get #all(): string[] { return this.#node.className.split(/\s+/).filter(Boolean); }
  contains(name: string): boolean { return this.#all.includes(name); }
  toggle(name: string, yes = !this.contains(name)): boolean { this.#node.className = [...this.#all.filter((one) => one !== name), ...(yes ? [name] : [])].join(' '); return yes; }
  add(...names: string[]): void { for (const name of names) this.toggle(name, true); }
  remove(...names: string[]): void { for (const name of names) this.toggle(name, false); }
  replace(old: string, name: string): boolean { if (!this.contains(old)) return false; this.remove(old); this.add(name); return true; }
}

const NOWHERE = { left: 0, top: 0, right: 0, bottom: 0, x: 0, y: 0, width: 0, height: 0 }, FOCUS = /^(?:button|input|select|textarea)$/;
/** The one that has the focus. A node that is hidden, taken away or out of reach loses it, as in a browser. */
let held: Tag | null = null;
const takes = (node: Tag): boolean => node.isConnected && !node.disabled && !node.closest('[inert],[hidden]')
  && (node.hasAttribute('tabindex') || FOCUS.test(node.localName) || (node.localName === 'a' && node.hasAttribute('href')));

class Tag extends Knot {
  readonly localName: string;
  readonly classList = new Classes(this);
  readonly dataset = dataOf(this);
  readonly #names = new Map<string, string>();
  readonly #looks = new Map<string, string>();
  readonly style = styleOf(this.#looks) as { cssText: string };
  checked = false; complete = true; scrollTop = 0; scrollLeft = 0; selectionStart = 0; selectionEnd = 0;
  readonly offsetWidth = 0; readonly offsetHeight = 0; readonly offsetLeft = 0; readonly offsetTop = 0;
  readonly clientWidth = 0; readonly clientHeight = 0; readonly scrollWidth = 0; readonly scrollHeight = 0;
  #value: string | null = null;
  constructor(name: string) { super(); this.localName = name; }
  get tagName(): string { return this.localName.toUpperCase(); }
  getAttribute(name: string): string | null { return name === 'style' ? this.style.cssText || null : this.#names.get(name) ?? null; }
  hasAttribute(name: string): boolean { return this.getAttribute(name) !== null; }
  setAttribute(name: string, value: string): void { if (name === 'style') this.style.cssText = value; else this.#names.set(name, value); }
  removeAttribute(name: string): void { if (name === 'style') this.#looks.clear(); else this.#names.delete(name); }
  get className(): string { return this.getAttribute('class') ?? ''; }
  set className(text: string) { this.setAttribute('class', text); }
  get value(): string { return this.#value ?? this.getAttribute('value') ?? ''; }
  set value(text: string) { this.#value = text; }
  get tabIndex(): number { return Number(this.getAttribute('tabindex') ?? (FOCUS.test(this.localName) || this.localName === 'a' ? 0 : -1)); }
  set tabIndex(n: number) { this.setAttribute('tabindex', String(n)); }
  get children(): Tag[] { return this.childNodes.filter((kid) => kid instanceof Tag); }
  get firstChild(): Knot | null { return this.childNodes[0] ?? null; }
  get firstElementChild(): Tag | null { return this.children[0] ?? null; }
  get lastElementChild(): Tag | null { return this.children.at(-1) ?? null; }
  get childElementCount(): number { return this.children.length; }
  hasChildNodes(): boolean { return this.childNodes.length > 0; }
  get nextElementSibling(): Tag | null { const all = this.parentNode?.children ?? []; return all[all.indexOf(this) + 1] ?? null; }
  get previousElementSibling(): Tag | null { const all = this.parentNode?.children ?? []; return all[all.indexOf(this) - 1] ?? null; }
  matches(css: string): boolean { return fits(this, css, this); }
  closest(css: string): Tag | null { for (let at: Tag | null = this; at; at = at.parentNode) if (at.matches(css)) return at; return null; }
  querySelectorAll(css: string): Tag[] { return this.children.flatMap((kid) => [...(fits(kid, css, this) ? [kid] : []), ...kid.#under(css, this)]); }
  #under(css: string, scope: Tag): Tag[] { return this.children.flatMap((kid) => [...(fits(kid, css, scope) ? [kid] : []), ...kid.#under(css, scope)]); }
  querySelector(css: string): Tag | null { return this.querySelectorAll(css)[0] ?? null; }
  isEqualNode(other: Knot): boolean {
    if (!(other instanceof Tag) || other.localName !== this.localName || other.style.cssText !== this.style.cssText || other.#names.size !== this.#names.size) return false;
    if ([...this.#names].some(([name, value]) => other.#names.get(name) !== value) || other.childNodes.length !== this.childNodes.length) return false;
    return this.childNodes.every((kid, i) => (kid as Tag | Words).isEqualNode(other.childNodes[i]!));
  }
  cloneNode(deep = false): Tag {
    const copy = make(this.localName);
    for (const [name, value] of this.#names) copy.#names.set(name, value);
    copy.style.cssText = this.style.cssText;
    if (deep) copy.append(...this.childNodes.map((kid) => (kid as Tag | Words).cloneNode(true)));
    return copy;
  }
  focus(): void {
    const was = paper.activeElement;
    if (was === this || !takes(this)) return;
    was.dispatchEvent(new Act('focusout', { relatedTarget: this }));
    held = this;
    this.dispatchEvent(new Act('focusin', { relatedTarget: was }));
  }
  click(): void { if (!this.disabled) this.dispatchEvent(new Act('click')); }
  getBoundingClientRect(): typeof NOWHERE { return NOWHERE; }
  getClientRects(): readonly (typeof NOWHERE)[] { return this.isConnected && !this.closest('[hidden]') ? [NOWHERE] : []; }
  scrollTo(): void { /* nothing scrolls here */ }
  scrollIntoView(): void { /* nothing scrolls here */ }
  decode(): Promise<void> { return Promise.resolve(); }
  select(): void { this.selectionEnd = this.value.length; }
}
interface Tag { id: string; type: string; name: string; title: string; src: string; alt: string; href: string; hidden: boolean; disabled: boolean; inert: boolean; required: boolean }
for (const name of ['id', 'type', 'name', 'title', 'src', 'alt', 'href']) {
  Object.defineProperty(Tag.prototype, name, { get(this: Tag) { return this.getAttribute(name) ?? ''; }, set(this: Tag, text: string) { this.setAttribute(name, text); } });
}
for (const name of ['hidden', 'disabled', 'inert', 'required']) {
  const set = function (this: Tag, yes: boolean): void { if (yes) this.setAttribute(name, ''); else this.removeAttribute(name); };
  Object.defineProperty(Tag.prototype, name, { get(this: Tag) { return this.hasAttribute(name); }, set });
}
class Entry extends Tag { constructor() { super('input'); this.setAttribute('type', 'text'); } }
class Lines extends Tag { constructor() { super('textarea'); } }
class Choice extends Tag { constructor() { super('select'); } }
class Press extends Tag { constructor() { super('button'); } }
class Link extends Tag { constructor() { super('a'); } }
class Picture extends Tag { constructor() { super('img'); } }
const KINDS: Readonly<Record<string, new () => Tag>> = { input: Entry, textarea: Lines, select: Choice, button: Press, a: Link, img: Picture };
const make = (name: string): Tag => { const kind = KINDS[name]; return kind ? new kind() : new Tag(name); };

// ── The page and its window ──
const root: Tag = make('html'), body = make('body');
/** What the mouse is on. It stays there after a press, until the next one. */
let under: Tag | null = null;
class Paper extends Ears {
  readonly documentElement = root; readonly body = body; readonly fonts = { ready: Promise.resolve() }; readonly visibilityState = 'visible';
  title = '';
  get activeElement(): Tag { return held && takes(held) ? held : body; }
  createElement(name: string): Tag { return make(name); }
  createTextNode(text: string): Words { return new Words(text); }
  getElementById(id: string): Tag | null { return root.querySelector(`#${id}`); }
  querySelector(css: string): Tag | null { return root.querySelector(css); }
  querySelectorAll(css: string): Tag[] { return root.querySelectorAll(css); }
  elementFromPoint(): Tag | null { return under; }
}
class Glass extends Ears {
  innerWidth = 1280; innerHeight = 800;
  readonly visualViewport = null;
  readonly setTimeout = (fn: () => void, ms?: number): unknown => setTimeout(fn, ms);
}
const paper = new Paper(), glass = new Glass();
root.append(make('head'), body);

class Box {
  readonly #all = new Map<string, string>();
  getItem(name: string): string | null { return this.#all.get(name) ?? null; }
  setItem(name: string, text: string): void { this.#all.set(name, text); }
  removeItem(name: string): void { this.#all.delete(name); }
}
/** Nothing changes behind the back of the page, so an observer has nothing to say. A line to the board never opens. */
class Eye { observe(): void { /* nothing to see */ } unobserve(): void { /* nothing to see */ } disconnect(): void { /* nothing to see */ } }
/** Nothing here has a size of its own. The hand of a test gives one with `sized`, and those who watch that node hear it. */
const rulers = new Set<Ruler>();
class Ruler {
  readonly #sees = new Set<unknown>();
  readonly #tell: () => void;
  constructor(tell: () => void) { this.#tell = tell; rulers.add(this); }
  observe(node: unknown): void { this.#sees.add(node); }
  unobserve(node: unknown): void { this.#sees.delete(node); }
  disconnect(): void { this.#sees.clear(); }
  heard(node: unknown): void { if (this.#sees.has(node)) this.#tell(); }
}
class Line extends Ears { readonly readyState = 0; close(): void { /* it never opened */ } send(): void { /* it never opened */ } }
const matchMedia = (media: string): object => Object.assign(new Ears(), { media, matches: false });
const given = {
  document: paper, window: glass, Node: Knot, Element: Tag, HTMLElement: Tag, HTMLInputElement: Entry, HTMLTextAreaElement: Lines, HTMLSelectElement: Choice, HTMLButtonElement: Press,
  HTMLAnchorElement: Link, HTMLImageElement: Picture, Image: Picture, localStorage: new Box(), sessionStorage: new Box(), location: new URL('https://board.example/'), matchMedia,
  history: { replaceState(): void { /* the address stays */ } }, ResizeObserver: Ruler, MutationObserver: Eye, IntersectionObserver: Eye, WebSocket: Line, getSelection: () => null,
  getComputedStyle: (node: Tag) => node.style, requestAnimationFrame: (fn: (now: number) => void) => setTimeout(() => fn(performance.now())),
};
for (const [name, value] of Object.entries(given)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

// ── The hand of a person ──
/** One key where the focus is. A key that nobody keeps presses the button that has the focus. */
export function key(name: string, more: object = {}): Act {
  const at = paper.activeElement, act = new Act('keydown', { key: name, ...more });
  if (at.dispatchEvent(act) && (name === 'Enter' || name === ' ') && /^(?:button|a)$/.test(at.localName)) at.click();
  return act;
}
/** One press of the mouse on the one node that fits. The focus goes there, as in a browser. */
export function press(css: string): void {
  const all = root.querySelectorAll(css), node = all[0];
  if (all.length !== 1 || !node) throw new Error(`« ${css} » is on the page ${all.length} times`);
  under = node;
  if (node.dispatchEvent(new Act('pointerdown'))) node.focus();
  node.dispatchEvent(new Act('pointerup'));
  node.click();
}
/** A new size for one node, as when the keyboard of a phone opens. */
export function sized(node: Element, to: { readonly clientHeight?: number; readonly scrollHeight?: number }): void {
  Object.assign(node, to);
  for (const one of rulers) one.heard(node);
}
/** A person scrolls one node to this height. */
export function scrolled(node: Element, top: number): void { node.scrollTop = top; (node as unknown as Tag).dispatchEvent(new Act('scroll')); }
/** The board that the page asks: an answer for each door, by its method and its path. A question that has none is refused, and `asked` holds them all. */
export function board(doors: Readonly<Record<string, (body: unknown, query: URLSearchParams) => unknown>>): { readonly asked: string[] } {
  const asked: string[] = [];
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: (path: string, init: RequestInit = {}) => {
    const { pathname, searchParams } = new URL(path, 'https://board.example'), door = `${init.method ?? 'GET'} ${pathname}`, answer = doors[door];
    asked.push(door);
    return Promise.resolve(answer ? Response.json(answer(typeof init.body === 'string' ? JSON.parse(init.body) : null, searchParams)) : Response.json({ error: 'NOT_FOUND' }, { status: 404 }));
  } });
  return { asked };
}
/** What waits for a moment is done after this. */
export const moment = (ms = 0): Promise<void> => new Promise((go) => { setTimeout(go, ms); });
