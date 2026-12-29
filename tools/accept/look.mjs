// follows: simple
// A person changes the look, and gets their settings and windows back after the line.
import { until } from './ground.mjs';

export async function wear(seat, look) {
  await seat.ask('PUT /api/desk/settings', {}, { look });
  await until(`the look ${look}`, () => seat.page.eval((l) => !!document.querySelector(`#stage.${l}, .${l}`), look), 5000).catch(() => seat.reload());
  await until(`the look ${look}`, () => seat.page.eval((l) => !!document.querySelector(`#stage.${l}, .${l}`), look), 5000);
}
/** Does something, then gives the settings of that person back, whatever happened. */
export async function lending(seat, act) {
  const { settings } = await seat.ask('GET /api/desk');
  try { return await act(settings); } finally { await seat.ask('PUT /api/desk/settings', {}, settings).catch(() => {}); }
}
export const near = (a, b, by = 1) => a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) <= by);
/** What this page read leaves for the board a moment later. Before a script marks a post again by a door, that must have left, or it would come after and win. */
export const marksLeft = (seat) => until('the marks that this page keeps have left', () => seat.page.eval(() => !Object.keys(localStorage).some((k) => k.startsWith('bbs.marks.'))));
