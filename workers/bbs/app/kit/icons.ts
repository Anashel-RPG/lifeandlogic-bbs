// follows: simple, edge
// The pictures of the board. One small file for each one, from the set that the person chose.
import type { IconSet } from '../../src/shapes/base';
import discord from '../desk/art/discord.png';
import fresh from '../home/art/new-bbs.png';
import site from '../portal/art/site.png';
import { h } from './dom';

let set: IconSet = 'workshop', worn = '';
/** A mark that belongs to somebody else keeps its own drawing in every set, and so does the empty place where a new BBS goes. */
const OWN: Readonly<Record<string, string>> = { 'portal-site': site, 'new-bbs': fresh, discord };
const addressOf = (name: string): string => OWN[name] ?? `/icons/${set}/${name}.png`;
/** In a tool bar two of them have a simpler drawing. */
const SMALL = new Set(['address', 'chat']);
const place = (node: HTMLElement): string => (node.dataset.place === 'toolbar' && SMALL.has(node.dataset.kind ?? '') ? `${node.dataset.kind}-tool` : node.dataset.kind ?? 'document');

/** `flag` is the unread pennant. Say « unread » in the name of the row too: a list does it for its rows. */
export function glyph(kind: string, how: { readonly flag?: boolean | undefined; readonly place?: 'object' | 'toolbar' | 'title' } = {}): HTMLElement {
  const node = h('i', { class: 'glyph', 'aria-hidden': 'true', data: { kind, place: how.place ?? 'object' } });
  node.append(h('img', { src: addressOf(place(node)), alt: '', draggable: 'false' }));
  if (how.flag) node.append(h('i', { class: 'signal' }));
  return node;
}
/** Held by the page, so that a window that opens later has them at once. */
const ahead = new Map<string, HTMLImageElement>();
/** Asks for some drawings before a window shows them. */
export function askAhead(names: readonly string[]): void {
  for (const at of names.map(addressOf)) if (!ahead.has(at)) { const img = new Image(); img.src = at; ahead.set(at, img); }
}
/** Waits for the pictures of some nodes before a window shows them, so that the names come with their pictures. One that is late holds the names for a second at most. */
export async function pictured(...nodes: readonly HTMLElement[]): Promise<void> {
  const late = nodes.flatMap((node) => [...node.querySelectorAll('img')]).filter((img) => !img.complete);
  if (late.length) await Promise.race([Promise.all(late.map((img) => img.decode().catch(() => undefined))), new Promise((go) => { setTimeout(go, 1_000); })]);
}
/** The same set again changes nothing. A new one changes every picture and every flag on the page at once. */
export function useIcons(next: IconSet): void {
  set = next;
  document.getElementById('stage')?.style.setProperty('--flag', `url("${addressOf('flag')}")`);
  if (next === worn) return;
  worn = next;
  for (const img of document.querySelectorAll<HTMLImageElement>('.glyph>img')) img.src = addressOf(place(img.parentElement!));
  // What a person meets for the first time when the network is gone, asked once the first page is drawn.
  setTimeout(() => askAhead(['queued', 'failed', 'draft', 'send']), 3_000);
}
