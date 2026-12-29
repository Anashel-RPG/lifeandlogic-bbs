// follows: simple, owner
// « Customize This Board »: the operator gives the board its colours and its welcome. Everybody sees them, visitors too.
import type { Theme } from '../../src/shapes/home';
import { call } from '../kit/api';
import { tellTrouble, unsaved } from '../kit/ask';
import { area, bar, button, form, panelhead, values } from '../kit/controls';
import { on, say } from '../kit/dom';
import { askTree, hello, tree } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { swatches } from './poster';
import { BOARD } from './words';

function fill(win: Win): Drawn {
  const { theme, words } = tree.get()?.dress ?? { theme: 'reader', words: '' }, main = button('save', BOARD.save, { main: true, press: () => void save() });
  const read = () => { const got = values(win.body); return { theme: got['theme'] as Theme, words: String(got['words'] ?? '').trim() }; };
  async function save(): Promise<void> {
    main.disabled = true;
    try { await call('PUT /api/ops/dress', {}, read()); await askTree(); say(BOARD.saved); await typed.close(); } catch (e) { tellTrouble(win, e); } finally { main.disabled = false; }
  }
  const colours = swatches(BOARD.theme, theme);
  win.body.append(form(panelhead('desktop', hello.get()?.board.name ?? BOARD.head, BOARD.under), area('words', BOARD.words, words, { max: 200 }), colours, bar(button('close', BOARD.cancel), main)));
  // This window wears the chosen colours before anybody else does.
  on(colours, 'change', () => { const now = read().theme; if (now === 'reader') delete win.frame.dataset['dress']; else win.frame.dataset['dress'] = now; }, win.signal);
  const typed = unsaved(win);
  return { leaving: typed.leaving, focus: () => win.body.querySelector('textarea')?.focus({ preventScroll: true }) };
}
export const board: Screen = { kind: 'board-edit', box: [210, 96, 540, 450], title: BOARD.title, who: 'staff', fill };
