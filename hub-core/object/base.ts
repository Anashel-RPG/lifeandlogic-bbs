// follows: owner, simple, proof
import { DurableObject } from 'cloudflare:workers';
import { refuse, type Refusal } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import { failed, follow, log } from '#hub-core/log';
import { accountOf } from '#hub-core/object/name';
import { waitAfter } from '#hub-core/object/wait';
import { runSteps, type Already, type Step } from '#hub-core/steps';

/**
 * One thing an object does to itself later. It reads the state as it is when it runs, bears being run twice, and answers with
 * the time it must run again, or null when nothing is left. `seconds` is the limit of one try, 600 at most.
 * It gives the signal to its calls outside. After a wait it says `signal.throwIfAborted()` before it writes, because its time may be over.
 */
export interface Job { readonly seconds: number; run(signal: AbortSignal): number | null | Promise<number | null> }

/** What is owed: `at` is asked for and not begun. `retry` is begun and not finished: the job is running, was stopped, or failed. */
interface Due { at: number | null; retry: number | null; tries: number; since: number }
type List = Record<string, Due>;
const NEVER = Number.POSITIVE_INFINITY, HOUR = 3_600_000, LATE = 5_000, ONE_RING = 600; // seconds: the platform gives fifteen minutes
const dueOf = (d: Due): number => d.retry ?? d.at ?? NEVER;
const first = (list: List): number => Math.min(NEVER, ...Object.values(list).map(dueOf));
const asked = (at: number): Due => ({ at, retry: null, tries: 0, since: 0 });
/** One bad time in the list would hide all the others. Zero, a duration and a time in seconds are refused: the date falls between 2001 and 2255. */
function date(at: number): number {
  if (!(at > 1e12 && at < 9e12)) throw new RangeError('a job is asked for at a date in milliseconds, such as Date.now() + 60_000');
  return Math.ceil(at);
}

export abstract class BaseObject<Env = Cloudflare.Env> extends DurableObject<Env> {
  /** The tables, from the first day to now. A new line goes at the end. */
  static readonly STEPS: readonly Step[] = [];
  static readonly ALREADY: Already | undefined = undefined;
  /** No list was there when the object woke: it is new, or its class has just taken this base. */
  #unlisted: boolean;
  /** The time of the last ring. The platform takes an alarm asked for at this very time for the one that has just rung, and throws both away. */
  #rang = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const own = this.constructor as typeof BaseObject;
    this.#unlisted = ctx.storage.kv.get('due') === undefined;
    // « loading » is written by hub-core/object/copy: an older copy is loaded on the tables of its own day.
    if (own.STEPS.length) runSteps(ctx.storage, own.STEPS, { already: own.ALREADY, upTo: ctx.storage.kv.get<{ upTo?: string }>('loading')?.upTo, about: { object: own.name, owner: accountOf(ctx.id.name) } });
    const waited = ctx.storage.getAlarm(); // asked before the constructor of a class can ask for a job of its own
    void ctx.blockConcurrencyWhile(async () => {
      const alarm = await waited, due = this.#due();
      if (alarm !== null && this.#unlisted) this.#adopt(alarm);
      // The alarm that waits is left alone. It is set again only when it is late, or when the platform gave up on it, and then at a time of its own:
      // the platform does nothing when it hears the time that it keeps already.
      else if (first(due) < Math.max(alarm ?? NEVER, Date.now() - LATE)) this.#ring(due, alarm);
    });
  }

  /** An alarm with no list was set before this class had the base. It names no job, so each one runs once at its time. */
  #adopt(alarm: number): void {
    const due = this.#due();
    for (const job of Object.keys(this.jobs())) due[job] ??= asked(alarm);
    this.ctx.storage.kv.put('due', due);
    this.#ring(due); // a constructor that asked for a job of its own has just moved this alarm
    this.#unlisted = false;
  }

  /** What this object does later, by name. A name that was released stays: an object may still owe it. */
  protected jobs(): Readonly<Record<string, Job>> { return {}; }

  /**
   * Asks for a job, now or at a time, and keeps the earliest time asked for. With no wait between it and the change, both are kept or both are lost.
   * Call it before you write: a wrong name or a wrong time throws, and nothing has changed yet.
   */
  protected wakeFor(job: string, at: number = Date.now()): void {
    if (!Object.hasOwn(this.jobs(), job)) throw new ReferenceError(`jobs() has no « ${job} »`);
    const when = date(at), due = this.#due(), was = due[job];
    if (was && was.at !== null && was.at <= when) return;
    this.#save({ ...due, [job]: was ? { ...was, at: when } : asked(when) });
  }

  /** Refuses every account but the one in this object's name. First line of each public method: `const no = this.bindTo(account); if (no) return no;` */
  protected bindTo(account: string): Refusal | undefined {
    const mine = accountOf(this.ctx.id.name);
    return mine && mine === account ? undefined : refuse('NOT_FOUND');
  }

  /** The only alarm. Each job has its own try, its own time limit and its own next time. */
  override async alarm(info?: AlarmInvocationInfo): Promise<void> {
    // When an older alarm wakes the object, the constructor is told that none waits. The base never asked for the time of this ring.
    if (this.#unlisted && info && info.scheduledTime < first(this.#due())) this.#adopt(info.scheduledTime);
    this.#unlisted = false;
    this.#rang = info?.scheduledTime ?? 0;
    const jobs = this.jobs(), due = this.#due(), began = Date.now();
    this.#ring(due); // the platform has just used the one that waited
    const ready = Object.entries(due).filter(([, d]) => dueOf(d) <= began).sort(([, a], [, b]) => dueOf(a) - dueOf(b)).map(([name]) => name);
    for (const name of ready) {
      // A job that could pass the ten minutes of this ring waits for the next one, which comes at once.
      if (name !== ready[0] && (Date.now() - began) / 1000 + (jobs[name]?.seconds ?? 0) > ONE_RING) continue;
      await follow(undefined, () => this.#run(name, jobs[name])); // one number for all the lines of a job
    }
  }

  async #run(name: string, job: Job | undefined): Promise<void> {
    const began = Date.now(), was = this.#due()[name], about = { owner: accountOf(this.ctx.id.name), object: this.constructor.name, job: name };
    if (!was || dueOf(was) > began) return; // another ring has just taken it
    const tries = was.tries + 1, since = was.since || began;
    // The next try is written before the work, beside the time asked for. A stop in the middle loses nothing.
    this.#save({ ...this.#due(), [name]: { at: was.at !== null && was.at > began ? was.at : null, retry: began + waitAfter(tries), tries, since } });
    try {
      if (!job) throw new ReferenceError('no job has this name in the code');
      const again = await within(Math.min(job.seconds, ONE_RING), (signal) => job.run(signal));
      const next = again === null ? NEVER : date(again), { [name]: now, ...others } = this.#due(), at = Math.min(now?.at ?? NEVER, next);
      if (at !== NEVER) this.#save({ ...others, [name]: asked(at) });
      else if (now) this.#save(others); // a job that emptied the object leaves it empty
      log('job', { ...about, ms: Date.now() - began });
    } catch (e) {
      const due = this.#due(), now = due[name], ended = Date.now();
      if (now) this.#save({ ...due, [name]: { ...now, retry: ended + waitAfter(tries) } }); // a long try waits as long as a short one
      failed(ended - since >= HOUR ? 'OWED_LATE' : 'JOB_FAILED', e, { ...about, tries });
    }
  }

  /** Read in storage each time. A copy in memory would survive a transaction that was undone, and the next demand would be lost. */
  #due(): List { return this.ctx.storage.kv.get<List>('due') ?? {}; }

  /** The alarm is written only when the earliest time changes. */
  #save(due: List): void {
    const before = first(this.#due());
    this.ctx.storage.kv.put('due', due);
    if (first(due) !== before) this.#ring(due);
  }

  /** One alarm, at the earliest time that anything is due, or none. Nobody waits for it: a wait here would separate it from the change. */
  #ring(due: List, kept: number | null = this.#rang): void {
    const next = first(due);
    void (next === NEVER ? this.ctx.storage.deleteAlarm() : this.ctx.storage.setAlarm(next === kept ? next + 1 : next));
  }
}
