// follows: proof, place, simple
// The clock of a Worker in the practice place. The tool puts this file in front of the built Worker. The source of the product never sees it.
// What the page, the network and R2 say of the time stays real: only `Date` inside our Workers moves.
//
// Three states: real (the computer's time) · moved (it runs, so many milliseconds away) · held (it stands still).
// While the clock is not real, an alarm is written a century later for the platform, which then never rings it alone. The tool rings it when our clock reaches it.
const Real = globalThis.Date, CENTURY = 3_155_760_000_000;
/** index.mjs writes the first state in front of the bundle, so an object that wakes during the start already has the right time. */
const state = { moved: 0, held: null, ...globalThis.practiceClock };

export const now = () => state.held ?? Real.now() + state.moved;
export const isReal = () => state.held === null && state.moved === 0;
export const stateOf = () => ({ ...state });
export function setClock(next) { state.moved = next.moved; state.held = next.held; }

globalThis.Date = new Proxy(Real, {
  construct: (target, given, asked) => Reflect.construct(target, given.length ? given : [now()], asked),
  apply: () => new Real(now()).toString(),
  get: (target, name) => (name === 'now' ? now : Reflect.get(target, name)),
});

const encoded = (at) => at > Real.now() + CENTURY / 2;
/** The two methods of the platform that hold an alarm, changed once for every object of this Worker. */
let native = null;
export function mindAlarms(storage) {
  if (native) return;
  const proto = Object.getPrototypeOf(storage);
  native = { get: proto.getAlarm, set: proto.setAlarm };
  proto.setAlarm = function setAlarm(at, how) { const t = Number(at); return native.set.call(this, isReal() || encoded(t) ? t : t + CENTURY, how); };
  proto.getAlarm = async function getAlarm(how) { const t = await native.get.call(this, how); return t !== null && encoded(t) ? t - CENTURY : t; };
}
/** Writes the alarm that waits again, by the rule of the clock as it is now. Called for every object when the clock leaves or takes the real time. */
export async function minded(storage) { const at = await storage.getAlarm(); if (at !== null) await storage.setAlarm(at); return at; }

/** The platform dates the last sign of life of a line by itself, in the computer's time. It is given in the time of our clock, so its age stays true.
 *  While the clock is held, each line that gave a sign gives it now: no line falls while the time stands still. */
let beatOf = null;
export function mindBeats(ctx) {
  if (beatOf) return;
  const proto = Object.getPrototypeOf(ctx);
  beatOf = proto.getWebSocketAutoResponseTimestamp;
  proto.getWebSocketAutoResponseTimestamp = function getWebSocketAutoResponseTimestamp(line) {
    const at = beatOf.call(this, line);
    return at && !isReal() ? new Real(state.held ?? at.getTime() + state.moved) : at;
  };
}
