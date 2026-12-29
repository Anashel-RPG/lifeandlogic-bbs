// follows: proof, view
// The whole page of the board, on the small page of `screen.ts`, with an invented member who has nothing yet. Import it before any other file of the page.
import { board, key, moment } from './screen';
import type { DateRow } from '../../workers/bbs/src/shapes/dates';
import type { Settings } from '../../workers/bbs/src/shapes/desk';
import type { Me } from '../../workers/bbs/src/shapes/sign';
import { parts } from '../../workers/bbs/app/parts';
import { start } from '../../workers/bbs/app/shell';

export const ada: Me = { id: 'p_ada', name: 'Ada Lark', standing: 'member', operator: false, lang: 'en', look: 'stripes', icons: 'workshop', session: 's-1', signedIn: 0 };
let settings: Settings = {
  look: 'stripes', icons: 'workshop', lang: 'en', remember: true, single: false, autoplay: false, ownLook: false, sound: false, textSize: 100, zone: 'UTC', listed: false, online: false, chat: false, deskIcons: {},
};
const nobody = { rows: [], next: null };

/** Opens the page, and waits until its Desktop is there. `dates`: what the calendar holds. `doors`: more answers of the board. `asked`: every question that the page sent. */
export async function opened({ dates = [], doors = {} }: { readonly dates?: readonly DateRow[]; readonly doors?: Parameters<typeof board>[0] } = {}): Promise<{ readonly asked: readonly string[] }> {
  const { asked } = board({
    'GET /api/hello': () => ({ board: { name: 'The Harbour', signUps: true, contact: '', notice: null }, me: ada, release: 1, now: Date.now() }),
    'GET /api/desk': () => ({ settings, layouts: {}, shortcuts: [], mail: { unread: 0 }, dates: { today: 0 }, marks: [], seats: [], blocked: [] }),
    'GET /api/desk/board': () => ({ v: 1, conferences: [], rooms: [] }),
    'PUT /api/desk/settings': (change) => { settings = { ...settings, ...(change as Partial<Settings>) }; return settings; },
    'PUT /api/desk/layout': () => ({}), 'GET /api/people': () => nobody, 'GET /api/dates': () => ({ rows: dates, next: null }), ...doors,
  });
  const place = document.createElement('div');
  place.id = 'board';
  document.body.append(place);
  await start(parts);
  if (front() !== 'desktop') throw new Error(`the page did not open: ${document.body.textContent}`);
  return { asked };
}
/** The window that is in front, by its kind, and its frame. */
export const windowNow = (): HTMLElement => document.querySelector<HTMLElement>('.window.active')!;
export const front = (): string => windowNow().dataset['win'] ?? '';
/** Escape, until the Desktop is in front. It gives the window that was in front at first. */
export async function home(): Promise<string> {
  const was = front();
  for (let i = 0; i < 9 && front() !== 'desktop'; i++) { key('Escape'); await moment(); }
  if (front() !== 'desktop') throw new Error(`« ${front()} » does not close with Escape`);
  return was;
}
