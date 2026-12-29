// follows: simple, door
// Which command acts, and the ones that belong to the windows themselves. The areas give theirs, and theirs come first. The server decides every right again.
import { tellBriefly } from '../kit/ask';
import { say } from '../kit/dom';
import type { Command, Place } from '../kit/types';
import { byKeys } from './drag';
import { dress, titleOf } from './frame';
import { forgetPlaces, keepPalette } from './layout';
import { arranged, cycled, inside, runOnce, stacked, tiled, whoActs } from './rules';
import { S, area, isFixed, isZoomed, byKey, frontOne, placeNow, tellShell, type Open } from './state';
import { boxOf, closeWindow, focusIn, mayOpen, openWindow, put, putSplit, ranks, settle, snug, staysOpen, toFront, valueOf } from './windows';
import { keepLetters, lettersOn } from './letters';
import { OPENS } from './tables';
import { SAY, wordOf } from './words';

const of = (at: Place): Open | null => (at.win ? byKey(at.win.key) : null);
const wide = (): boolean => S.size !== 'phone';
const free = (): Open[] => S.windows.filter((o) => !o.small && !o.screen.modal);
/** A visitor may press what asks for an account: the sign-in opens, and brings them back. */
const opensNow = (kind: string): boolean => { const screen = S.screens.get(kind); return !!screen && (mayOpen(screen) || staysOpen(kind) || (!S.hello?.me && screen.who !== 'staff')); };
const own = (name: string, can: Command['can'], run: Command['run']): Command => ({ name, can, run });

// ── One window ──
function shade(o: Open): void { o.shaded = !o.shaded; put(o); dress(o, S.look); tellShell('place'); }
function zoom(o: Open): void {
  if (o.shaded) { o.shaded = false; if (o.zoomed) o.zoomed = false; }
  if (o.small) { o.small = false; put(o); dress(o, S.look); toFront(o, { focus: true }); } else { o.zoomed = !o.zoomed; put(o); dress(o, S.look); }
  putSplit(o);
  tellShell('place');
}
function minimize(o: Open): void {
  o.small = true;
  S.windows = [o, ...S.windows.filter((w) => w !== o)];
  put(o);
  dress(o, S.look);
  ranks();
  const next = frontOne();
  if (next) focusIn(next);
  tellShell('windows');
}

// ── All of them ──
function layOut(list: readonly Open[], rects: ReturnType<typeof tiled>, sentence: string): void {
  list.forEach((o, i) => { o.zoomed = o.shaded = false; o.fresh = false; o.rect = rects[i]!; put(o); dress(o, S.look); putSplit(o); valueOf(o); });
  tellShell('place');
  say(sentence);
}
function restoreAll(): void {
  const was = frontOne(), rankOf = (o: Open): number => (o.kind === 'desktop' ? 0 : 1);
  forgetPlaces();
  for (const o of S.windows) {
    o.zoomed = o.small = o.shaded = false; o.split = null; o.fresh = true; o.rect = inside(o.screen.snug?.(o.given) ?? boxOf(o.screen), area());
    put(o); dress(o, S.look); putSplit(o); snug(o); settle(o); valueOf(o);
  }
  // The Desktop opens first, so its first place is behind the others. It hides none of them there, and each one stays where it is put.
  S.windows = [...S.windows].sort((a, b) => rankOf(a) - rankOf(b));
  ranks();
  const next = frontOne();
  if (next && next !== was) focusIn(next);
  tellShell('windows');
  const palette = document.getElementById('palette');
  if (palette) Object.assign(palette.style, { left: '', top: '', right: '' });
  keepPalette(null);
  say(SAY.restored);
}

// ── The text ──
type Field = HTMLInputElement | HTMLTextAreaElement;
const isField = (node: Element | null | undefined): node is Field => node instanceof HTMLTextAreaElement || (node instanceof HTMLInputElement && /^(?:text|search|email|url|tel)$/.test(node.type));
/** What a person reads: a message, or the talk of a room. */
const TEXTS = '.text,.chatlog';
/** The field where the person is, else the one of the window. In a text that they read, the text comes first. */
const fieldOf = (at: Place): Field | null => (isField(at.from) ? at.from : at.from?.closest(TEXTS) ? null : at.win?.body.querySelector<Field>('textarea') ?? null);
/** An empty field holds no text to choose. */
const filledOf = (at: Place): Field | null => { const field = fieldOf(at); return field?.value ? field : null; };
const textsOf = (at: Place): HTMLElement[] => [...(at.win?.body.querySelectorAll<HTMLElement>(TEXTS) ?? [])].filter((node) => node.getClientRects().length > 0);
function chosenText(at: Place): string {
  const field = fieldOf(at), inField = field ? field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0) : '';
  if (inField) return inField;
  const chosen = getSelection();
  return chosen && !chosen.isCollapsed && at.win?.frame.contains(chosen.anchorNode) ? chosen.toString() : '';
}
function selectAll(at: Place): void {
  const field = filledOf(at), texts = textsOf(at);
  if (field) { field.focus({ preventScroll: true }); field.select(); } else if (texts.length) getSelection()?.setBaseAndExtent(texts[0]!, 0, texts.at(-1)!, texts.at(-1)!.childNodes.length);
  say(SAY.selected);
}
async function copy(at: Place): Promise<void> {
  try { await navigator.clipboard.writeText(chosenText(at)); say(SAY.copied); } catch { say(SAY.copyRefused); }
}

/** A visitor who presses one of these is asked to sign in, then comes back to the same window. */
const ASKS = new Set(['reply', 'reply-sender', 'reply-conference', 'reply-all', 'quote', 'post', 'forward', 'report', 'flag', 'download', 'compose', 'invite']);

export const OWN: readonly Command[] = [
  own('close', (at) => { const o = of(at); return !!o && (wide() || o.kind !== 'desktop'); },
    async (at) => { const o = of(at)!; if (o.kind === 'splash') { openWindow('login'); return; } await closeWindow(o); }),
  own('zoom', (at) => { const o = of(at); return !!o && wide() && !isFixed(o); }, (at) => zoom(of(at)!)),
  own('shade', (at) => { const o = of(at); return !!o && wide() && S.look === 'stripes' && !isFixed(o); }, (at) => shade(of(at)!)),
  own('min', (at) => { const o = of(at); return !!o && wide() && S.look !== 'stripes' && !isFixed(o) && !o.small; }, (at) => minimize(of(at)!)),
  own('move-window', (at) => { const o = of(at); return !!o && wide() && !isZoomed(o) && !o.small; }, (at) => byKeys(of(at)!, 'moving')),
  own('size-window', (at) => { const o = of(at); return !!o && wide() && !isFixed(o) && !o.small && !o.shaded; }, (at) => byKeys(of(at)!, 'sizing')),
  own('tile', () => wide() && free().length > 0, () => { const list = free().reverse(); layOut(list, tiled(list.length, area()), SAY.tiled); }),
  own('stack', () => wide() && free().length > 0, () => { const list = free(); layOut(list, stacked(list.length, area()), SAY.stacked); }),
  own('arrange', () => wide() && free().length > 0, () => { const list = free(); layOut(list, arranged(list.map((o) => o.rect), area()), SAY.arranged); }),
  own('cycle', () => S.windows.length > 1, () => { S.windows = cycled(S.windows); ranks(); const o = frontOne()!; focusIn(o); tellShell('windows'); say(titleOf(o)); }),
  own('restore-positions', () => wide(), restoreAll),
  own('select', (at) => !!filledOf(at) || textsOf(at).length > 0, selectAll),
  own('copy', (at) => chosenText(at) !== '', copy),
  own('letter-keys', wide, () => { keepLetters(!lettersOn()); say(lettersOn() ? SAY.keysOn : SAY.keysOff); }),
  own('menus', wide, () => toMenus()),
  own('open', (at) => { const [kind, name = ''] = (at.chosen[0] ?? '').split(':'); return kind === 'desk' && S.screens.has(name); },
    (at) => void openWindow(at.chosen[0]!.slice(5), {}, { from: at.from })),
  ...OPENS.map((name) => own(name, () => opensNow(name), (at) => void openWindow(name, {}, { from: at.from }))),
];

/** A question at the front holds the board: only its own controls and the text act. From the menus, another window would open behind it, where nobody can reach it. */
const heldBack = (name: string, at: Place): boolean => {
  const top = frontOne(), own = at.from?.closest<HTMLElement>('[data-go]');
  return top?.screen.modal === true && !['close', 'select', 'copy', 'move-window'].includes(name) && !(own?.dataset['go'] === name && top.frame.contains(own));
};
const actor = (name: string, at: Place): Command | null => (heldBack(name, at) ? null : whoActs(S.commands, name, at) ?? whoActs(OWN, name, at));
const asksFirst = (name: string, at: Place): boolean => !S.hello?.me && ASKS.has(name) && S.screens.has('login') && !heldBack(name, at);
export const canRun = (name: string, at: Place): boolean => actor(name, at) !== null || asksFirst(name, at);

/** Said aloud, and shown for a moment in the window at the front when nothing else is written there. */
function tellNo(sentence: string): void {
  const o = frontOne();
  if (!o || o.small || o.shaded || o.frame.querySelector(':scope > .status')) say(sentence); else tellBriefly(o.win, sentence);
}

/** Runs it once. It says so when nothing can act here. */
export async function run(name: string, at: Place = placeNow(document.activeElement)): Promise<boolean> {
  const command = actor(name, at);
  if (command) { await runOnce(command, at); return true; }
  if (asksFirst(name, at)) { signInFor(at.kind || 'desktop', at.given); return true; }
  tellNo(SAY.unavailable(wordOf(name).replace('…', '')));
  return false;
}
let signInFor: (kind: string, given: Place['given']) => void = () => {};
export const useSignInFor = (ask: typeof signInFor): void => { signInFor = ask; };
let toMenus: () => void = () => {};
export const useMenus = (go: () => void): void => { toMenus = go; };
export const isOn = (name: string): boolean | null => (name === 'letter-keys' ? lettersOn() : null);
