// follows: queue, owner, ceiling
// What the desk owes to others once a line is written: the item that closes, the messages, the suspension, the call to the operators. Each one bears being done twice.
import { isRefusal, Refused } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { Gauge, nightAfter } from '#hub-core/object/ceiling';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { BOARD, boardAt, conferenceAt, from, personAt, roomAt } from '../ask';
import { letGo } from '../files/holds';
import { openAgain, shut } from '../files/shut';
import type { Shut, Stored } from '../inside';
import { Kept } from '../kept';
import type { Num } from '../shapes/base';
import type { BoardSettings } from '../shapes/ops';
import { unbar } from '../sign/barred';
import { aboutCase, callOperators, oursOf } from './call';
import {
  ACTS_OF_THE_DESK, AGED, CASES, COVERED, filesOf, letterOf, LOG, nameless, numbered, saidOf, targetOf, UNLED, WORDS_DAYS, type CaseRow, type NoticeRow, type ReportRow, type Shown, type StandRow,
} from './cases';
import { cardOf, done, rollOf, sealPosted, shutProfile, type Card } from './neighbours';
import { ACTS, dayIn, ownItem, paperOf, reasonIn, type Paper } from './words';

const HOUR = 3_600_000;
/** The words of a report leave so long after its decision, so many cases in one try. */
export const WORDS = WORDS_DAYS * 24 * HOUR;
const AGE = 50;
/** So many calls for a report in an hour. The next ones wait for their turn, and leave only if nobody has judged the case meanwhile. */
const CALLS = 5;
/** Members who get a notice in one try, and at once. */
const SPREAD = 100, AT_ONCE = 10;
export const holderOf = (id: string): string => `ops.${id}`;

export abstract class DeskWork extends Kept {
  static override readonly STEPS: readonly Step[] = [...Kept.STEPS, CASES, LOG, ACTS_OF_THE_DESK, UNLED, AGED, COVERED];
  #order: Promise<void> = Promise.resolve();
  protected readonly gauge = new Gauge(this.ctx, 'Desk', this.env.CEILINGS);

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.wakeFor('ceiling', nightAfter());
    this.wakeFor('words', nightAfter());
  }
  protected override jobs(): Readonly<Record<string, Job>> {
    return { ...super.jobs(), ceiling: { seconds: 30, run: (signal) => this.gauge.job.run(signal) }, sealed: { seconds: 30, run: () => this.#ends() },
      words: { seconds: 30, run: () => this.#ages() } };
  }
  protected override owes(): Readonly<Record<string, Handler>> {
    return {
      ...super.owes(),
      'ops:item': ({ target }) => this.shutItem(target),
      'ops:free': ({ target, ref }) => this.freeItems([target, ...JSON.parse(ref) as string[]]),
      'ops:paper': ({ target, ref }) => this.#paper(target, ref),
      'ops:stand': ({ target }) => this.stands(target),
      'ops:erase': async ({ target, ref }) => { await this.erases(target, ref); },
      'ops:settings': () => this.settle(),
      'ops:notice': ({ target }) => this.post(target),
      'ops:spread': ({ target }) => this.#spread(target),
      'ops:call': ({ target, ref }) => this.#call(target, ref === 'sealed' ? 'sealed' : 'report'),
      'ops:tell': async ({ target }) => { done(await personAt(this.env, target).tell(target, { say: 'report' })); },
      'ops:let': async ({ target, ref }) => { await letGo(this.env.FILES, JSON.parse(ref) as Pick<Stored, 'id' | 'key'>[], holderOf(target)); },
    };
  }

  // ── Rows ──
  protected caseOf(id: string): CaseRow | undefined { return this.sql.exec<CaseRow>('SELECT * FROM cases WHERE id = ?', id).toArray()[0]; }
  protected reportsOf(id: string): ReportRow[] { return this.sql.exec<ReportRow>('SELECT * FROM reports WHERE in_case = ? ORDER BY at, id', id).toArray(); }
  /** `people`: whose names the reason may hold. */
  protected line(who: string, act: string, item: string, why: string, at = Date.now(), people: Parameters<typeof nameless>[1] = []): void {
    this.sql.exec('INSERT OR IGNORE INTO log (at, who, act, item, why) VALUES (?, ?, ?, ?, ?)', at, who, act, item, nameless(why, people));
  }
  /** The files stay as long as the desk has a use for them. */
  protected letFiles(row: CaseRow): void {
    const files = filesOf(row).map(({ id, key }) => ({ id, key }));
    if (files.length) this.owe('ops:let', row.id, JSON.stringify(files));
  }
  /** One message in a MailBox, once for each decision. */
  protected owePaper(id: string, what: Paper | 'receipt', num: Num, at: number): void { this.owe('ops:paper', `${id} ${what} ${num}`, String(at)); }
  /** The consoles that are open ask again. */
  protected tellSeated(): void { for (const { num } of this.sql.exec<{ num: string }>('SELECT num FROM seated').toArray()) this.owe('ops:tell', num, ''); }

  /** Does at once what is owed, for the person who waits. When it fails, the outbox does it later. */
  protected async now(work: Promise<unknown>): Promise<void> { try { await work; } catch { /* the owed row is still there */ } }

  // ── The item ──
  /** Closes or opens the reported thing where it lives. What was sealed elsewhere stays sealed, and what is gone has nothing left to close. */
  protected async shutItem(id: string): Promise<void> {
    const row = this.caseOf(id); if (row?.wanted) await this.#turnItem(row, row.wanted);
  }
  /**
   * The report for the law was a mistake: these items open. What another sealed case closes then closes again, and what was folded or removed before is so again.
   * A case that was sealed anew since is left alone.
   */
  protected async freeItems(ids: readonly string[]): Promise<void> {
    const rows = ids.flatMap((id) => this.caseOf(id) ?? []).filter((row) => row.wanted !== 'hold' && row.wanted !== 'seal'); if (!rows.length) return;
    const sealed = (): CaseRow[] => this.sql.exec<CaseRow>("SELECT * FROM cases WHERE about_num IS ? AND state = 'sealed'", rows[0]!.about_num).toArray();
    const closed = new Set(this.sql.exec<CaseRow>("SELECT * FROM cases WHERE state = 'sealed'").toArray().flatMap(filesOf).map((one) => one.print));
    await openAgain(this.env.FILES, rows.flatMap(filesOf).map((one) => one.print).filter((print) => print && !closed.has(print)));
    for (const row of rows) await this.#turnItem(row, 'free');
    for (const row of [...sealed(), ...rows]) await this.shutItem(row.id);
  }
  async #turnItem(row: CaseRow, how: Shut): Promise<void> {
    const { id } = row, law = how === 'seal' || how === 'hold' || how === 'free';
    const target = targetOf(row), why = law ? '' : row.why ?? '', letter = letterOf(target);
    // The bytes close first, and wherever else they went. A report of one file closes its bytes, and those beside it close in this item alone.
    const all = filesOf(row), hit = target.kind === 'file' ? all.find((f) => f.id === target.file) : undefined;
    if (how === 'seal' || how === 'hold') await shut(this.env.FILES, hit ? all.filter((f) => f.print === hit.print) : all);
    const answered = (answer: unknown): void => { if (!(isRefusal(answer) && answer.refused === 'CHANGED')) done(answer); };
    if (letter) {
      if (how === 'fold') return;
      const people = new Set([...this.reportsOf(id).map((one) => one.by_num), ...(row.about_num ? [row.about_num] : [])]);
      for (const num of people) answered(await personAt(this.env, num).shutLetter(num, letter, how));
    } else if (target.kind === 'line') answered(await roomAt(this.env, target.room).shut(target.room, target.n, how));
    else if (target.kind === 'profile') { if (row.about_num) answered(await shutProfile(this.env, row.about_num, how)); }
    else {
      const { conference, n } = target.kind === 'post' ? target : (target as { in: { conference: string; n: number } }).in;
      answered(await conferenceAt(this.env, conference).shut(conference, n, how, why, target.kind === 'file' ? target.file : undefined));
      if (law && row.about_num) answered(await sealPosted(this.env, row.about_num, conference, n, how));
    }
    // A ready copy of the account of who wrote it holds the words too.
    if ((how === 'seal' || how === 'hold') && row.about_num) done(await personAt(this.env, row.about_num).sealed(row.about_num));
  }

  // ── The messages of the board in a MailBox ──
  async #paper(target: string, ref: string): Promise<void> {
    const [id, what, num] = target.split(' ') as [string, Paper, Num], row = this.caseOf(id), who = await this.#card(num);
    if (!row || !who) return;
    if (what !== 'receipt' && Number(ref) !== row.judged) return; // the case was judged again: the newer message says it
    const { lang, name } = who, shown = row.item ? (JSON.parse(row.item) as Shown) : null, titled = (shown?.title || shown?.text || '').slice(0, 120) || null, values = {
      ...oursOf(this.env), name, number: row.number, reason: what === 'receipt' ? reasonIn(row.reason, lang) : row.why ?? '',
      what: ownItem(targetOf(row).kind, titled, what === 'removed', lang), answer: row.verdict ? saidOf(row, lang) : '',
    };
    const { subject, body } = paperOf(what, lang, values);
    done(await personAt(this.env, num).receive(num, {
      id: `report-${id}-${what}-${ref}`, from: { id: 'board', name: this.env.BOARD }, to: [{ kind: 'person', id: num, name }], cc: [], subject, body, files: [], parent: null, priority: 'normal',
      at: Number(ref), board: true,
    }));
    if (what === 'receipt' || what === 'answer') done(await personAt(this.env, num).tell(num, { say: 'report' }));
  }
  /** Null: this person left, and nothing more is said to them. */
  async #card(num: Num): Promise<Card | null> {
    try { return await cardOf(this.env, num); } catch (e) {
      if (e instanceof Refused && e.word === 'NOT_FOUND') return null;
      throw e;
    }
  }

  // ── The account ──
  protected standOf(num: Num): StandRow | undefined { return this.sql.exec<StandRow>('SELECT * FROM stands WHERE num = ?', num).toArray()[0]; }
  /** Carries out what was decided last for this member, whatever was tried before. One at a time, so that an older order never ends after a newer one. */
  protected stands(num: Num): Promise<void> {
    const next = this.#order.then(() => this.#stands(num));
    this.#order = next.catch(() => undefined);
    return next;
  }
  async #stands(num: Num): Promise<void> {
    const row = this.standOf(num); if (!row) return;
    const home = personAt(this.env, num), who = await this.#card(num), was = row.prints ? (JSON.parse(row.prints) as string[]) : null;
    const prints = (made: readonly string[] | null): void => { this.write(() => this.sql.exec('UPDATE stands SET prints = ? WHERE num = ?', made && JSON.stringify(made), num)); };
    if (!who) {
      // The account ended. The address of a barred member stays barred, and it opens again only by the operator. Then nothing is left to keep.
      if (row.act !== 'restore') return;
      if (was) await unbar(this.env, was);
      this.write(() => this.sql.exec("DELETE FROM stands WHERE num = ? AND act = 'restore'", num));
      return;
    }
    if (row.act === 'ban') prints((await from(() => home.bar(num, true), 10)).prints);
    else if (was) { await from(() => home.bar(num, false), 10); prints(null); }
    if (row.act === 'restore') await from(() => home.standing(num, 'member', row.why, null));
    else if (row.until === null || row.until > Date.now()) await from(() => home.standing(num, 'suspended', row.why, row.until));
    const { name, lang } = who, key = `stand-${row.at}`;
    if (row.act === 'ban') await from(() => home.sendLetter(num, key, 'barred', { name, reason: row.why }));
    else if (row.act === 'restore') await from(() => home.sendLetter(num, key, 'restored', { name }));
    else if (row.until === null) await from(() => home.sendLetter(num, key, 'suspendedOpen', { name, reason: row.why }));
    else await from(() => home.sendLetter(num, key, 'suspended', { name, reason: row.why, until: dayIn(row.until!, lang) }));
  }

  /** Ends the account of a suspended member, as their own deletion does. Somebody who has left has nothing more to end, and somebody who was restored meanwhile stays. */
  protected async erases(num: Num, why: string): Promise<void> {
    const end = await personAt(this.env, num).endSuspended(num, why);
    if (!isRefusal(end)) this.write(() => {
      const said = this.sql.exec('SELECT 1 FROM log WHERE act = ? AND item = ? LIMIT 1', ACTS.receipt, num).toArray().length > 0;
      if (!said) this.line('board', ACTS.receipt, num, `Receipt ${end.number}.`);
    }); else if (end.refused !== 'CHANGED') done(end);
  }

  // ── The board ──
  protected async settle(): Promise<void> {
    const wanted = this.ctx.storage.kv.get<BoardSettings>('settings');
    if (wanted) await from(() => boardAt(this.env).set(BOARD, wanted));
  }
  #noticeOf(id: string): NoticeRow | undefined { return this.sql.exec<NoticeRow>('SELECT * FROM notices WHERE id = ?', id).toArray()[0]; }
  protected async post(id: string): Promise<void> {
    const row = this.#noticeOf(id);
    if (row) await from(() => boardAt(this.env).notice(BOARD, id, row.text));
  }
  /** The same notice in every MailBox, a page of members at each try. A page that is done twice is one letter each: `receive` knows the id. */
  async #spread(id: string): Promise<void> {
    const row = this.#noticeOf(id); if (!row) return;
    const { rows, next } = await rollOf(this.env, '', row.upto, SPREAD), left = [...rows], { board } = oursOf(this.env);
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let one = left.shift(); one; one = left.shift()) {
        const { id: num, name } = one;
        done(await personAt(this.env, num).receive(num, {
          id: `notice-${id}`, from: { id: 'board', name: this.env.BOARD }, to: [{ kind: 'person', id: num, name }], cc: [], subject: String(board), body: row.text, files: [], parent: null,
          priority: 'normal', at: row.at, board: true,
        }));
      }
    }));
    if (next !== null) this.write(() => { this.sql.exec('UPDATE notices SET upto = ? WHERE id = ?', next, id); this.owe('ops:spread', id, next); });
  }

  // ── The operators ──
  /** A sealed item calls at once. A report waits its turn when many came in an hour, and a case that is judged calls nobody. */
  async #call(id: string, kind: 'report' | 'sealed'): Promise<void | { again: number }> {
    const row = this.caseOf(id); if (!row || (kind === 'report' && row.state !== 'open')) return;
    const { kv } = this.ctx.storage, now = Date.now(), last = (kv.get<number[]>('calls') ?? []).filter((at) => at > now - HOUR);
    if (kind === 'report' && last.length >= CALLS) return { again: last[0]! + HOUR };
    kv.put('calls', [...last, now]); // counted before it leaves, or five that leave together would be ten
    try { await callOperators(this.env, aboutCase(this.env, kind, row)); } catch (e) {
      const all = kv.get<number[]>('calls') ?? [], mine = all.lastIndexOf(now);
      kv.put('calls', all.filter((_, i) => i !== mine)); // it did not leave
      throw e;
    }
  }

  // ── What is sealed ends ──
  /** The legal time is over: the box, the files and the names leave. The number of the case and the lines of the log stay. */
  #ends(): number | null {
    const now = Date.now();
    for (const row of this.sql.exec<CaseRow>('SELECT * FROM cases WHERE ends <= ?', now).toArray()) {
      this.write(() => {
        this.letFiles(row);
        this.sql.exec(`UPDATE cases SET box = NULL, files = '[]', note = '', by_num = NULL, by_name = '', about_num = NULL, about_name = '', why = ?, done = 1, ends = NULL
          WHERE id = ?`, numbered(row), row.id);
        this.sql.exec('DELETE FROM reports WHERE in_case = ?', row.id);
        this.line('board', ACTS.destroyed, row.number, 'The legal time is over.', now);
      });
    }
    return this.sql.exec<{ next: number | null }>('SELECT MIN(ends) AS next FROM cases WHERE ends IS NOT NULL').one().next;
  }
  /** What was decided long ago keeps its number, its place, its reason, its decision and the numbers of the members. The words, the notes, the names and the files leave. */
  #ages(): number | null {
    const now = Date.now();
    const old = this.sql.exec<CaseRow>("SELECT * FROM cases WHERE state = 'closed' AND aged IS NULL AND judged <= ? ORDER BY judged LIMIT ?", now - WORDS, AGE).toArray();
    this.write(() => {
      for (const row of old) {
        this.letFiles(row);
        this.sql.exec("UPDATE cases SET item = NULL, files = '[]', note = '', by_name = '', about_name = '', why = ?, aged = ? WHERE id = ?", numbered(row), now, row.id);
        this.sql.exec("UPDATE reports SET note = '' WHERE in_case = ?", row.id);
      }
    });
    if (old.length === AGE) return now;
    const { first } = this.sql.exec<{ first: number | null }>("SELECT MIN(judged) AS first FROM cases WHERE state = 'closed' AND aged IS NULL").one();
    return first === null ? null : first + WORDS;
  }
}
