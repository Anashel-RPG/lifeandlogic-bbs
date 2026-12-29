// follows: edge, simple
// The word found, marked: in a line of ours with a node, and in an open message with the browser's own highlight, which changes nothing in the message.
import { marksIn, wordsOf } from '../../src/search/fold';
import { h, type Kid } from '../kit/dom';
import type { Win } from '../kit/types';

export function marked(text: string, q: string): readonly Kid[] {
  const out: Kid[] = [];
  let done = 0;
  for (const [from, to] of marksIn(text, wordsOf(q))) { out.push(text.slice(done, from), h('mark', {}, text.slice(from, to))); done = to; }
  return [...out, text.slice(done)];
}

/** Marks the words in the text of this window until it closes. The text can arrive after the window, and can be drawn again. */
export function markIn(win: Win, q: string): void {
  if (!('highlights' in CSS) || win.signal.aborted) return;
  const words = wordsOf(q);
  let shown = false;
  const draw = (): void => {
    const ranges: Range[] = [];
    for (const text of win.body.querySelectorAll('.text')) {
      const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode(); node; node = walk.nextNode()) for (const [from, to] of marksIn((node as Text).data, words)) {
        const range = new Range();
        range.setStart(node, from); range.setEnd(node, to);
        ranges.push(range);
      }
    }
    if (ranges.length) CSS.highlights.set('found', new Highlight(...ranges)); else CSS.highlights.delete('found');
    // The first time only: afterwards the reader decides what they look at.
    if (ranges[0] && !shown) { shown = true; ranges[0].startContainer.parentElement?.scrollIntoView({ block: 'nearest' }); }
  };
  const watch = new MutationObserver(draw);
  watch.observe(win.body, { childList: true, subtree: true, characterData: true });
  win.signal.addEventListener('abort', () => { watch.disconnect(); CSS.highlights.delete('found'); }, { once: true });
  draw();
}
