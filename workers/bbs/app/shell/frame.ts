// follows: simple
// The frame of a window as the model draws it: section.window > .title, .content, .bottom. A look changes the controls of the title and no other node.
import type { Look } from '../../src/shapes/base';
import { h } from '../kit/dom';
import { glyph } from '../kit/icons';
import { isFixed, type Open } from './state';
import { SAY } from './words';

/** The drawing beside the title in Stripes. A window that is not here shows a document. */
const DRAWINGS: Readonly<Record<string, string>> = {
  guide: 'book',
  desktop: 'desktop', mail: 'mail', folder: 'folder', read: 'message', post: 'message', access: 'permissions', 'new-folder': 'new-folder', move: 'folder', compose: 'compose', board: 'board',
    conf: 'board', about: 'summary', 'new-conference': 'board', 'new-announcement': 'news', news: 'news', directory: 'address', person: 'user',
  blocked: 'users', chat: 'chat', room: 'chat', invite: 'online', invited: 'invite', files: 'files', picture: 'image',
    movie: 'video', sound: 'audio', text: 'text', search: 'search', results: 'search', history: 'time',
  session: 'time', calendar: 'calendar', date: 'event', offline: 'offline', settings: 'settings', icons: 'icon-chooser', profile: 'profile', help: 'help', sent: 'magic-email', console: 'tools', telemetry: 'monitor',
    members: 'users', log: 'log', 'new-room': 'channel', export: 'export', leave: 'door', receipt: 'receipt', notice: 'notice',
  community: 'network', home: 'desktop', 'home-new': 'desktop', 'home-edit': 'desktop', 'board-edit': 'desktop', 'pick-icon': 'icon-chooser', report: 'priority', reports: 'priority', case: 'priority', reason: 'question', suspended: 'locked',
};
/** The model gives them no drawing. */
const BARE = new Set(['splash', 'login', 'join']);

/** The drawing of a window, for the phone's bar too. Null: the model gives it none. */
export const drawingOf = (kind: string): string | null => (BARE.has(kind) ? null : DRAWINGS[kind] ?? 'document');

const control = (go: string, name: string, sign: string): HTMLElement => h('button', { type: 'button', class: 'titlebutton', 'data-go': go, 'aria-label': name }, sign);

export interface Frame { readonly frame: HTMLElement; readonly body: HTMLElement; readonly heading: HTMLElement }
export function makeFrame(key: string, kind: string, extra: string | undefined, modal: boolean, fixed: boolean): Frame {
  const body = h('div', { class: 'content' }), heading = h('b', {}, h('span', {}));
  const frame = h('section', { id: `w-${key}`, class: ['window', extra].filter(Boolean).join(' '), 'data-win': kind, tabindex: '-1', ...(modal ? { role: 'dialog', 'aria-modal': 'true' } : {}) },
    h('div', { class: 'title' }, heading), body, h('div', { class: 'bottom' }, h('span', {}), fixed ? null : h('i', { 'aria-hidden': 'true' })));
  return { frame, body, heading };
}

/** The controls of one look. Called when the window opens, when the look changes, and when a control changes its name. */
export function dress(o: Pick<Open, 'frame' | 'heading' | 'kind' | 'screen' | 'zoomed' | 'small' | 'shaded' | 'card'>, look: Look): void {
  const bar = o.heading.parentElement!, held = document.activeElement?.closest<HTMLElement>('.titlebutton'), again = held && bar.contains(held) ? held.dataset['go'] : null;
  o.frame.classList.toggle('as-card', o.card !== null);
  const fixed = isFixed(o), big = o.zoomed || o.small ? SAY.back1 : look === 'stripes' ? SAY.zoom : SAY.maximize;
  const zoom = fixed ? [] : [control('zoom', big, look === 'stripes' ? '' : look === 'early' ? '▲' : '□')], min = (sign: string) => (fixed || o.small ? [] : [control('min', SAY.minimize, sign)]);
  const left = look === 'stripes' ? [control('close', SAY.close, '')] : look === 'early' ? [control('sys', SAY.windowMenu, '−')] : [];
  const right = look === 'stripes' ? [...zoom, ...(fixed ? [] : [control('shade', o.shaded ? SAY.expand : SAY.collapse, '')])] : look === 'early' ? [...min('▼'), ...zoom] : [...min('_'), ...zoom,
    control('close', SAY.close, '×')];
  for (const old of [...bar.children]) if (old !== o.heading) old.remove();
  o.heading.before(...left);
  o.heading.after(...right);
  o.heading.querySelector('.glyph')?.remove();
  const drawing = drawingOf(o.kind);
  if (look === 'stripes' && drawing) o.heading.prepend(glyph(drawing, { place: 'title' }));
  if (again) bar.querySelector<HTMLElement>(`[data-go="${again}"]`)?.focus({ preventScroll: true });
}
export function writeTitle(o: { readonly frame: HTMLElement; readonly heading: HTMLElement }, text: string): void {
  o.heading.querySelector(':scope > span')!.textContent = text;
  o.frame.setAttribute('aria-label', text);
}
export const titleOf = (o: { readonly frame: HTMLElement }): string => o.frame.getAttribute('aria-label') ?? '';
/** The line of the window that says what happens. Absent when there is nothing to say. */
export function writeStatus(o: { readonly frame: HTMLElement; readonly body: HTMLElement }, text: string): void {
  let line = o.frame.querySelector<HTMLElement>(':scope > .status');
  if (!text) { line?.remove(); return; }
  if (!line) { line = h('div', { class: 'status', role: 'status' }); o.body.after(line); }
  if (line.textContent !== text) line.textContent = text;
}
export const placed = (node: HTMLElement, [left, top, width, height]: readonly [number, number, number, number]): void => {
  Object.assign(node.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
};
