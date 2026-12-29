// follows: simple, owner
// The files of a draft: a row for each one with how far it is, and the ways to add one. The files themselves go on in uploads.ts, whatever happens to the window.
import type { FileRef } from '../../src/shapes/base';
import { h, on, replace, say } from '../kit/dom';
import { open } from '../kit/port';
import { viewerOf } from '../mail/envelope';
import { givenOf } from './door';
import { heldBy } from './parts';
import { arrivedRow, goingRow } from './row';
import { again, begin, going, goingOf, goOn, stop } from './uploads';
import { UP } from './words';

/** What the browser's own choice of files shows. With these exact types, an iPhone gives its photos as JPEG. */
export const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp,text/plain,application/pdf,application/zip,audio/mpeg,audio/wav,video/mp4,.txt,.zip,.mp3,.wav,.mp4';
const hand = (): boolean => matchMedia('(max-width:699px),(pointer:coarse)').matches;

/** The buttons that take files: the browser's own choice and, on a phone, its camera. */
export function takers(take: (files: Iterable<File>) => void, signal: AbortSignal, label: string = UP.attach): { readonly nodes: readonly HTMLElement[]; pick(): void } {
  const choose = h('input', { type: 'file', multiple: true, accept: ACCEPT, name: 'file' }), camera = h('input', { type: 'file', accept: 'image/*', capture: 'environment', name: 'photo' });
  for (const one of [choose, camera]) on(one, 'change', () => { const files = [...one.files ?? []]; one.value = ''; if (files.length) take(files); }, signal);
  return { nodes: [h('label', { class: 'file-action' }, label, choose), hand() ? h('label', { class: 'file-action' }, UP.photo, camera) : null].filter((n) => n !== null), pick: () => choose.click() };
}

export interface Attaching {
  /** `ready` is false for a file of a saved draft that has not arrived yet. */
  readonly files: readonly (FileRef & { readonly ready?: boolean })[];
  /** At each file added, ready or removed. `ids` in their order, with those on their way. `waiting`: Send waits. */
  changed(ids: readonly string[], waiting: boolean): void;
  readonly signal: AbortSignal;
  /** Hides the bar of buttons on a wide screen, because the window has a button of its own there. */
  readonly quiet?: boolean;
}
export interface Attached {
  readonly node: HTMLElement;
  add(files: Iterable<File>): void;
  /** Opens the browser's own choice of files. Call it inside the press of a person. */
  pick(): void;
  /** For a draft that is discarded. */
  stop(): void;
}

export function attach({ files, changed, signal, quiet = false }: Attaching): Attached {
  const whole = new Map(files.filter((f) => f.ready !== false).map((f) => [f.id, f])), list = h('div', { role: 'list', 'aria-label': UP.list });
  let ids = files.map((f) => f.id), told = heldBy(ids, () => 'ready'), begun = false;
  const { nodes, pick } = takers((chosen) => add(chosen), signal), foot = h('div', { class: 'filefoot' }, h('span', { class: 'grow' }), nodes);
  const node = h('div', { class: 'files' }, list, foot);

  function draw(): void {
    replace(list, ids.flatMap((id) => { const one = goingOf(id), ref = whole.get(id); return one ? [goingRow(one)] : ref ? [arrivedRow(ref)] : []; }));
    list.hidden = !ids.length;
    foot.hidden = quiet && !hand();
    const now = heldBy(ids, (id) => (whole.has(id) ? 'ready' : goingOf(id)?.state ?? 'lost'));
    if (!begun || (now.waiting === told.waiting && now.ids.join() === told.ids.join())) return;
    told = now;
    changed(now.ids, now.waiting);
  }
  function add(chosen: Iterable<File>): void { const more = [...chosen].map(begin); ids = [...ids, ...more]; draw(); }
  function remove(id: string): void {
    const at = ids.indexOf(id), name = goingOf(id)?.name ?? whole.get(id)?.name ?? '';
    ids = ids.filter((one) => one !== id);
    whole.delete(id);
    // The draft hears it first, and saves itself without the file.
    draw();
    if (goingOf(id)) stop(id);
    say(UP.removed(name));
    const next = list.children[Math.min(at, list.children.length - 1)]?.querySelector<HTMLElement>('button:last-of-type');
    (next ?? foot.querySelector<HTMLElement>('input'))?.focus({ preventScroll: true });
  }
  const idAt = (e: Event): string => (e.target as Element).closest<HTMLElement>('[data-item]')?.dataset['item']?.slice(5) ?? '';
  on(list, 'click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('button[data-go]'), id = idAt(e);
    if (!button || !id) return;
    e.stopPropagation();
    if (button.dataset['go'] !== 'view') { remove(id); return; }
    const ref = goingOf(id)?.ref ?? whole.get(id);
    if (ref) void open(viewerOf(ref.type)!, givenOf(ref, ref.path), { from: button });
  }, signal);
  on(list, 'change', (e) => {
    const input = e.target as HTMLInputElement, file = input.files?.[0], id = idAt(e);
    if (!file || input.dataset['go'] !== 'again') return;
    input.value = '';
    void again(id, file).then((same) => { if (!same) say(UP.other); });
  }, signal);
  going.watch(draw, signal);
  for (const f of files) if (f.ready === false) void goOn(f.id, f.name, f.size);
  draw();
  // The window that holds the draft is still being made: it hears the first news just after.
  queueMicrotask(() => { begun = true; if (!signal.aborted) draw(); });
  return { node, add, pick, stop: () => { for (const id of ids) if (goingOf(id) && !goingOf(id)?.ref) stop(id); } };
}
