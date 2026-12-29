// follows: simple, edge
// The body of a message as nodes. A link shows its whole address, opens in a new tab, and nothing loads by itself.
import { h } from './dom';
import { blocksOf, type Piece } from './pieces';

const nodeOf = (piece: Piece): Node | string => (piece.kind === 'text' ? piece.text
  : h('a', { href: piece.to, target: '_blank', rel: 'noopener noreferrer nofollow ugc', referrerpolicy: 'no-referrer' }, piece.text));

/** The signs that turn a line around stay inside their own paragraph. */
export function bodyOf(text: string): HTMLElement {
  return h('div', { class: 'text' }, blocksOf(text).map(({ kind, depth, pieces }) => {
    const inside = h('p', { dir: 'auto' }, pieces.map(nodeOf));
    if (kind === 'text') return inside;
    let node: HTMLElement = h('blockquote', { class: 'quote' }, inside);
    for (let n = 1; n < Math.min(depth, 5); n++) node = h('blockquote', { class: 'quote' }, node);
    return node;
  }));
}
