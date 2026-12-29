// follows: simple
// Help: the text of opening day, the letters of the keyboard as the board has them now, and the switch that turns them off.
import { paperFrom } from '../sign/rules';
import { tongue } from '../tongues';
import { HELP } from './opening';
import { fillPaper, type ReadBlock } from '../../src/words/say';
import { button, check, table } from '../kit/controls';
import { h, on } from '../kit/dom';
import { run, word } from '../kit/port';
import { hello } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { lettersOn } from '../shell/letters';
import { KEYS } from '../shell/tables';
import { SAY } from './words';

const blockOf = (b: ReadBlock): HTMLElement => {
  if (b.kind === 'text') return h('p', {}, b.says.join(' '));
  if (b.kind === 'list') return h('ul', {}, b.items.map((i) => h('li', {}, i)));
  // The contact page is an address or a page. An address that is written alone is a letter.
  return h('p', {}, h('a', { href: /^[^/:\s]+@[^/\s]+$/.test(b.to) ? `mailto:${b.to}` : paperFrom(b.to, tongue), target: '_blank', rel: 'noopener' }, b.say));
};
const title = (words: string): HTMLElement => h('p', {}, h('b', { role: 'heading', 'aria-level': 2 }, words));

function fill(win: Win): Drawn {
  const { name = '', contact = '' } = hello.get()?.board ?? {}, paper = fillPaper(HELP, { board: name, operator: name, contact });
  const text = h('div', { class: 'text', tabindex: 0, role: 'document', 'aria-label': SAY.help }, paper.parts.map((p) => [title(p.title), ...p.blocks.map(blockOf)]));
  text.prepend(button('guide', word('guide').label), ' ', button('sysop', word('sysop').label));
  win.body.append(text);
  // A phone has no letter keys.
  if (document.getElementById('stage')?.dataset['size'] !== 'phone') {
    const letters = check('letters', SAY.letters, lettersOn()), box = letters.querySelector('input')!;
    on(box, 'change', () => { if (box.checked !== lettersOn()) void run('letter-keys'); }, win.signal);
    // The menu View has the same switch.
    on(win.frame, 'focusin', () => { box.checked = lettersOn(); }, win.signal);
    text.append(title(SAY.keys), h('p', {}, SAY.keysText), h('p', {}, SAY.lists), letters,
      table(SAY.keys, [SAY.key, SAY.act], Object.entries(KEYS).map(([act, key]) => [key, word(act).label.replace('…', '')])));
  }
  return { focus: () => text.focus({ preventScroll: true }) };
}
export const help: Screen = { kind: 'help', box: [206, 167, 554, 320], title: SAY.help, who: 'anybody', fill };
