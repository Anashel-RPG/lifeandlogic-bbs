// follows: simple
// What the film asks of the light of the projector.
import type { Room } from './plates.js';

export interface Machine {
  setFilm(film: HTMLCanvasElement, how: { readonly live: boolean }): void;
  set(light: Readonly<Record<string, number>>): void;
  render(now: number): void;
  filmChanged(): void;
  destroy(how?: { readonly lose: boolean }): void;
}
export function create(asked: { readonly canvas: HTMLCanvasElement; readonly background: Room; readonly maxDpr: number; readonly anchor: number[] }): Machine;
