// follows: proof, place
// What the tool adds around a built Worker of the practice place: each object class can also show its tables and ring its alarm,
// and one private entrypoint, PracticeHand, answers the hand. No deploy reads this file: only tools/practice/build.mjs names it.
import { WorkerEntrypoint } from 'cloudflare:workers';
import { isReal, mindAlarms, mindBeats, minded, now, setClock, stateOf } from './clock.mjs';

/** id -> name, and how many times each object was born. The platform forgets the name of an object that is asked by its id. */
const names = new Map(Object.entries(globalThis.practiceNames ?? {})), births = new Map();
const quoted = (name) => `"${name.replaceAll('"', '""')}"`;

/** The same class, with the same name and the same steps. */
export function known(Own, className) {
  return { [className]: class extends Own {
    #ringing = null;
    constructor(ctx, env) {
      mindAlarms(ctx.storage);
      mindBeats(ctx);
      super(ctx, env);
      const id = String(ctx.id), key = `${className}/${id}`;
      if (ctx.id.name !== undefined) names.set(key, ctx.id.name);
      births.set(key, (births.get(key) ?? 0) + 1);
    }

    /** Every table with its rows, every entry, and the alarm. The platform's own tables are left out. */
    async practiceDump() {
      const { sql, kv } = this.ctx.storage, tables = {};
      for (const { name } of sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND substr(name, 1, 4) <> '_cf_' AND substr(name, 1, 7) <> 'sqlite_' ORDER BY rowid").toArray())
        try { tables[name] = sql.exec(`SELECT * FROM ${quoted(name)}`).toArray(); } catch (e) { tables[name] = [{ unreadable: String(e?.message) }]; }
      return { tables, entries: Object.fromEntries(kv.list()), alarm: await this.ctx.storage.getAlarm() };
    }
    practiceMind() { return minded(this.ctx.storage); }
    practiceDue() { return this.ctx.storage.getAlarm(); }

    /** Runs the alarm as the platform does, one at a time. When it fails or is cut, it is there again. One that is due after `upTo` waits. */
    async practiceRing(retry = 0, upTo = null) {
      while (this.#ringing) await this.#ringing;
      const work = this.#ring(retry, upTo);
      this.#ringing = work.catch(() => undefined);
      try { return await work; } finally { this.#ringing = null; }
    }
    async #ring(retry, upTo) {
      const { storage } = this.ctx, due = await storage.getAlarm();
      if (due === null || (upTo !== null && due > upTo)) return null;
      await storage.deleteAlarm();
      try {
        await this.alarm?.({ retryCount: retry, isRetry: retry > 0, scheduledTime: due });
      } catch (e) {
        if (await storage.getAlarm() === null) await storage.setAlarm(due);
        throw e;
      }
      return due;
    }
  } }[className];
}

/** `spaces`: className -> the name of its binding. `own`: what the Worker exports. */
export const handOf = (spaces, own) => class PracticeHand extends WorkerEntrypoint {
  /** By its name when it is known, so the object that wakes knows its own name too. */
  #stub(className, { id, name }) {
    const space = this.env[spaces[className]];
    if (!space) throw new ReferenceError(`no class « ${className} » in this Worker: it has ${Object.keys(spaces).join(', ') || 'none'}`);
    const known = name ?? names.get(`${className}/${id}`);
    return known === undefined ? space.get(space.idFromString(id)) : space.getByName(known);
  }
  clock(next) { if (next) setClock(next); return { ...stateOf(), now: now(), real: isReal() }; }
  names() { return { names: Object.fromEntries(names), births: Object.fromEntries(births) }; }
  nameOf(className, id) { return names.get(`${className}/${id}`) ?? null; }
  call(className, which, method, args) { return this.#stub(className, which)[method](...args); }
  bound(binding, method, args) {
    const it = this.env[binding];
    if (!it) throw new ReferenceError(`no binding « ${binding} »`);
    return it[method](...args);
  }
  async scheduled(cron) {
    if (typeof own.default?.scheduled !== 'function') throw new ReferenceError('this Worker has no scheduled job');
    await own.default.scheduled({ cron, scheduledTime: now(), noRetry() {} }, this.env, this.ctx);
  }
};
