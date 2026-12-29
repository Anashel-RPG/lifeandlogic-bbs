// follows: simple, door
// The inside of one message of a conference. Its own window and the preview of the list show the same one: what waits, what was refused and what was removed say so in words.
import type { Post } from '../../src/shapes/conf';
import { button } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import { sent } from '../kit/sayings';
import { isBlocked, me } from '../kit/store';
import { nameOf, size } from '../kit/words';
import { envelope, fileIcon } from '../mail/envelope';
import { nameOfConference, whoAt } from './known';
import { approves, undoes } from './order';
import { POST } from './words';

const said = (words: string, ...acts: readonly Kid[]): HTMLElement => h('div', { class: 'banner', data: { kind: 'calm' } }, h('p', {}, words), acts);
/** The files of somebody who may read and not download: their names, and why they do not open. */
const names = (one: Post): Kid => one.attached.map((ref) => h('div', { class: 'attachment', data: { item: `file:${ref.id}` } }, glyph(fileIcon(ref.type)),
  h('span', { class: 'grow' }, `${ref.name} · ${size(ref.size)}`), me() ? null : button('download', POST.signIn)));

export interface How {
  /** The person asked to see the message of somebody that they blocked. */
  readonly unfolded: boolean;
  readonly unfold: () => void;
  /** The preview: it stands in the conference already, so no line says « To », and this act stands in the head. */
  readonly short?: { readonly act: Kid };
}
export function letterOf(id: string, one: Post, { unfolded, unfold, short }: How): Kid {
  const who = whoAt(id), may = who.can.download && me() !== null;
  if (one.state === 'folded' && isBlocked(one.from.id) && !unfolded) return said(POST.folded(nameOf(one.from)), button('show', POST.show, { press: unfold }));
  const whole = (one.state === 'removed' || one.state === 'folded') && !one.body && !one.attached.length ? h('div', { class: 'empty' }, h('p', {}, sent(one.subject) || POST.removed)) : [
    envelope({ icon: 'message', from: one.from, to: short ? [] : [{ kind: 'conference', id, name: nameOfConference(id) }], subject: one.subject, at: one.at, body: one.body,
      files: may ? one.attached.map((ref) => ({ ref, href: ref.path })) : [], ...(short && { short }) }),
    may ? null : names(one), may || !one.attached.length || !me() ? null : said(POST.noFiles)];
  if (one.state === 'pending') return [said(POST.pending, approves(one, who) ? [button('approve', POST.approve), button('refuse', POST.refuse)] : null), whole];
  if (one.state === 'refused') return [said(POST.refused(one.why ?? '')), whole];
  if (one.state === 'folded' && !isBlocked(one.from.id)) return [said(POST.reported), whole];
  if (one.state === 'removed') return [said(`${one.why ? POST.removedWhy(one.why) : POST.removedPlain}${undoes(one, who) ? ` ${POST.canRestore}` : ''}`,
    undoes(one, who) ? button('restore', POST.restore) : null), whole];
  return whole;
}
