// follows: need, simple
// The page of a suspended person, in their language: the reason, the end, how to answer, what stays open to them, and how many messages were not sent.
import { LINES, SUSPENDED } from '../../src/words/pages';
import { readPaper, type ReadBlock } from '../../src/words/say';
import { bar, button } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { hello, lostWaiting, me } from '../kit/store';
import type { Screen } from '../kit/types';
import { boardName, head, inBoth, lang, line, localDate, says, type Line } from './card';
import { unsentAs } from './rules';
import { mayLeave } from './stay';
import { SUSPENDED_MORE } from './words';

/** The settings give a page or an email address. */
const addressOf = (to: string): string => (/^[^/:]+@[^/]+$/.test(to) ? `mailto:${to}` : to);
function blockOf(block: ReadBlock): Kid {
  if (block.kind === 'text') return h('p', {}, block.says.join(' '));
  if (block.kind === 'list') return h('ul', {}, block.items.map((item) => h('li', {}, item)));
  return h('p', {}, h('a', { href: addressOf(block.to), target: '_blank', rel: 'noopener noreferrer' }, block.say));
}
export const suspended: Screen = {
  kind: 'suspended', box: [220, 80, 520, 500], title: () => boardName(), who: 'anybody', fixed: true, passing: true,
  fill(win) {
    if (me()?.standing !== 'suspended') { queueMicrotask(() => void win.close()); return; }
    win.body.dataset['state'] = 'suspended';
    const n = lostWaiting(), unsent = unsentAs(n);
    let mine: Line;
    inBoth(win, boardName, () => {
      mine = line('');
      const why = me()?.suspended, until = why?.until ? localDate(why.until, { dateStyle: 'long', timeStyle: 'short' }) : says(LINES.noEnd);
      const paper = readPaper(SUSPENDED, lang.get(), { reason: why?.why ?? '', until, contact: hello.get()?.board.contact ?? '' });
      return [head('locked', paper.title, boardName()), paper.parts.map((part) => [h('b', {}, part.title), part.blocks.map(blockOf)]),
        unsent ? h('p', { data: { unsent: n } }, says(SUSPENDED_MORE[unsent], { n })) : null, mine.node,
        bar(button('export', says(SUSPENDED_MORE.copy)), button('leave', says(SUSPENDED_MORE.remove)), button('sign-out', says(SUSPENDED_MORE.out)))];
    });
    // The box of the title, Back and Escape leave nobody in front of an empty board.
    return { leaving: () => mayLeave() || (mine.say(says(SUSPENDED_MORE.stay)), false) };
  },
};
