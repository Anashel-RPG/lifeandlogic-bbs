// follows: proof, place
// The practice tool requests copies from the named objects in COPIED before Watch counts both buckets and reports to telemetry.
//   import { censusNow } from './census.mjs';
//   const night = await censusNow(place);        place: what startPlace() gave. It answers « 2026-12-27 », the night that the page « Files » then shows
// The clock does not move. A night is counted once: for one more night, `await place.clock.move(86_400_000)` rings the copies and the census by themselves, the next morning.
const COPIED = ['Board', 'Conference', 'Desk', 'Directory', 'Index', 'Person', 'Room'], WATCH = ['Watch', 'watch'];

export async function censusNow(place, { seconds = 60 } = {}) {
  const all = (await place.objects()).filter((one) => one.name && COPIED.includes(one.class));
  for (const { class: className, name } of all) {
    const said = await place.hand.call(className, name, 'copyNow');
    if (said?.refused) throw new Error(`${className}: no copy, ${said.refused}`);
  }
  // A new practice board may have no Watch yet. This call starts it even if no failure has triggered an alert.
  await place.hand.call(...WATCH, 'now', 'watch');
  await place.hand.call(...WATCH, 'wakeFor', 'look');
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    const { entries } = await place.hand.call(...WATCH, 'practiceDump');
    if (entries.census?.told && !entries.census.walk) return entries.census.told;
    await new Promise((go) => { setTimeout(go, 500); });
  }
  throw new Error(`the census was not told in ${seconds} seconds. place.lines says why`);
}
