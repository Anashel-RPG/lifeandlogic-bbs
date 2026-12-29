// follows: simple
// The map of a folder: one pin for each file that has a place, and the countries under it. The dots of the land come from the portal once.
import type { PortalFile } from '../../src/shapes/agent';
import { h, on } from '../kit/dom';
import { apart, countries, landOf, MAP, onMap, type Dot } from './rules';

let land: readonly Dot[] = [], asking: Promise<void> | null = null;
export const dots = (): readonly Dot[] => land;
/** One question for the page, whatever the number of windows. Without its answer the pins stand on a plain ground, and the next window asks again. */
export function askLand(at: string, signal: AbortSignal): Promise<void> {
  if (land.length) return Promise.resolve();
  return (asking ??= fetch(`${at}a/land.txt`, { signal }).then((r) => (r.ok ? r.text() : '')).then((text) => { land = landOf(text); }).catch(() => undefined).finally(() => { asking = null; }));
}

export interface WorldMap { readonly node: HTMLElement; draw(shown: readonly PortalFile[], all: readonly PortalFile[], country: string): void }
/** `pins`: the list whose rows are the pins. `chose`: a country was pressed, and the same one again takes it off. */
export function mapOf(pins: HTMLElement, chose: (country: string) => void, signal: AbortSignal): WorldMap {
  const ground = h('canvas', { 'aria-hidden': 'true' }), world = h('div', { class: 'world' }, ground, pins), lands = h('div', { class: 'lands' }), node = h('div', { class: 'atlas' }, world, lands);
  let last: Parameters<WorldMap['draw']> | null = null;
  function draw(...now: Parameters<WorldMap['draw']>): void {
    last = now;
    const [shown, all, country] = now, wide = world.clientWidth, k = wide / MAP.wide, high = MAP.high * k, g = ground.getContext('2d');
    if (!wide || !g) return;
    const sharp = Math.min(2, devicePixelRatio || 1), r = Math.max(1.4, 2.9 * k);
    world.style.height = `${high}px`;
    ground.width = wide * sharp; ground.height = high * sharp;
    g.scale(sharp, sharp);
    g.fillStyle = '#23794a';
    for (const [x, y] of land) g.fillRect(x * k - r, (y - MAP.top) * k - r, r * 2, r * 2);
    const placed = shown.filter((file) => file.at), spots = placed.map((file): Dot => { const [x, y] = onMap(file.at!); return [x * k, (y - MAP.top) * k]; });
    const stand = apart(spots, wide < 520 ? 26 : 21, wide, high);
    g.strokeStyle = '#e9fff0'; g.lineWidth = 1;
    placed.forEach((file, i) => {
      const [x, y] = spots[i]!, [px, py] = stand[i]!, pin = pins.querySelector<HTMLElement>(`[data-item="${CSS.escape(`file:${file.id}`)}"]`);
      g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke();
      if (!pin) return;
      pin.style.left = `${px}px`; pin.style.top = `${py}px`;
      pin.classList.toggle('far-side', px > wide * 0.6);
    });
    const had = lands.contains(document.activeElement);
    lands.replaceChildren(...countries(all).map(([name, count]) => h('button', { type: 'button', class: 'bare', data: { country: name }, 'aria-pressed': String(country === name) }, h('span', {},
      name), h('b', {}, String(count)))));
    if (had) (lands.querySelector<HTMLElement>('[aria-pressed=true]') ?? lands.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
  }
  on(lands, 'click', (e) => { const name = (e.target as Element).closest<HTMLElement>('[data-country]')?.dataset['country']; if (name) chose(name); }, signal);
  const sized = new ResizeObserver(() => { if (last) draw(...last); });
  sized.observe(node);
  signal.addEventListener('abort', () => sized.disconnect());
  return { node, draw };
}
