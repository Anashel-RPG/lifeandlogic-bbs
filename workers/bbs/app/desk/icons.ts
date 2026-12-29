// follows: simple, quiet
// « Customize This Icon »: which object, which drawing, by word or page by page. The drawing belongs to the account, and what the object opens never changes.
import { tellTrouble } from '../kit/ask';
import { bar, button, choice, field, form } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { onPhone } from '../kit/ground-name';
import { changeSettings, conferences, desk, hello, settings } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { iconBank } from './bank';
import { BOARD, drawingOf, THINGS, withDrawing } from './rules';
import { SAY } from './words';

interface Item { readonly key: string; readonly label: string; readonly first: string }
const items = (): readonly Item[] => [
  { key: BOARD.key, label: hello.get()?.board.name || BOARD.label, first: BOARD.icon },
  ...THINGS.map((t) => ({ key: t.key, label: t.label, first: t.icon })),
  ...(onPhone() ? [] : desk.get()?.shortcuts ?? []).map((s) => ({ key: `shortcut:${s.id}`, label: conferences().find((c) => s.kind === 'conference' && c.id === s.target)?.name ?? s.name, first: s.icon })),
];

function fill(win: Win): Drawn {
  const { signal } = win, all = items(), chosenNow = (): string => drawingOf(item.key, item.first, settings().deskIcons);
  let item = all.find((one) => one.key === win.given['item']) ?? all[1]!;
  const which = choice('target', SAY.item, all.map((one) => [one.key, one.label] as const), item.key), target = which.querySelector('select')!;
  const find = field('q', SAY.find, '', { type: 'search' }), term = find.querySelector('input')!, bank = iconBank(signal, () => void apply()), chosen = h('b');
  term.placeholder = SAY.hint;
  bank.changed = () => { chosen.textContent = bank.label(); };
  const use = button('assign-icon', SAY.use, { main: true, press: () => void apply() }), reveal = (key: string): void => { term.value = ''; bank.reveal(key); };
  async function apply(): Promise<void> {
    const { key, label, first } = item, had = settings().deskIcons, deskIcons = withDrawing(had, key, first, bank.icon());
    if (had[key] !== deskIcons[key]) {
      use.disabled = true;
      try { await changeSettings({ deskIcons }); } catch (e) { tellTrouble(win, e, SAY.notSaved); return; } finally { use.disabled = false; }
      say(SAY.updated(label, bank.label()));
    }
    await win.close();
  }
  on(target, 'change', () => { item = all.find((one) => one.key === target.value) ?? item; reveal(chosenNow()); }, signal);
  on(term, 'input', () => bank.find(term.value), signal);

  win.body.append(form(h('div', { class: 'icon-tools' }, which, find), bank.node, bank.pages,
    bar(chosen, button('default-icon', SAY.original, { press: () => reveal(item.first) }), button('close', SAY.cancel), use)));
  reveal(chosenNow());
  return { focus: () => target.focus({ preventScroll: true }) };
}
export const icons: Screen = { kind: 'icons', box: [131, 75, 694, 533], title: SAY.change, fill };
