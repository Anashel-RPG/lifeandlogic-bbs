// follows: proof, owner
// The end of a person, and the end of a run: what the test made is removed, then the accounts.
import { ask } from './ask.mjs';
import { until } from './ground.mjs';

/** Deletes the account of this seat by the doors, and gives the number of the receipt. */
export async function goodbye(seat) { const { name } = await seat.me(), { number } = await seat.ask('POST /api/leave', {}, { sure: name }); return number; }
/** The receipt, once every store was visited. Nobody is signed in to read it. */
export const receipt = (site, number, ms = 600_000) =>
  until('the end of the receipt',
    async () => { const { json } = await ask(`${site}/api/receipts/${number}`); return json?.ended && json.stores.every((s) => s.visited) && json; }, ms, 3000);
/** Conferences, rooms and dates made by this run. Whoever made one removes it, then A, the operator, does: « not found » to A alone can also mean a private one of somebody else.
 *  One is gone when somebody removed it, or when nobody finds it. */
export async function clear(seat, seats = { [seat.who]: seat }) {
  const { conferences, rooms, dates, of } = seat.place.made, left = [];
  const remove = async (kind, id, act) => { const who = of[id] ?? seat.who, own = seats[who] ??= await seat.place.sit(who, 'computer'), said = [];
    for (const s of new Set([own, seat])) said.push((await act(s)).status);
    if (!said.includes(200) && said.some((n) => n !== 404)) left.push(`${kind} ${id}`); };
  for (const id of dates) await remove('date', id, (s) => s.door('DELETE /api/dates/:id', { id }, {}));
  for (const id of rooms) await remove('room', id, (s) => s.door('DELETE /api/rooms/:id', { id }, {}));
  for (const id of conferences) await remove('conference', id, (s) => s.door('DELETE /api/conferences/:id', { id }, { sure: true }));
  return left;
}
/** The end of a run. `accounts`: the people of the test leave too, the operator last. It says what it did, or stops with what is left.
 *  Somebody whose session has ended signs in again. When they cannot, this stops: the run says « NOT removed », and its code is not 0. */
export async function finish(place, { accounts }) {
  const { conferences, rooms, dates, of } = place.made, many = conferences.length + rooms.length + dates.length, done = [], seats = {};
  if (!many && !accounts) return 'nothing to remove';
  // Everybody is there before anything leaves: a hidden thing is found by the one who made it, and by nobody else.
  for (const who of new Set(['a', ...Object.values(of).filter((one) => place.settings.people[one]), ...(accounts ? ['b', 'c'] : [])])) {
    const seat = seats[who] = await place.sit(who, 'computer'); await seat.goto('/'); if ((await seat.ask('GET /api/hello')).me) continue;
    await seat.signIn().catch((error) => { throw new Error(`${who.toUpperCase()} has no session, and cannot sign in again: ${error.message}`); });
    done.push(`${who.toUpperCase()} signed in again`); }
  const left = await clear(seats.a, seats); if (left.length) throw new Error(`${left.length} things stay: ${left.slice(0, 4).join(', ')}`);
  done.push(`${many} conferences, rooms and dates removed`);
  if (accounts) for (const who of ['c', 'b', 'a']) {
    const paper = await receipt(place.site, await goodbye(seats[who])), stay = paper.stores.reduce((n, s) => n + s.left, 0);
    if (stay) throw new Error(`${stay} things of ${who.toUpperCase()} stay`); done.push(`${who.toUpperCase()} left, receipt ${paper.number}`);
  }
  return done.join(' · ');
}
