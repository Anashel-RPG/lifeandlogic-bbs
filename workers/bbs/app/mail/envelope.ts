// follows: simple, edge
// The head of a message, its text and its attachments, as the model draws them. A letter and a post use the same one.
import type { Addressee, At, FileRef, FileType, PersonRef } from '../../src/shapes/base';
import { h, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import { open } from '../kit/port';
import { hello } from '../kit/store';
import { bodyOf } from '../kit/text';
import { full, person, size, when } from '../kit/words';
import { ENVELOPE as W } from './words';

/** `href` is the door of the file for this reader: `/files/mail/:letter/:file` or `/files/c/:conference/:n/:file`. */
export interface Attached { readonly ref: FileRef; readonly href: string }
export interface Envelope {
  /** `message` draws nothing more, as in the model. Another one, `urgent` for example, stands before the subject. */
  readonly icon: string;
  /** Null: the board itself wrote it. */
  readonly from: PersonRef | null;
  readonly to: readonly Addressee[];
  readonly cc?: readonly Addressee[] | undefined;
  readonly bcc?: readonly Addressee[] | undefined;
  readonly subject: string;
  readonly at: At;
  readonly body: string;
  readonly files: readonly Attached[];
  /** Beside a list: the hour stands after the name, and this act after the subject. */
  readonly short?: { readonly act: Kid };
}

/** The window that shows this type of file. Null: the browser keeps it, and nothing shows it here. */
export const viewerOf = (type: FileType): 'picture' | 'movie' | 'sound' | 'text' | null =>
  (['png', 'jpeg', 'gif', 'webp'].includes(type) ? 'picture' : type === 'mp4' ? 'movie' : type === 'mp3' || type === 'wav' ? 'sound' : type === 'txt' ? 'text' : null);
export const fileIcon = (type: FileType): string => ({ picture: 'image', movie: 'video', sound: 'audio', text: 'text', none: type === 'zip' ? 'zip' : 'document' })[viewerOf(type) ?? 'none'];

/** A member opens their profile. The board and somebody who left are a plain name. */
export const personName = (who: PersonRef | null): HTMLElement =>
  (who === null ? h('span', {}, hello.get()?.board.name ?? '') : who.id !== null && !who.id.startsWith('p_') ? h('span', {}, who.name) : person(who));
const addressee = (a: Addressee): HTMLElement => (a.kind === 'person' ? personName({ id: a.id || null, name: a.name })
  : h('button', { type: 'button', class: 'byline', data: { item: `conf:${a.id}` },
    on: { click: (e) => { e.stopPropagation(); void open('conf', { id: a.id }, { from: e.currentTarget as Element }); } } }, a.name));
export const names = (all: readonly Addressee[]): Kid[] => all.flatMap((a, i) => (i ? [', ', addressee(a)] : [addressee(a)]));

/** One attachment. View opens it in its own window, and Download keeps the same bytes. A type that has no window says so. */
export function attachment({ ref, href }: Attached): HTMLElement {
  const viewer = viewerOf(ref.type);
  return h('div', { class: 'attachment', data: { item: `file:${ref.id}` } }, glyph(fileIcon(ref.type)), h('span', { class: 'grow' }, `${ref.name} · ${size(ref.size)}`,
    viewer ? null : h('small', {}, W.noWindow)),
    viewer ? h('button', { type: 'button', data: { go: 'view' }, 'aria-label': W.view(ref.name),
      on: { click: (e) => { e.stopPropagation(); void open(viewer, { id: ref.id, href, name: ref.name, size: String(ref.size), type: ref.type },
      { from: e.currentTarget as Element }); } } }, W.viewIt) : null,
    h('a', { class: 'file-action', href, download: ref.name, data: { go: 'download' }, on: { click: (e) => e.stopPropagation() }, 'aria-label': W.download(ref.name) }, W.downloadIt));
}

export function envelope(e: Envelope): HTMLElement {
  const line = (label: string, kids: Kid): Kid[] => [h('b', {}, label), h('span', {}, kids)];
  return h('article', { class: 'message', 'aria-label': e.subject || W.untitled },
    h('div', { class: e.short ? 'panel envelope' : 'panel' },
      line(W.from, e.short ? h('div', { class: 'sender' }, personName(e.from), h('time', { datetime: new Date(e.at).toISOString() }, when(e.at)))
        : [personName(e.from), h('time', { class: 'sr', datetime: new Date(e.at).toISOString() }, ` ${full(e.at)}`)]),
      line(W.subject, e.short ? h('div', { class: 'sender' }, h('span', {}, e.subject || W.untitled), e.short.act)
        : [e.icon === 'message' ? null : h('span', { class: 'badge', data: { state: e.icon } }, e.icon), e.icon === 'message' ? null : ' ', e.subject || W.untitled]),
      e.to.length ? line(W.to, names(e.to)) : null, e.cc?.length ? line(W.cc, names(e.cc)) : null, e.bcc?.length ? line(W.bcc, names(e.bcc)) : null),
    bodyOf(e.body), e.files.map(attachment));
}
