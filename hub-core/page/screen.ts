// follows: view, edge, shared
// What a screen shows, and when. It touches no page: the project gives one function that draws, so React and plain JavaScript use it alike.
import { newId, Trouble } from '#hub-core/page/request';

/** What a view's answer holds beside its figures: the moment they were true. A service of an earlier release may leave it out. */
export interface View { asOf?: number }

/**
 * « waiting »: nothing yet. « ready ». « empty »: the service says there is nothing. « old »: the last figures, too old or not renewed.
 * « failed »: no figure, and `why` says the trouble.
 */
export type State = 'waiting' | 'ready' | 'empty' | 'old' | 'failed';
export interface Shown<T> {
  state: State;
  data: T | null;
  /** To be shown beside the figures, as a date. Null: the service gave none, and the screen invents none. */
  asOf: number | null;
  /** A question is open: « asking », then « long » after four seconds. */
  wait: 'no' | 'asking' | 'long';
  why: Trouble | null;
}
export interface Screen {
  /** Shows one address for one person. Another address or another person erases the figures before anything is asked. */
  show(address: string, who: string): Promise<void>;
  /** Asks again. While a question is open, it gives back that same question. */
  again(): Promise<void>;
  /** The person signed out: the figures leave the screen now. */
  forget(): void;
  /** Runs once, later, unless the screen has ended. */
  after(ms: number, fn: () => void): void;
  /** Ends with the screen: give it to addEventListener and to a request of your own. */
  readonly signal: AbortSignal;
  /** The screen is left. Its question and its timers end, and nothing is drawn after. */
  end(): void;
}

const LONG = 4_000, MINUTE = 60_000;

export function openScreen<T extends View>(p: {
  read: (address: string, signal: AbortSignal) => Promise<T>;
  empty: (data: T) => boolean;
  draw: (shown: Shown<T>) => void;
  /** After how many milliseconds figures are called old, when nothing else renews them. */
  oldAfter?: number;
}): Screen {
  const life = new AbortController();
  let about = '', address: string | null = null, question = new AbortController(), open: Promise<void> | null = null;
  let data: T | null = null, none = false, aged = false, calm = () => {};
  let wait: Shown<T>['wait'] = 'no', why: Trouble | null = null;

  const state = (): State => (!data ? (why ? 'failed' : 'waiting') : why || aged ? 'old' : none ? 'empty' : 'ready');
  const draw = () => { if (!life.signal.aborted) p.draw({ state: state(), data, asOf: data?.asOf ?? null, wait, why }); };
  const erase = () => { calm(); data = null; none = aged = false; };
  const drop = () => { question.abort(); open = null; wait = 'no'; why = null; erase(); };

  function keep(got: T) {
    none = p.empty(got);
    data = got; why = null; aged = false;
    calm();
    if (!p.oldAfter || typeof got.asOf !== 'number') return;
    const until = Math.min(got.asOf, Date.now()) + p.oldAfter;
    // The timers of a computer that sleeps stop too, so the clock is read again each minute.
    const look = () => {
      const left = until - Date.now();
      if (left <= 0) { aged = true; return; }
      const timer = setTimeout(() => { look(); if (aged) draw(); }, Math.min(left, MINUTE));
      calm = () => clearTimeout(timer);
    };
    look();
  }

  async function ask(at: string): Promise<void> {
    const mine = question = new AbortController();
    const long = setTimeout(() => { wait = 'long'; draw(); }, LONG);
    mine.signal.addEventListener('abort', () => clearTimeout(long));
    let bug: { e: unknown } | null = null, got: T | null = null;
    wait = 'asking';
    try {
      draw();
      got = await p.read(at, mine.signal);
      if (mine.signal.aborted) return;
      if (!got || typeof got !== 'object') throw new Trouble('fault', 'BAD_ANSWER');
      keep(got);
      open = null; wait = 'no';
      draw();
      return;
    } catch (e) {
      if (mine.signal.aborted) return;
      if (!(e instanceof Trouble)) bug = { e };
      why = e instanceof Trouble ? e : new Trouble('fault', 'BAD_ANSWER');
      // 429 says « later » to somebody who has the right. Any other refusal takes the figures away.
      if (why.kind === 'refused' && why.status !== 429) erase();
      // Figures that `draw` cannot show are not kept.
      if (bug && got && data === got) erase();
    } finally { clearTimeout(long); }
    open = null; wait = 'no';
    draw();
    if (bug) throw bug.e;
  }

  const again = (): Promise<void> => {
    if (address === null || life.signal.aborted) return Promise.resolve();
    if (wait !== 'no') return open ?? Promise.resolve();
    return open = ask(address);
  };
  return {
    again,
    show(at, who) {
      const next = JSON.stringify([at, who]);
      if (next !== about) { drop(); about = next; address = at; }
      return again();
    },
    forget() { drop(); about = ''; address = null; why = new Trouble('refused', 'SIGN_IN'); draw(); },
    after(ms, fn) {
      if (life.signal.aborted) return;
      const timer = setTimeout(fn, ms);
      life.signal.addEventListener('abort', () => clearTimeout(timer));
    },
    signal: life.signal,
    end() { life.abort(); drop(); },
  };
}

/** One value that a person changes: a switch, a name, a filter that is kept. « uncertain »: the answer was lost, and `again` sends the same id. */
export interface Chosen<V> { value: V; state: 'saved' | 'saving' | 'uncertain' | 'refused'; why: Trouble | null }
export interface Choice<V> {
  /** Shows the value at once, then sends it. One write travels at a time, and only the last value waits behind it. A lost write goes again first. A 401 drops the value that waits. */
  set(value: V): void;
  /** Sends an uncertain write again, with its id, then the value that waits behind it. */
  again(): void;
  /** A view brought this value. It is taken only when the view is later than the last write that was saved. */
  heard(value: V, asOf: number | null): void;
  /** The screen is left: nothing is drawn after, and a value that waits still leaves. */
  end(): void;
  /** The person signed out: a value that waits never leaves under the next person's name. */
  forget(): void;
}

export function openChoice<V>(p: {
  value: V;
  asOf: number | null;
  /** The answer gives « asOf », the moment of the change on the service's clock. */
  write: (value: V, id: string) => Promise<View | null>;
  draw: (chosen: Chosen<V>) => void;
}): Choice<V> {
  type Wish = { value: V; id: string };
  let saved = p.value, savedAt = p.asOf ?? 0;
  let next: Wish | null = null, doubt: Wish | null = null, busy = false, ended = false, gone = false;
  const draw = (chosen: Chosen<V>) => { if (!ended) p.draw(chosen); };

  async function leave(): Promise<void> {
    if (busy) return;
    busy = true;
    let bug: { e: unknown } | null = null;
    try {
      while (!gone && (doubt || next)) {
        // A lost write goes again first. Once the service has filed its id, a late copy of it can no longer undo the newer value.
        const second = doubt !== null, wish = (doubt ?? next) as Wish;
        if (!second) next = null as Wish | null;
        let why: Trouble | null = null;
        try {
          const got = await p.write(wish.value, wish.id);
          saved = wish.value; savedAt = Math.max(savedAt, got?.asOf ?? 0); doubt = null;
        } catch (e) {
          if (!(e instanceof Trouble)) bug = { e };
          why = e instanceof Trouble ? e : new Trouble('fault', 'BAD_ANSWER', { uncertain: true });
          doubt = why.uncertain ? wish : null;
        }
        if (why?.status === 401) next = null as Wish | null; // what waits would hear the same, or leave under the next person's name
        if (next && !(second && doubt)) continue;
        if (doubt) { draw({ value: (next ?? doubt).value, state: 'uncertain', why }); break; }
        draw({ value: saved, state: why ? 'refused' : 'saved', why });
      }
    } finally { busy = false; }
    if (bug) throw bug.e;
  }
  const send = (value: V) => { draw({ value, state: 'saving', why: null }); void leave(); };
  return {
    set(value) { if (!gone) { next = { value, id: newId() }; send(value); } },
    again() { if (doubt && !busy && !gone) send((next ?? doubt).value); },
    heard(value, asOf) {
      if (busy || doubt || asOf === null || asOf <= savedAt) return;
      saved = value; savedAt = asOf;
      draw({ value, state: 'saved', why: null });
    },
    end() { ended = true; },
    forget() { ended = gone = true; },
  };
}
