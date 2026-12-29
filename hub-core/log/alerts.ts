// follows: queue, apart, binding
// Above, what a project says when something fails. Below, the life of an alert in the watch object.
import { ask, type Answer } from '#hub-core/door/private';
import { log, words } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import { forgetOnce, once } from '#hub-core/object/once';
import { addOwed, nextOwed, type Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { Closed } from '#hub-core/vault/ring';

const { failed } = words({ codes: ['ALERT_UNSENT'] });
const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** An alert waits this long for the others of its kind, then its mail is written. A repair is said after this long without a new failure. */
const GATHER = 30 * SECOND, QUIET = 15 * MINUTE;
/** So many mails an hour for one code. After them, its new subjects are gathered. */
const LETTERS = 3;

/** What the reader of the mail learns, and the smallest act that repairs it. Both are written in the code, so no word of a person is in them. */
export interface Sentence { readonly says: string; readonly repair: string }
/** `subject` is a number of ours that names no person. `at` is when it failed. `act` is the same at each try, so a second delivery is not counted. */
export interface Report extends Sentence { readonly code: string; readonly subject: string; readonly count?: number; readonly at?: number; readonly act?: string }
export interface Settled { readonly code: string; readonly subject: string; readonly at?: number }
/** What the watch object offers to each project. */
export interface WatchDoor {
  report(alert: Report, number?: string): Answer<boolean>;
  settled(end: Settled, number?: string): Answer<boolean>;
}

const CODE = /^[A-Z][A-Z_]{2,39}$/;
/** A name of ours: `copy.pictures`, `account-7`, a UUID. An address, a sentence, figures alone (a phone) and a run of 25 letters and figures (a key) do not pass. */
const SUBJECT = /^(?![\d.-]*$)(?!.*[a-z\d]{25})\w[\w.-]{0,79}$/i;
/** An alert is never refused. What is badly written in it is replaced, and the alert goes on. */
export const subjectOf = (given: unknown): string => (typeof given === 'string' && SUBJECT.test(given) ? given : 'bad_subject');
const isSentence = (text: unknown): text is string => typeof text === 'string' && text.length > 9 && text.length <= 300 && !/[@\n]|:\/\//.test(text);

// ── In a project ──

/** The step that an object adds to its list, with OWED, before it says a fault. `count` has not left yet. `sending` left under `act`, and nobody has said yes. */
export const FAULTS: Step = {
  name: 'faults',
  sql: `CREATE TABLE faults (code TEXT NOT NULL, subject TEXT NOT NULL, count INTEGER NOT NULL, at INTEGER NOT NULL, open INTEGER NOT NULL,
    told INTEGER NOT NULL DEFAULT 0, act TEXT, sending INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (code, subject)) WITHOUT ROWID`,
};
interface Fault extends Record<string, SqlStorageValue> { count: number; at: number; open: number; told: number; act: string | null; sending: number }

/** The project's closed list: `export const { fault, repaired, toWatch, report, settled } = alertsOf({ COPY_FAILED: { says, repair } })`. A code with no sentence does not compile. */
export function alertsOf<const L extends Readonly<Record<string, Sentence>>>(list: L) {
  type Code = keyof L & string;
  for (const [code, { says, repair }] of Object.entries(list)) {
    if (!CODE.test(code) || !isSentence(says) || !isSentence(repair)) throw new RangeError(`the alert « ${code} » needs a code in capitals and two sentences of 300 characters at most, with no address`);
  }
  const sentenceOf = (code: string): Sentence => list[code] ?? { says: 'This code is no longer in the list of its project.', repair: 'Read the log of the project at this time.' };
  const owe = (sql: SqlStorage, code: string, subject: string): number => {
    addOwed(sql, 'alert', `${code} ${subject}`, code);
    return nextOwed(sql)!;
  };
  const once = async (code: string, subject: string, send: () => Promise<unknown>): Promise<void> => {
    try { await ask(send, 10, 'watch'); } catch (e) { failed('ALERT_UNSENT', e, { kind: code, source: subjectOf(subject) }); }
  };
  return {
    /** In an object, in the same stretch as the failure: `this.wakeFor('outbox', fault(sql, 'COPY_FAILED', id))`. Failures are added up here and leave once a minute. */
    fault(sql: SqlStorage, code: Code, subject: string, count = 1): number {
      const name = subjectOf(subject);
      sql.exec(
        `INSERT INTO faults (code, subject, count, at, open) VALUES (?, ?, ?, ?, 1)
         ON CONFLICT (code, subject) DO UPDATE SET count = count + excluded.count, at = excluded.at, open = 1`, code, name, count, Date.now(),
      );
      return owe(sql, code, name);
    },
    /** After each success of the same work. It costs one row read when nothing was open, and gives null. */
    repaired(sql: SqlStorage, code: Code, subject: string): number | null {
      const name = subjectOf(subject);
      const { rowsWritten } = sql.exec('UPDATE faults SET open = 0, at = ? WHERE code = ? AND subject = ? AND open = 1', Date.now(), code, name);
      return rowsWritten ? owe(sql, code, name) : null;
    },
    /** The handler of the kind « alert »: `outbox(sql, { alert: toWatch(sql, this.env.WATCH) })`. */
    toWatch: (sql: SqlStorage, watch: WatchDoor): Handler => async ({ target }) => {
      const [code, subject] = target.split(' ') as [string, string];
      const read = (): Fault => sql.exec<Fault>('SELECT count, at, open, told, act, sending FROM faults WHERE code = ? AND subject = ?', code, subject).one();
      const put = (set: string, ...values: SqlStorageValue[]): void => void sql.exec(`UPDATE faults SET ${set} WHERE code = ? AND subject = ?`, ...values, code, subject);
      const was = read();
      if (was.told + MINUTE > Date.now()) return { again: was.told + MINUTE };
      // What leaves is set apart under one act. A try that is made again gives the same act and the same count.
      if (!was.act && was.count) put('act = ?, sending = count, count = 0', crypto.randomUUID());
      const { act, sending, at } = read();
      if (act) {
        await ask(() => watch.report({ ...sentenceOf(code), code, subject, count: sending, at, act }), 10, 'watch');
        put('act = NULL, sending = 0, told = ?', Date.now());
      }
      const now = read();
      if (now.count) return void owe(sql, code, subject); // these failed since: a new debt, with its own age. A storm that lasts a day is not a report that is a day late
      if (!now.open) {
        await ask(() => watch.settled({ code, subject, at: now.at }), 10, 'watch');
        put('told = ?', Date.now());
      }
      sql.exec(`DELETE FROM faults WHERE open = 0 AND count = 0 AND act IS NULL AND told < ? AND NOT EXISTS (SELECT 1 FROM owed WHERE kind = 'alert' AND target = faults.code || ' ' || faults.subject)`, Date.now() - DAY);
    },
    /** From a door with no object: `ctx.waitUntil(report(env.WATCH, 'PAYMENT_DOWN', 'payments'))`. One try. It never throws, and our log has what could not leave. */
    report: (watch: WatchDoor, code: Code, subject: string, count = 1): Promise<void> =>
      once(code, subject, () => watch.report({ ...sentenceOf(code), code, subject, count, at: Date.now(), act: crypto.randomUUID() })),
    settled: (watch: WatchDoor, code: Code, subject: string): Promise<void> => once(code, subject, () => watch.settled({ code, subject, at: Date.now() })),
  };
}

// ── In the watch object ──

/** The step of the watch object, after ONCE. `fact` is the time of the last thing the project said. `opened`, `settled` and `told` are read on our own clock. */
export const ALERTS: Step = {
  name: 'alerts',
  sql: `CREATE TABLE alerts (project TEXT NOT NULL, code TEXT NOT NULL, subject TEXT NOT NULL, count INTEGER NOT NULL, since INTEGER NOT NULL, fact INTEGER NOT NULL,
      opened INTEGER NOT NULL, settled INTEGER, told INTEGER, says TEXT NOT NULL, repair TEXT NOT NULL, PRIMARY KEY (project, code, subject)) WITHOUT ROWID;
    CREATE TABLE letters (name TEXT PRIMARY KEY, key TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, sent INTEGER, why TEXT) WITHOUT ROWID`,
};

const timeOf = (at: unknown): number => (typeof at === 'number' && at > 0 ? Math.min(Math.ceil(at), Date.now()) : Date.now());

/** Opens an alert, or adds to the one that is open. Gives the time when the job « mail » must look, or null: `if (when) this.wakeFor('mail', when)`. */
export function raise(storage: DurableObjectStorage, project: string, given: Report): number | null {
  const { sql } = storage, now = Date.now(), at = timeOf(given.at), subject = subjectOf(given.subject), code = CODE.test(given.code) ? given.code : 'BAD_CODE';
  const count = Number.isInteger(given.count) && given.count! > 0 ? given.count! : 1;
  const [says, repair] = [given.says, given.repair].map((text) => (isSentence(text) ? text : 'The project gave no good sentence for this code.')) as [string, string];
  const act = typeof given.act === 'string' && /^[\w-]{1,64}$/.test(given.act) ? given.act : crypto.randomUUID();
  return once(storage, `${project}:${act}`, () => {
    const [row] = sql.exec<{ settled: number | null; fact: number }>('SELECT settled, fact FROM alerts WHERE project = ? AND code = ? AND subject = ?', project, code, subject);
    const back = row && row.settled !== null && at >= row.fact; // an older report that arrives late does not open what was repaired since
    // After its quiet time it is a new failure, and a mail names it again, even when another subject kept the code open all along.
    if (!row || (back && row.settled! + QUIET <= now)) {
      sql.exec('INSERT OR REPLACE INTO alerts (project, code, subject, count, since, fact, opened, says, repair) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', project, code, subject, count, at, at, now, says, repair);
      return now + GATHER;
    }
    sql.exec(
      `UPDATE alerts SET count = count + ?, fact = MAX(fact, ?), settled = ${back ? 'NULL' : 'settled'}, says = ?, repair = ? WHERE project = ? AND code = ? AND subject = ?`,
      count, at, says, repair, project, code, subject,
    );
    return back ? now + GATHER : null;
  }).answer;
}

/** The project, or a person, says that it is repaired. The mail waits for fifteen quiet minutes. */
export function settle(sql: SqlStorage, project: string, { code, subject, at }: Settled): number | null {
  const now = Date.now(), fact = timeOf(at);
  const { rowsWritten } = sql.exec('UPDATE alerts SET settled = ?, fact = ? WHERE project = ? AND code = ? AND subject = ? AND settled IS NULL AND fact <= ?', now, fact, project, String(code), subjectOf(subject), fact);
  return rowsWritten ? now + QUIET : null;
}

export const isOpen = (sql: SqlStorage, project: string, code: string, subject: string): boolean =>
  sql.exec('SELECT 1 FROM alerts WHERE project = ? AND code = ? AND subject = ? AND settled IS NULL', project, code, subject).toArray().length > 0;

/** All the alerts of one project under one code. The mail speaks of them together. `first` is the oldest one that no mail has named, `letters` the mails of the last hour, `hour` the oldest of them. */
interface Group extends Record<string, SqlStorageValue> {
  project: string; code: string; subjects: number; times: number; open: number; since: number; first: number | null; told: number | null; letters: number; hour: number | null; settled: number | null; says: string; repair: string;
}
const groupsOf = (sql: SqlStorage): Group[] => sql.exec<Group>(
  `SELECT project, code, COUNT(*) AS subjects, SUM(count) AS times, SUM(settled IS NULL) AS open, MIN(since) AS since,
     MIN(CASE WHEN told IS NULL AND settled IS NULL THEN opened END) AS first, MAX(told) AS told,
     COUNT(DISTINCT CASE WHEN told > ? THEN told END) AS letters, MIN(CASE WHEN told > ? THEN told END) AS hour, MAX(settled) AS settled, MAX(says) AS says, MAX(repair) AS repair
   FROM alerts GROUP BY project, code ORDER BY since`, Date.now() - HOUR, Date.now() - HOUR,
).toArray();
/** The end is said when all is quiet. A new subject is mailed within the minute. After three mails in an hour, the next subjects of that code leave together. */
const dueOf = ({ open, first, letters, hour, settled }: Group): number =>
  !open ? settled! + QUIET : first === null ? Number.POSITIVE_INFINITY : letters < LETTERS ? first + GATHER : Math.max(first + GATHER, hour! + HOUR);

const when = (at: number): string => `${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
const timesOf = (n: number): string => (n === 1 ? 'once' : `${n} times`), placesOf = (n: number): string => (n === 1 ? 'in one place' : `in ${n} places`);
function linesOf(sql: SqlStorage, g: Group): string {
  const about = `${g.project} ${g.code}`;
  if (!g.open) return `${about}: repaired. It was open from ${when(g.since)} to ${when(g.settled!)}, ${timesOf(g.times)}, ${placesOf(g.subjects)}.${g.told === null ? ' No earlier mail spoke of it.' : ''}\n${g.says}`;
  const { times, since } = sql.exec<{ times: number; since: number }>('SELECT SUM(count) AS times, MIN(since) AS since FROM alerts WHERE project = ? AND code = ? AND settled IS NULL', g.project, g.code).one();
  // Those that no mail has named come first.
  const some = sql.exec<{ subject: string }>('SELECT subject FROM alerts WHERE project = ? AND code = ? AND settled IS NULL ORDER BY told IS NOT NULL, since, subject LIMIT 10', g.project, g.code).toArray().map((r) => r.subject);
  return `${about}: open since ${when(since)}, ${timesOf(times)}, ${placesOf(g.open)}.\n${g.says}\nTo repair it: ${g.repair}\nWhere: ${some.join(', ')}${g.open > some.length ? ` and ${g.open - some.length} more` : ''}`;
}

/** One mail to a person. Its text and its key never change, so a try that is made again is the same mail for a service that knows the key. */
export interface Letter { readonly key: string; readonly title: string; readonly text: string }
/** Gives the letter to the mail service. It returns when the service has accepted it, and throws for everything else. */
export type Post = (letter: Letter, signal: AbortSignal) => Promise<unknown>;
interface LetterRow extends Record<string, SqlStorageValue> { name: string; key: string; title: string; text: string; at: number; why: string | null }

/** Owes one letter, once for its name. The object then says `this.wakeFor('mail')`. */
export function addLetter(sql: SqlStorage, name: string, title: string, text: string): void {
  sql.exec('INSERT OR IGNORE INTO letters (name, key, title, text, at) VALUES (?, ?, ?, ?, ?)', name, crypto.randomUUID(), title, text, Date.now());
}
const waiting = (sql: SqlStorage): LetterRow | undefined => sql.exec<LetterRow>('SELECT name, key, title, text, at, why FROM letters WHERE sent IS NULL ORDER BY at, name LIMIT 1').toArray()[0];

/** Writes one letter about all that is due, in one write with the mark on each alert. */
function compose(storage: DurableObjectStorage): LetterRow | undefined {
  const { sql } = storage, now = Date.now(), ready = groupsOf(sql).filter((g) => dueOf(g) <= now).slice(0, 20);
  if (!ready.length) return undefined;
  const open = ready.filter((g) => g.open), named = open[0] ?? ready[0]!, more = ready.length - 1;
  const title = `${open.length ? 'To repair' : 'Repaired'}: ${named.project} ${named.code}${more ? ` and ${more} more` : ''}`;
  storage.transactionSync(() => {
    addLetter(sql, crypto.randomUUID(), title, ready.map((g) => linesOf(sql, g)).join('\n\n'));
    for (const { project, code, open: still, subjects } of ready) {
      if (still) sql.exec('UPDATE alerts SET told = ? WHERE project = ? AND code = ? AND settled IS NULL AND told IS NULL', now, project, code);
      else {
        sql.exec('DELETE FROM alerts WHERE project = ? AND code = ?', project, code);
        log('repaired', { source: project, kind: code, count: subjects });
      }
    }
  });
  return waiting(sql);
}

/** When something must be said to a person: a letter that waits, an alert that no mail has named, a repair that is quiet. */
export function nextMail(sql: SqlStorage): number | null {
  const next = waiting(sql) ? Date.now() : Math.min(Number.POSITIVE_INFINITY, ...groupsOf(sql).map(dueOf));
  return Number.isFinite(next) ? Math.max(next, Date.now()) : null;
}

/**
 * The job « mail » of the watch object. One letter at a time: while it waits for the mail service, what happens is gathered for the next one.
 * It throws when the letter could not leave, and the base tries again: 30 seconds, 2 minutes, 10 minutes, then each hour, for ever.
 */
export const mail = (storage: DurableObjectStorage, post: Post): Job => ({
  seconds: 60,
  async run(signal) {
    const { sql } = storage, letter = waiting(sql) ?? compose(storage);
    if (letter) {
      const { name, key, title, text } = letter;
      try { await post({ key, title, text }, signal); } catch (e) {
        sql.exec('UPDATE letters SET why = ? WHERE name = ?', e instanceof Closed ? 'a key or a setting is missing' : 'the mail service did not accept it', name);
        throw e;
      }
      // Its mark is written even when the time of this run is over, because the letter has left.
      sql.exec('UPDATE letters SET sent = ?, why = NULL WHERE name = ?', Date.now(), name);
      log('message', { kind: 'letter', ms: Date.now() - letter.at });
    }
    return nextMail(sql);
  },
});

/** What is open now, one paragraph for each code, for the morning's letter. */
export const textOfOpen = (sql: SqlStorage): string => groupsOf(sql).filter((g) => g.open).slice(0, 50).map((g) => linesOf(sql, g)).join('\n\n');

export interface Open { readonly project: string; readonly code: string; readonly subject: string; readonly count: number; readonly since: number; readonly settled: number | null }
/** For the console: what is open, and whether the mail leaves. `why` is there when a letter could not. */
export function openNow(sql: SqlStorage, most = 100): { count: number; alerts: Open[]; mail: { waiting: number; since: number | null; why: string | null } } {
  const { count } = sql.exec<{ count: number }>('SELECT COUNT(*) AS count FROM alerts WHERE settled IS NULL').one(), first = waiting(sql);
  return {
    count, alerts: sql.exec<Open & Record<string, SqlStorageValue>>('SELECT project, code, subject, count, since, settled FROM alerts ORDER BY settled IS NOT NULL, since LIMIT ?', most).toArray(),
    mail: { waiting: sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM letters WHERE sent IS NULL').one().n, since: first?.at ?? null, why: first?.why ?? null },
  };
}

export const dayOf = (at: number): string => new Date(at).toISOString().slice(0, 10);
/** The next morning, at an hour of UTC. A setting that is missing or wrong gives 11, because the watch goes on without it. */
export function nextMorning(hour: string | undefined, now = Date.now()): number {
  const given = Number(hour || NaN), at = Date.parse(dayOf(now)) + (Number.isInteger(given) && given >= 0 && given < 24 ? given : 11) * HOUR;
  return at > now ? at : at + DAY;
}
/** The letter of each morning, once a day, good or bad. A morning without it says that the watch is dead. It also drops what is thirty days old. */
export function sayMorning(sql: SqlStorage, day: string, title: string, text: string): void {
  const old = Date.now() - 30 * DAY;
  sql.exec('DELETE FROM letters WHERE sent < ?', old);
  while (forgetOnce(sql, old));
  addLetter(sql, `morning:${day}`, title, text);
}
