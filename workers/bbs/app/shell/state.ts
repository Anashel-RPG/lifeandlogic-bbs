// follows: simple
// What the shell holds while the page is open: the windows from the back to the front, and what they show. Nothing here is a record: the account keeps the layout.
import type { Look } from '../../src/shapes/base';
import type { Hello } from '../../src/shapes/sign';
import type { Command, Drawn, Given, Ground, Place, Rect, Screen, Win } from '../kit/types';
import { TOP, type Area, type Size } from './rules';

export interface Open {
  readonly key: string; readonly kind: string; readonly screen: Screen;
  readonly frame: HTMLElement; readonly body: HTMLElement; readonly heading: HTMLElement;
  given: Given; win: Win; life: AbortController; drawn: Drawn;
  /** Its place when it is neither zoomed, minimized nor rolled up. */
  rect: Rect;
  zoomed: boolean; small: boolean; shaded: boolean; split: number | null;
  /** False once a person gave it a place: it no longer grows by itself. */
  fresh: boolean;
  /** The size of a card, while the window shows one. `rect` keeps the size that it has afterwards. */
  card: readonly [number, number] | null;
  /** Where the focus goes back when it closes. */
  from: Element | null;
  filling: Promise<void>;
}

/** Nobody resizes it, zooms it or rolls it up. */
export const isFixed = (o: Pick<Open, 'screen' | 'card'>): boolean => o.screen.fixed === true || o.card !== null;
export const isZoomed = (o: Pick<Open, 'zoomed' | 'card'>): boolean => o.zoomed && o.card === null;

interface State {
  /** `layer` holds the windows, and `ground` is behind them. */
  stage: HTMLElement; layer: HTMLElement; ground: HTMLElement; behind: Ground | null; look: Look; size: Size; hello: Hello | null;
  windows: Open[]; screens: Map<string, Screen>; commands: Command[];
}
const none = (): HTMLElement => document.createElement('div');
export const S: State = { stage: none(), layer: none(), ground: none(), behind: null, look: 'stripes', size: 'wide', hello: null, windows: [], screens: new Map(), commands: [] };

const endOf = (id: string): number => { const bar = document.getElementById(id); return bar?.offsetHeight ? bar.offsetTop + bar.offsetHeight : 0; };
/** The menu bar is as high as in the model, but on a tablet, where a finger needs more. */
export const forFinger = (): boolean => endOf('menubar') > 30;
/** What the windows have. The words for everybody stand under the menu bar for as long as they last, and no window leaves its title behind them. */
export const area = (): Area => ({ width: S.stage.clientWidth, height: S.stage.clientHeight, top: Math.max(endOf('notice'), forFinger() ? endOf('menubar') : TOP) });
export const frontOne = (): Open | null => S.windows.at(-1) ?? null;
export const byKey = (key: string): Open | null => S.windows.find((o) => o.key === key) ?? null;
export const ofNode = (node: Element | null): Open | null => { const frame = node?.closest('.window'); return S.windows.find((o) => o.frame === frame) ?? null; };
export const isMember = (): boolean => S.hello?.me?.standing === 'member';
export const isStaff = (): boolean => isMember() && S.hello?.me?.operator === true;

/** Where the person is: the window at the front, or the background when they are there, and what is chosen. */
export function placeNow(from: Element | null = null): Place {
  if (from && S.behind && S.ground.contains(from)) return { win: null, kind: 'ground', given: {}, chosen: S.behind.chosen(), from };
  const o = ofNode(from) ?? frontOne(), own = from?.closest<HTMLElement>('[data-item]')?.dataset['item'];
  const chosen = o ? o.drawn.chosen?.() ?? [...o.body.querySelectorAll<HTMLElement>('[data-item].selected')].map((n) => n.dataset['item']!) : [];
  return { win: o?.win ?? null, kind: o?.kind ?? '', given: o?.given ?? {}, chosen: chosen.length || !own ? chosen : [own], from };
}

/** Told to the layout, the menus and the phone's bar when a window opens, closes, moves or comes to the front. */
type Moment = 'windows' | 'place' | 'look';
const heard = new Set<(what: Moment) => void>();
export const onShell = (fn: (what: Moment) => void): void => void heard.add(fn);
export const tellShell = (what: Moment): void => { for (const fn of heard) fn(what); };
