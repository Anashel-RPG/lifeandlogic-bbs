// follows: simple, edge
// The four viewers. A picture, a film and a sound play here from the door of the file. A file of this computer shows in the same window, and nothing of it leaves.
import { asker } from '#hub-core/page/request';
import { reachable, release, Trouble, troubleOf, wordsFor } from '../kit/api';
import { bands, button } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { open } from '../kit/port';
import { conferences, hello, settings } from '../kit/store';
import type { Drawn, Rect, Screen, Win } from '../kit/types';
import { size } from '../kit/words';
import { noAnswer } from '../people/again';
import { opening } from '../people/opening';
import { hangsAt, isOurs, localKind, seenOf, toldBy, wordsIn, type Hangs, type Seen, type Viewer } from './door';
import { bare, SEE, TYPE } from './words';

const BOX: Readonly<Record<Viewer, Rect>> = { picture: [133, 48, 698, 591], movie: [119, 85, 728, 512], sound: [205, 160, 552, 336], text: [133, 70, 660, 520] };
const CLASS: Readonly<Record<Viewer, string>> = { picture: 'image', movie: 'video', sound: 'audio', text: 'words' };
/** What a text viewer reads. A longer file is read whole by downloading it. */
const SHOWN = 512 * 1024;
const ask = asker({ get release() { return release(); } });
const board = (): string => hello.get()?.board.name ?? '';

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
/** What only the file itself knows: the width and the height of a picture, and how long a film or a sound lasts. */
function measures(node: HTMLElement): readonly string[] {
  if (node instanceof HTMLImageElement) return node.naturalWidth ? [`${node.naturalWidth} × ${node.naturalHeight}`] : [];
  return node instanceof HTMLMediaElement && Number.isFinite(node.duration) ? [clock(node.duration)] : [];
}
const JUMP = 5;
/** Space plays and pauses, the arrows move by five seconds, Home and End go to the ends. The browser's own buttons keep their keys. */
function keysOf(player: HTMLMediaElement, frame: HTMLElement, signal: AbortSignal): void {
  const move = (to: number): void => { if (Number.isFinite(player.duration)) player.currentTime = Math.max(0, Math.min(to, player.duration)); };
  on(frame, 'keydown', (e) => {
    const own = e.target === player, to = { ArrowLeft: player.currentTime - JUMP, ArrowRight: player.currentTime + JUMP, Home: 0, End: player.duration }[e.key];
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || (!own && e.target !== frame) || (to === undefined && e.key !== ' ')) return;
    if (!own) { if (to !== undefined) move(to); else if (player.paused) void play(player); else player.pause(); e.preventDefault(); return; }
    // The focus is in the browser's player. It answers first: the arrows can be those of its volume. When it does nothing, the key moves the film.
    const { volume, currentTime } = player, still = (): boolean => player.volume === volume && Math.abs(player.currentTime - currentTime) < 0.2;
    if (to !== undefined) setTimeout(() => { if (!signal.aborted && still()) move(to); }, 0);
  }, signal);
}
const play = (player: HTMLMediaElement): Promise<void> => player.play().catch(() => say(SEE.play));

/** What a viewer shows. `src` is the door of the file, or an address that lives on this device only. */
interface Shown { readonly kind: Viewer; readonly name: string; readonly note: string; readonly bytes: number; readonly src: string; readonly href: string | null; readonly under: string }

function draw(win: Win, one: Shown): Drawn {
  const { kind, name, note, src, href, bytes } = one, { signal } = win, title = bare(name);
  const wrong = h('span', { class: 'media-error', role: 'alert', hidden: true });
  const node = kind === 'picture' ? h('img', { class: 'viewer-image', alt: title, src })
    : h(kind === 'movie' ? 'video' : 'audio', { controls: true, preload: 'metadata', playsinline: true, src, 'aria-label': title });
  const words = h('p', {}, note);
  const told = (): void => { const all = [note, ...measures(node), size(bytes)].join(' · '); words.textContent = all; bands(win, { summary: [SEE.kinds[kind], all] }); };
  bands(win, { bottom: one.under });
  told();
  const body = h('div', { class: 'media-body' }, kind === 'sound' ? h('div', { class: 'record' }, glyph('audio'), h('div', {}, h('b', {}, title), words)) : null, node, wrong);
  win.body.replaceChildren(h('div', { class: `media-view ${CLASS[kind]}` }, body, actions(name, href)));
  on(node, kind === 'picture' ? 'load' : 'durationchange', told, signal);
  on(node, 'loadedmetadata', told, signal);
  on(node, 'error', () => {
    node.hidden = true;
    void whyNot(href, signal).then((sentence) => { if (signal.aborted) return; wrong.textContent = sentence; wrong.hidden = false; });
  }, signal);
  if (node instanceof HTMLMediaElement) {
    // One at a time on the whole board.
    on(node, 'play', () => { for (const other of document.querySelectorAll<HTMLMediaElement>('#stage :is(audio,video)')) if (other !== node) other.pause(); }, signal);
    keysOf(node, win.frame, signal);
    if (settings().autoplay) void play(node);
  }
  signal.addEventListener('abort', () => { if (node instanceof HTMLMediaElement) { node.pause(); node.removeAttribute('src'); node.load(); } }, { once: true });
  return { focus: () => { if (node instanceof HTMLMediaElement && !node.hidden) node.focus({ preventScroll: true }); } };
}
/** The browser follows the link by itself: the shell must not download it a second time. */
const linked = { click: (e: MouseEvent): void => e.stopPropagation() };
/** The board gave this name, and the browser's downloads have it too. */
const actions = (name: string, href: string | null): HTMLElement => h('div', { class: 'media-actions' }, h('span', {}, name),
  href ? h('a', { class: 'file-action', href, download: name, data: { go: 'download' }, on: linked }, SEE.download) : null, button('close', SEE.close));

/** One byte tells whether the file is there and open to this person, and the headers say what the board knows of it. */
async function byteOf(href: string, signal: AbortSignal): Promise<Headers> {
  const late = AbortSignal.timeout(10_000), got = await fetch(`${href}?show=1`, { headers: { range: 'bytes=0-0' }, signal: AbortSignal.any([signal, late]) }).catch(() => {
    throw late.aborted ? new Trouble('slow', 'TIMEOUT') : new Trouble('offline', 'OFFLINE');
  });
  void got.body?.cancel();
  if (got.ok) return got.headers;
  throw got.status === 401 ? new Trouble('refused', 'SIGN_IN') : got.status < 500 ? new Trouble('refused', 'NOT_FOUND') : new Trouble('fault', 'TRY_AGAIN');
}
/** The browser says only that it failed. */
async function whyNot(href: string | null, signal: AbortSignal): Promise<string> {
  if (!href) return SEE.cannotHere;
  try { await byteOf(href, signal); return SEE.cannot; } catch (e) { return wordsFor(e); }
}

async function drawText(win: Win, one: Shown): Promise<Drawn> {
  const { signal } = win, note = `${one.note} · ${size(one.bytes)}`, sheet = h('pre', { class: 'text', tabindex: '0', 'aria-label': bare(one.name) });
  bands(win, { summary: [SEE.kinds.text, note], bottom: one.under });
  win.body.replaceChildren(h('div', { class: 'media-view words' }, h('div', { class: 'media-body' }, sheet), actions(one.name, one.href)));
  try {
    const whole = await ask<Blob>(one.src, { limit: 60_000, as: 'blob', signal });
    const text = wordsIn(new Uint8Array(await whole.slice(0, SHOWN).arrayBuffer()));
    if (signal.aborted) return {};
    sheet.textContent = text || SEE.blank;
    if (whole.size > SHOWN) win.status(SEE.part(size(SHOWN)));
  } catch (e) {
    if (signal.aborted) return {};
    if (!(e instanceof Trouble)) throw e;
    sheet.remove();
    win.body.querySelector('.media-body')!.append(h('span', { class: 'media-error', role: 'alert' }, wordsFor(e)));
  }
  return { focus: () => sheet.focus({ preventScroll: true }) };
}

const FROM = { conference: SEE.conference, mail: SEE.mail, person: SEE.person, draft: SEE.draft } as const;
const placeOf = (hangs: Hangs): string => (hangs.in === 'conference' && conferences().find((c) => c.id === hangs.conference)?.name) || FROM[hangs.in];
/** The file of each viewer, for the menus. */
const showing = new WeakMap<Win, Seen>();
export const fileIn = (win: Win | null): Seen | null => (win && showing.get(win)) ?? null;
function show(win: Win, kind: Viewer, seen: Seen): Drawn | Promise<Drawn> {
  const { name, type, href, size: count } = seen;
  const one: Shown = { kind, name, note: type ? TYPE[type] : SEE.file, bytes: count, src: `${href}?show=1`, href, under: `${placeOf(seen.hangs)} · ${board()}` };
  showing.set(win, seen);
  win.title(bare(name));
  return kind === 'text' ? drawText(win, one) : draw(win, one);
}
function gone(win: Win, sentence: string): Drawn {
  win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, sentence), button('close', SEE.close, { main: true })));
  return {};
}
// ── A file of this computer ──
/** The files of this computer that are open. They and their names stay in this list, in the page's memory. The window knows only a number, so no request can carry them. */
const local = new Map<string, File>();
let count = 0;
function drawLocal(win: Win, kind: 'picture' | 'movie' | 'sound', id: string): Drawn {
  const file = local.get(id);
  // The page was loaded again, or this is another device: the file is not here, and its window goes too.
  if (!file) { setTimeout(() => void win.close(), 0); return {}; }
  const src = URL.createObjectURL(file), word = file.type.split('/')[1]?.replace(/^x-/, '').toUpperCase() ?? '';
  win.signal.addEventListener('abort', () => { URL.revokeObjectURL(src); local.delete(id); }, { once: true });
  win.title(bare(file.name));
  return draw(win, { kind, name: file.name, note: word, bytes: file.size, src, href: null, under: SEE.here });
}
/** False when no viewer shows this type: nothing opens, and what is open stays. */
export function openLocal(file: File, from: Element | null): boolean {
  const kind = localKind(file.type), here = String(++count);
  if (!kind) return false;
  local.set(here, file);
  void open(kind, { here }, { from });
  return true;
}

const viewer = (kind: Viewer): Screen => ({
  kind, box: BOX[kind], title: (given) => (isOurs(given) && bare(given['name'] ?? '')) || SEE.kinds[kind],
  async fill(win) {
    const { given, signal } = win, { here, href = '' } = given, hangs = hangsAt(href), known = isOurs(given) ? seenOf(given) : null;
    if (here && kind !== 'text') return drawLocal(win, kind, here);
    if (known) return show(win, kind, known);
    if (!hangs) return gone(win, SEE.gone);
    // An address, or a window that comes back after a reload: the board says what the file is before anything of it shows.
    const first = opening<Seen>({
      signal, ask: async () => toldBy(await byteOf(href, signal), href, hangs),
      async draw(seen) {
        const held = win.body.contains(document.activeElement);
        Object.assign(drawn, await show(win, kind, seen));
        if (held) { win.frame.focus({ preventScroll: true }); drawn.focus?.(); }
      },
      sorry(e) { if (troubleOf(e)?.code === 'NOT_FOUND') gone(win, SEE.gone); else noAnswer(win, e, () => void first.load()); },
    });
    const drawn: Drawn = { wants: ['online'], refresh: (word) => first.heard(word, reachable()) };
    await first.load();
    return drawn;
  },
});
export const viewers: readonly Screen[] = [viewer('picture'), viewer('movie'), viewer('sound'), viewer('text')];
