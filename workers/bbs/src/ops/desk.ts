// follows: owner, quiet, need
import { isRefusal, Refused, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Opening } from '#hub-core/object/copy';
import { erased, eraseHere } from '#hub-core/object/erase';
import { sha256 } from '#hub-core/vault/ring';
import { hold } from '../files/holds';
import { ringOf } from '../gates';
import type { Item, Part, Reworded, Shut, Stored, Trail } from '../inside';
import { FORMER, type At, type Num, type Page, type PersonRef, type Target } from '../shapes/base';
import type { BoardSettings, Case, Decision, NewReport, ReportSlip, Waiting } from '../shapes/ops';
import { SEALED_DAYS } from '../words/guide';
import {
  AGAIN, bare, covering, filesOf, folds, letterOf, newNumber, opens, partsOf, peopleOf, placeOf, sameThing, shownOf, slipOf, spotOf, targetOf, thingIn, thingOf, viewOf, withheld,
  type CaseRow, type ReportRow, type Shown, type Thing,
} from './cases';
import { BOX, type Boxed } from './sealed';
import { cardOf, operates, placed, wholeOf, type Whole } from './neighbours';
import { DeskWork, holderOf, WORDS } from './work';
import { ACTS } from './words';

const DAY = 86_400_000, PAGE = 25, LINES = 50, ERASES = 10, LOOKED = 5000;
/** Who the log names when the board acts alone. */
export const ITSELF = 'board';
const CHILD = 'A member reported that a child is in danger.';
export type Act = 'suspend' | 'restore' | 'ban';
/** The place of a case whose profile is empty: the next report is about what the member writes there later, and it opens a case of its own. */
const LEFT = "CASE WHEN spot LIKE 'profile:%' THEN 'gone:' || id ELSE spot END";
/** What is closed in a box, and what was known when it was made. */
interface Box { readonly text: string; readonly thing: Thing; readonly files: readonly Stored[]; readonly alike: readonly string[] }
/** What the desk decided for a post or a line, by its number. */
export interface Closed { readonly n: number; readonly how: Shut; readonly why: string; readonly file?: string }
export interface Unsealed { readonly number: string; readonly at: At; readonly text: string; readonly files: readonly Stored[] }

/** The operator's desk: the reports, the decisions, the log, and what is sealed for the law. */
export class Desk extends DeskWork {
  #mine(desk: string): Refusal | undefined { this.gauge.call(); return this.bindTo(desk); }

  // ── A report ──

  /** The answer that this member already has for this report, or null. The door asks it first: once an item is sealed, nobody can read it again to report it. */
  slip(desk: string, num: Num, id: string): ReportSlip | null | Refusal { return this.#mine(desk) ?? this.#slip(num, id); }
  #slip(num: Num, id: string): ReportSlip | null {
    const [row] = this.sql.exec<ReportRow>('SELECT * FROM reports WHERE by_num = ? AND id = ?', num, id).toArray();
    return row ? slipOf(row, this.caseOf(row.in_case)!) : null;
  }
  slips(desk: string, num: Num, next: string | null): Page<ReportSlip> | Refusal {
    const no = this.#mine(desk); if (no) return no;
    const [at, id] = cursor(next);
    const rows = this.sql.exec<ReportRow>('SELECT * FROM reports WHERE by_num = ? AND (at, id) < (?, ?) ORDER BY at DESC, id DESC LIMIT ?', num, at, id, LINES + 1).toArray();
    return paged(rows, LINES, (row) => slipOf(row, this.caseOf(row.in_case)!));
  }
  /** The reports that this member made, for the copy of their account. Of the item itself it says nothing, and the note of a sealed case is no longer here. */
  copyFor(desk: string, who: Num, next: string | null): Part | Refusal {
    const page = this.slips(desk, who, next); if (isRefusal(page)) return page;
    const noteOf = (id: string): string => this.sql.exec<{ note: string }>('SELECT note FROM reports WHERE by_num = ? AND id = ?', who, id).one().note;
    return { rows: page.rows.map(({ id, number, at, reason, state, answer }) => ({ kind: 'report', value: { number, at, reason, note: noteOf(id), state, answer } })), files: [], next: page.next };
  }

  /**
   * One report of one thing. The same one sent twice is one. Two members who report the same thing meet in one case.
   * « A child is in danger » seals in the same write as the report: the item is never written here in clear.
   */
  async report(desk: string, by: PersonRef, what: NewReport, given: Item, joined: At): Promise<ReportSlip | Refusal> {
    const no = this.#mine(desk) ?? (by.id ? erased(this.ctx.storage, by.id) : refuse('SIGN_IN')); if (no) return no;
    const num = by.id!, own = (await sha256(`${num} ${what.id}`)).slice(0, 20), child = what.reason === 'child';
    let item = given;
    if (child) try { item = await wholeOf(this.env, what.target, num) ?? given; } catch { return refuse('TRY_AGAIN'); }
    for (let i = 0; i < 5; i++) {
      const open = this.#openAt(spotOf(what.target)), id = open?.id ?? own;
      let box: Box | null = null;
      try {
        if (!open || (open.state !== 'sealed' && !withheld(open))) await hold(this.env.FILES, item.files, holderOf(id));
        if (child && open?.state !== 'sealed') box = await this.#boxed(id, item, open, { by, what });
      } catch { return refuse('TRY_AGAIN'); }
      const slip = this.#slip(num, what.id) ?? this.#file(num, by, what, item, joined, id, box);
      if (!slip) continue; // another report opened, sealed or closed the case meanwhile
      if (this.caseOf(id)?.wanted) await this.now(this.shutItem(id));
      return slip;
    }
    return refuse('TRY_AGAIN');
  }
  #openAt(spot: string): CaseRow | undefined { return this.sql.exec<CaseRow>("SELECT * FROM cases WHERE spot = ? AND state <> 'closed' AND done = 0", spot).toArray()[0]; }
  /** Null: the case is not what it was when the box was made. */
  #file(num: Num, by: PersonRef, what: NewReport, item: Item, joined: At, id: string, box: Box | null): ReportSlip | null {
    const spot = spotOf(what.target), now = Date.now(), was = this.#openAt(spot);
    if ((was && was.id !== id) || (!was && this.caseOf(id)) || (what.reason === 'child' && was?.state !== 'sealed' && !box) || (box && this.#moved(id, box))) return null;
    return this.write(() => {
      const gone = box || was ? undefined : this.#sealedBefore(thingIn(what.target, item.about.id, item.files, null)); // the same thing is sealed in another case
      const quiet = box !== null || gone !== undefined || was?.state === 'sealed'; // nothing in clear
      if (!was) {
        this.sql.exec(
          `INSERT INTO cases (id, number, spot, target, reason, note, by_num, by_name, about_num, about_name, at, state, item, files) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
          id, newNumber(), spot, JSON.stringify(what.target), what.reason, quiet ? '' : what.note, num, by.name, item.about.id, item.about.name, now,
          quiet ? null : JSON.stringify(shownOf(item)), JSON.stringify(quiet ? bare(item.files) : item.files),
        );
        if (gone) this.#withhold(this.caseOf(id)!, gone.id, gone.wanted === 'hold' ? 'hold' : 'seal');
      }
      this.sql.exec('INSERT INTO reports (by_num, id, in_case, at, reason, note, old) VALUES (?, ?, ?, ?, ?, ?, ?)',
        num, what.id, id, now, what.reason, quiet && !gone ? '' : what.note, joined > 0 && now - joined > 7 * DAY ? 1 : 0);
      if (box) this.#shutFor(id, box, ITSELF, CHILD, now, 'hold');
      else if (was?.state === 'sealed') this.owePaper(id, 'answer', num, was.judged!);
      else {
        this.owePaper(id, 'receipt', num, now);
        if (!was) this.owe('ops:call', id, 'report');
        this.#crowd(id, now);
      }
      this.tellSeated();
      return this.#slip(num, what.id);
    });
  }
  /** Members of more than a week, each counted once. The item folds until an operator decides, and the case stays open. */
  #crowd(id: string, now: number): void {
    const row = this.caseOf(id)!, { n } = this.sql.exec<{ n: number }>('SELECT COUNT(DISTINCT by_num) AS n FROM reports WHERE in_case = ? AND old = 1', id).one();
    if (row.wanted || !folds(targetOf(row)) || !(n >= this.env.LIMITS.fold)) return;
    this.sql.exec("UPDATE cases SET wanted = 'fold' WHERE id = ?", id);
    this.line(ITSELF, ACTS.crowd, row.number, `${n} members reported it.`, now);
    this.owe('ops:item', id, 'fold');
  }

  // ── What is sealed ──

  /** The other cases about the same thing, open or closed, that still have something of it. */
  #alike(id: string, thing: Thing): CaseRow[] {
    return this.sql.exec<CaseRow>("SELECT * FROM cases WHERE id <> ? AND about_num IS ? AND state <> 'sealed' AND COALESCE(wanted, '') NOT IN ('seal', 'hold')", id, thing.about).toArray()
      .filter((row) => sameThing(thing, thingOf(row)));
  }
  /** A profile that was sealed is empty, and its member can write another one: only the same picture is the same thing. */
  #sealedBefore(given: Thing): CaseRow | undefined {
    const thing = given.place.startsWith('profile:') ? { ...given, place: '' } : given;
    const all = this.sql.exec<CaseRow>("SELECT * FROM cases WHERE about_num IS ? AND state = 'sealed'", thing.about).toArray().filter((row) => sameThing(thing, thingOf(row)));
    return all.find((row) => row.wanted !== 'hold') ?? all[0]; // what the police know of never opens again
  }
  /** In the caller's write. The case loses its copy, and the desk closes the thing in this place too. While the item is only held, `box` names the case that holds it. */
  #withhold(row: CaseRow, by: string, how: 'seal' | 'hold'): void {
    this.letFiles(row);
    this.sql.exec(`UPDATE cases SET item = NULL, files = '[]', wanted = ?, box = ?, spot = ${LEFT} WHERE id = ?`, how, how === 'hold' ? `with ${by}` : null, row.id);
    this.owe('ops:item', row.id, how);
  }
  /** The cases that lost their copy to this one, while its item is held. */
  #heldWith(id: string): CaseRow[] { return this.sql.exec<CaseRow>('SELECT * FROM cases WHERE box = ?', `with ${id}`).toArray(); }
  /** The whole item, and everything that the desk knows of it, in this case and in the older ones, closed for this case alone. The files are held before the older cases let them go. */
  async #boxed(id: string, item: Whole | null, row: CaseRow | undefined, report?: { by: PersonRef; what: NewReport }): Promise<Box> {
    const shown = item ? shownOf(item) : row?.item ? JSON.parse(row.item) as Shown : null, own = [...(row ? filesOf(row) : []), ...(item?.files ?? [])];
    const had = row?.item && row.item !== JSON.stringify(shown) ? [row] : []; // the words as they were at an earlier report
    const target = report?.what.target ?? targetOf(row!), about = item?.about ?? { id: row!.about_num, name: row!.about_name };
    const thing = thingIn(target, about.id, own, shown && JSON.stringify(shown)), alike = this.#alike(id, thing);
    const files = [...new Map([...own, ...alike.flatMap(filesOf)].map((one) => [one.key, one])).values()];
    const notes = row ? this.reportsOf(id).map(({ by_num: by, at, reason, note }) => ({ by, at, reason, note })) : [];
    if (report) notes.push({ by: report.by.id!, at: Date.now(), reason: report.what.reason, note: report.what.note });
    const all: Boxed = {
      target, about, to: item?.to ?? [], at: item?.at ?? null, item: shown, notes,
      names: files.map((one) => ({ id: one.id, name: one.name, ...(one.about && { about: one.about }), ...(target.kind === 'file' && one.id === target.file && { reported: true as const }) })),
      others: [...had, ...alike].map((one) => ({ number: one.number, target: targetOf(one), item: one.item ? JSON.parse(one.item) as Shown : null })),
      ...(report && { back: { reason: row?.reason ?? 'child', wanted: row?.wanted ?? null, own: own.map((one) => one.id),
        others: alike.map((one) => ({ id: one.id, item: one.item, wanted: one.wanted, files: filesOf(one) })) } }),
    };
    await hold(this.env.FILES, files, holderOf(id));
    return { text: await ringOf(this.env).seal(BOX, id, JSON.stringify(all)), thing, files, alike: alike.map((one) => one.id) };
  }
  /** Another case about the same thing came while the box was made. The caller makes a new box. */
  #moved(id: string, { thing, alike }: Box): boolean { return this.#alike(id, thing).some((row) => !alike.includes(row.id)); }
  /** In the caller's write. From here nobody opens the item, the operator included, and the operators are called. A report holds it, and the operator who seals it by hand ends it. */
  #shutFor(id: string, { text, thing, files }: Box, who: string, why: string, now: number, how: 'seal' | 'hold'): void {
    const row = this.caseOf(id)!;
    for (const other of this.#alike(id, thing)) {
      this.#withhold(other, id, how);
      this.line(ITSELF, ACTS.withheld, other.number, `Its item was sealed for the law with case ${row.number}.`, now);
    }
    this.sql.exec(`UPDATE cases SET state = 'sealed', spot = ${LEFT}, done = 0, reason = 'child', item = NULL, note = '', box = ?, files = ?,
      wanted = ?, verdict = 'seal', why = ?, days = NULL, judged = ?, judge = ? WHERE id = ?`, text, JSON.stringify(bare(files)), how, why, now, who, id);
    this.sql.exec("UPDATE reports SET note = '' WHERE in_case = ?", id);
    this.line(who, ACTS.seal, row.number, why, now, peopleOf(row));
    this.owe('ops:item', id, how);
    this.owe('ops:call', id, 'sealed', true); // the call of a first report about this item may be waiting for the next hour
    for (const num of new Set(this.reportsOf(id).map((one) => one.by_num))) this.owePaper(id, 'answer', num, now);
  }
  async #seal(was: CaseRow, who: Num, why: string): Promise<Case | Refusal> {
    const count = this.#count(was);
    let box: Box;
    try { box = await this.#boxed(was.id, await wholeOf(this.env, targetOf(was), was.by_num), was); } catch { return refuse('TRY_AGAIN'); }
    const now = this.caseOf(was.id);
    if (!now || now.state === 'sealed' || now.wanted !== was.wanted || now.judged !== was.judged || this.#count(was) !== count || this.#moved(was.id, box)) {
      // It was judged or reported again during the wait. The operator looks again, and the files stay only if the case holds them.
      if (now?.state === 'closed') this.write(() => this.letFiles(now));
      return refuse('CHANGED', 'newer');
    }
    this.write(() => { this.sql.exec('DELETE FROM owed WHERE kind = ? AND target = ?', 'ops:let', was.id); this.#shutFor(was.id, box, who, why, Date.now(), 'seal'); this.tellSeated(); });
    await this.now(this.shutItem(was.id));
    return this.#view(was.id);
  }
  /**
   * The report was a mistake, and the police know nothing of it. The board alone opens the box, and shows nothing of it here: every case and every item is again as it was.
   * The case waits for a decision after that, as any report does.
   */
  async #free(row: CaseRow, who: Num, why: string): Promise<Case | Refusal> {
    if (row.wanted !== 'hold' || !row.box) return refuse('CHANGED', 'sealed');
    let all: Boxed;
    try {
      all = JSON.parse(await ringOf(this.env).open(BOX, row.id, row.box)) as Boxed;
      for (const one of all.back?.others ?? []) await hold(this.env.FILES, one.files, holderOf(one.id));
    } catch { return refuse('TRY_AGAIN'); }
    const now = this.caseOf(row.id), { back, about, item, names, notes } = all;
    if (!back || !now || now.wanted !== 'hold' || now.box !== row.box) return refuse('CHANGED', 'newer');
    const held = filesOf(now), thing = thingIn(targetOf(now), now.about_num, held, null), with_ = this.#heldWith(row.id);
    const other = this.sql.exec<CaseRow>("SELECT * FROM cases WHERE id <> ? AND about_num IS ? AND state = 'sealed'", row.id, now.about_num).toArray().find((one) => sameThing(thing, thingOf(one)));
    const left = about.id !== null && now.about_num === null, own = held.filter((one) => back.own.includes(one.id)).map((one) => {
      const { name = '', about: words } = names.find(({ id }) => id === one.id) ?? {};
      return { ...one, name, ...(words && { about: words }) };
    });
    // Nothing comes back to a case whose author left, or whose item another case still closes.
    const put = (one: CaseRow, words: string | null, files: readonly Stored[], wanted: CaseRow['wanted']): void => {
      const away = left || other !== undefined, given = away ? [] : files, kept = new Set(given.map(({ id }) => id));
      this.sql.exec('DELETE FROM owed WHERE kind = ? AND target = ?', 'ops:let', one.id);
      this.sql.exec('UPDATE cases SET item = ?, files = ?, wanted = ?, box = ? WHERE id = ?', away || one.aged !== null ? null : words, JSON.stringify(given),
        other ? other.wanted : wanted, other?.wanted === 'hold' ? `with ${other.id}` : null, one.id);
      const loose = [...files, ...(one.id === row.id ? held : [])].filter(({ id }) => !kept.has(id)).map(({ id, key }) => ({ id, key }));
      if (loose.length) this.owe('ops:let', one.id, JSON.stringify(loose));
    };
    const shown = item && JSON.stringify(item);
    this.write(() => {
      put(now, shown, own, back.wanted);
      for (const one of with_) { const was = back.others.find(({ id }) => id === one.id); put(one, was ? was.item : shown, was?.files ?? [], was?.wanted ?? null); }
      for (const { by, at, note } of notes) this.sql.exec('UPDATE reports SET note = ? WHERE in_case = ? AND by_num = ? AND at = ?', note, row.id, by, at);
      this.sql.exec("UPDATE cases SET state = 'open', reason = ?, note = ?, verdict = NULL, why = NULL, judged = NULL, judge = NULL WHERE id = ?",
        back.reason, now.by_num === null ? '' : notes[0]?.note ?? '', row.id);
      this.line(who, ACTS.free, row.number, why, Date.now(), peopleOf(row));
      this.owe('ops:free', row.id, JSON.stringify(with_.map(({ id }) => id)));
      this.tellSeated();
    });
    await this.now(this.freeItems([row.id, ...with_.map(({ id }) => id)]));
    return this.#view(row.id);
  }
  /** The police have the notice. The legal time runs from that day, and the case leaves the queue. What was held is emptied now, and nothing brings it back. */
  #noticed(row: CaseRow, who: Num, noticed: At, why: string): Case | Refusal {
    const now = Date.now();
    if (!row.box) return refuse('CHANGED', 'gone');
    if (row.noticed === noticed) return viewOf(row, this.#people(row.id), false);
    if (noticed > now || noticed < row.at - DAY) return refuse('BAD_REQUEST', 'noticed');
    // The 21 days begin on the day after the notice, so the last one is whole. A date that was typed late still leaves a day to take the copy.
    const ends = Math.max(noticed + (SEALED_DAYS + 1) * DAY, now + DAY);
    this.wakeFor('sealed', ends);
    this.write(() => {
      this.sql.exec('UPDATE cases SET noticed = ?, ends = ?, done = 1 WHERE id = ?', noticed, ends, row.id);
      if (row.wanted === 'hold') {
        for (const { id } of [row, ...this.#heldWith(row.id)]) { this.sql.exec("UPDATE cases SET wanted = 'seal' WHERE id = ?", id); this.owe('ops:item', id, 'seal'); }
        this.sql.exec('UPDATE cases SET box = NULL WHERE box = ?', `with ${row.id}`);
      }
      this.line(who, ACTS.noticed, row.number, why, now, peopleOf(row));
      this.tellSeated();
    });
    return this.#view(row.id);
  }
  /** For the one copy that the police ask for. Only the door that writes the file asks this, and nothing of it goes on a screen. */
  async unseal(desk: string, who: Num, id: string): Promise<Unsealed | Refusal> {
    const no = this.#mine(desk); if (no) return no;
    const row = this.caseOf(id), wrong = this.#mayGive(row, who); if (wrong) return wrong;
    return { number: row!.number, at: row!.at, text: await ringOf(this.env).open(BOX, id, row!.box!), files: filesOf(row!) };
  }
  #mayGive(row: CaseRow | undefined, who: Num): Refusal | undefined {
    if (row?.state !== 'sealed') return refuse('NOT_FOUND');
    const mine = row.given !== null && Date.now() < row.given + AGAIN
      && this.sql.exec('SELECT 1 FROM log WHERE who = ? AND act = ? AND item = ? LIMIT 1', who, ACTS.gave, row.number).toArray().length > 0;
    return row.given !== null && !mine ? refuse('CHANGED', 'given') : row.noticed === null ? refuse('CHANGED', 'police-first') : row.box ? undefined : refuse('CHANGED', 'gone');
  }
  /** Written before the first byte leaves, once. */
  gave(desk: string, who: Num, id: string, print: string, why: string): true | Refusal {
    const no = this.#mine(desk); if (no) return no;
    const row = this.caseOf(id), wrong = this.#mayGive(row, who), now = Date.now(); if (wrong) return wrong;
    this.write(() => {
      this.sql.exec('UPDATE cases SET given = COALESCE(given, ?), print = ? WHERE id = ?', now, print, id);
      this.line(who, ACTS.gave, row!.number, `${why} SHA-256 ${print}`, now, peopleOf(row!));
    });
    return true;
  }

  // ── The operator reads and decides ──

  cases(desk: string, state: 'open' | 'closed', next: string | null): Page<Case> | Refusal {
    const no = this.#mine(desk); if (no) return no;
    const [at, id] = cursor(next);
    const rows = this.sql.exec<CaseRow>('SELECT * FROM cases WHERE done = ? AND (at, id) < (?, ?) ORDER BY at DESC, id DESC LIMIT ?', state === 'open' ? 0 : 1, at, id, PAGE + 1).toArray();
    return paged(rows, PAGE, (row) => viewOf(row, this.#people(row.id), false));
  }
  /** Opens one case. Its words are read here only. A letter, a post or a line can be private, so the line of the log is written each time, before they leave. */
  read(desk: string, who: Num, id: string): Case | Refusal {
    const no = this.#mine(desk); if (no) return no;
    const row = this.caseOf(id); if (!row) return refuse('NOT_FOUND');
    const target = targetOf(row), act = letterOf(target) ? ACTS.read : target.kind === 'line' ? ACTS.readLine : target.kind === 'profile' ? null : ACTS.readPost;
    if (row.item && act) this.write(() => this.line(who, act, row.number, 'To decide on the report.'));
    return viewOf(row, this.#people(id), true);
  }
  /** One file of a reported thing. A sealed one is not here. */
  fileIn(desk: string, who: Num, id: string, file: string): Stored | Refusal {
    const no = this.#mine(desk); if (no) return no;
    const row = this.caseOf(id), one = row && row.state !== 'sealed' ? filesOf(row).find((f) => f.id === file) : undefined;
    if (!row || !one) return refuse('NOT_FOUND');
    const target = targetOf(row);
    if (target.kind !== 'profile') this.write(() => this.line(who, letterOf(target) ? ACTS.file : ACTS.filePost, row.number, 'To decide on the report.'));
    return one;
  }
  #count(row: CaseRow): number { return this.reportsOf(row.id).length; }
  #people(id: string): number { return Math.max(1, new Set(this.reportsOf(id).map((one) => one.by_num)).size); }
  #view(id: string): Case { return viewOf(this.caseOf(id)!, this.#people(id), false); }

  /** One decision, its line, and what it owes, in one write. The same one sent twice is one. A closed case can be judged again. */
  async decide(desk: string, who: Num, id: string, { verdict, why, days, noticed }: Decision): Promise<Case | Refusal> {
    const no = this.#mine(desk); if (no) return no;
    const kept = verdict === 'suspend' || verdict === 'ban' ? await this.#stays(this.caseOf(id)?.about_num, who) : undefined; if (kept) return kept;
    // Only the place of the item knows whether its words are still there. It is asked before the rows are read, because it waits.
    const was = this.caseOf(id); let left = false;
    try { left = was !== undefined && opens(was, verdict) && await placed(this.env, targetOf(was), was.wanted === 'remove') === null; } catch { return refuse('TRY_AGAIN'); }
    const row = this.caseOf(id); if (!row) return refuse('NOT_FOUND');
    if (row.state === 'sealed') {
      if (verdict === 'free') return this.#free(row, who, why);
      if (verdict !== 'seal') return refuse('CHANGED', 'sealed');
      const said = noticed === undefined ? this.#view(id) : this.#noticed(row, who, noticed, why);
      // A profile waits for the outbox, which seals it once: its member may have written another one since, and that one stays.
      if (row.wanted === 'hold' && noticed !== undefined && !isRefusal(said) && targetOf(row).kind !== 'profile') await this.now(this.shutItem(id));
      return said;
    }
    if (verdict === 'free') return refuse('BAD_REQUEST', 'verdict');
    if (withheld(row) && verdict !== 'nothing' && verdict !== 'suspend' && verdict !== 'ban') return refuse('CHANGED', 'sealed');
    if (verdict === 'seal') return this.#seal(row, who, why);
    if (row.state === 'closed' && row.verdict === verdict && row.why === why && row.judge === who && row.days === (days ?? null)) return this.#view(id);
    const about = row.about_num, stands = verdict === 'suspend' || verdict === 'ban';
    if (verdict === 'fold' && !folds(targetOf(row))) return refuse('BAD_REQUEST', 'verdict');
    if (stands && !about) return refuse('CHANGED', 'gone');
    if (stands && about === who) return refuse('CHANGED', 'self');
    if (verdict === 'suspend' && this.standOf(about!)?.act === 'ban') return refuse('CHANGED', 'barred'); // a suspension would open the address again
    const shows = opens(row, verdict);
    if (verdict === 'restore' && row.wanted === null) return refuse('BAD_REQUEST', 'verdict'); // nothing was closed, so nothing comes back
    if (shows && row.wanted !== was?.wanted) return refuse('CHANGED', 'newer'); // it was closed or opened while its place answered
    if (left && verdict === 'restore') return refuse('CHANGED', 'old');
    // Nothing comes back when the words have left. The report closes, the item stays as it is, and its author hears nothing.
    const wanted = verdict === 'fold' || verdict === 'remove' ? verdict : shows && !left ? 'open' : row.wanted;
    this.wakeFor('words', Date.now() + WORDS);
    this.write(() => {
      const now = Math.max(Date.now(), (row.judged ?? 0) + 1); // the messages of two decisions are told apart by their time
      this.sql.exec("UPDATE cases SET state = 'closed', done = 1, wanted = ?, verdict = ?, why = ?, days = ?, judged = ?, judge = ? WHERE id = ?", wanted, verdict, why, days ?? null, now, who, id);
      this.line(who, ACTS[verdict], stands ? `${row.number} ${about}` : row.number, why, now, peopleOf(row));
      if (wanted !== row.wanted) this.owe('ops:item', id, wanted ?? '');
      for (const num of new Set(this.reportsOf(id).map((one) => one.by_num))) this.owePaper(id, 'answer', num, now);
      if (stands) this.#order(about!, verdict, why, days ?? null, now);
      else if (about && wanted !== row.wanted) this.owePaper(id, wanted === 'remove' ? 'removed' : wanted === 'fold' ? 'folded' : 'opened', about, now);
      this.letFiles(row);
      this.tellSeated();
    });
    await Promise.all([wanted !== row.wanted ? this.now(this.shutItem(id)) : null, stands ? this.now(this.stands(about!)) : null]);
    return this.#view(id);
  }

  // ── The members and the board ──

  /** Suspends, restores or bars one member. The session ends now when their object answers, and at the next try when it does not. */
  async act(desk: string, who: Num, num: Num, act: Act, why: string, days: number | null, name = ''): Promise<true | Refusal> {
    const no = this.#mine(desk) ?? (act === 'restore' ? undefined : await this.#stays(num, who)); if (no) return no;
    if (who === num) return refuse('CHANGED', 'self');
    const was = this.standOf(num), now = Date.now(), lasts = was && (was.until === null || was.until > now);
    if (act === 'suspend' && was?.act === 'ban') return refuse('CHANGED', 'barred');
    if (act === 'restore' ? !was || was.act === 'restore' : lasts && was.act === act && was.why === why && was.days === days) return true;
    this.write(() => {
      this.line(who, act === 'restore' ? ACTS.restored : ACTS[act], num, why, now, [{ num, name }]);
      this.#order(num, act, why, days, now);
    });
    await this.now(this.stands(num));
    return true;
  }
  /** An operator of today stays, or one stolen session could close the desk of all the others. Their address leaves the operators first. Asked before the rows are read, because it waits. */
  async #stays(num: Num | null | undefined, who: Num): Promise<Refusal | undefined> {
    if (!num || num === who) return undefined;
    try { return await operates(this.env, num) ? refuse('CHANGED', 'kept') : undefined; } catch (e) { return e instanceof Refused && e.word === 'NOT_FOUND' ? undefined : refuse('TRY_AGAIN'); }
  }
  /** Lifts the bar of an address that the operator typed. It needs no account: the prints that the bar kept say which one it was, and the log has the number of the member. */
  async lift(desk: string, who: Num, prints: readonly string[], why: string): Promise<true | Refusal> {
    const no = this.#mine(desk); if (no) return no;
    const row = this.sql.exec<{ num: string; prints: string }>("SELECT num, prints FROM stands WHERE act = 'ban' AND prints IS NOT NULL").toArray()
      .find((one) => (JSON.parse(one.prints) as string[]).some((print) => prints.includes(print)));
    if (!row) return refuse('NOT_FOUND');
    // The name of today becomes a number in the line. An account that has ended has no name any more.
    const name = await cardOf(this.env, row.num).then((card) => card.name, () => '');
    return this.act(desk, who, row.num, 'restore', why, null, name);
  }
  /**
   * Ends an account: the member is suspended first, so a person has already looked once. An item that is sealed for the law holds the account until its legal end.
   * So many a day for one operator, so that a stolen session cannot empty the board.
   */
  async erase(desk: string, who: Num, num: Num, why: string): Promise<true | Refusal> {
    const no = this.#mine(desk); if (no) return no;
    if (who === num) return refuse('CHANGED', 'self');
    const has = (sql: string, ...given: string[]): boolean => this.sql.exec(sql, ...given).toArray().length > 0;
    if (has("SELECT 1 FROM owed WHERE kind = 'ops:erase' AND target = ?", num) || erased(this.ctx.storage, num)) return true;
    if (has('SELECT 1 FROM cases WHERE about_num = ? AND box IS NOT NULL LIMIT 1', num)) return refuse('CHANGED', 'sealed');
    let standing: string, name: string;
    try { ({ standing, name } = await cardOf(this.env, num)); } catch (e) {
      if (!(e instanceof Refused)) return refuse('TRY_AGAIN');
      // The account has ended. When an operator ended it, the same press again has the same answer.
      return e.word === 'NOT_FOUND' && has('SELECT 1 FROM log WHERE act = ? AND item = ? LIMIT 1', ACTS.erased, num) ? true : refuse(e.word, e.why);
    }
    if (standing !== 'suspended') return refuse('CHANGED', 'suspend-first');
    const now = Date.now(), { n } = this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM log WHERE at > ? AND who = ? AND act = ?', now - DAY, who, ACTS.erased).one();
    if (n >= ERASES) return refuse('WAIT', 'erase');
    this.write(() => { this.line(who, ACTS.erased, num, why, now, [{ num, name }]); this.owe('ops:erase', num, why); });
    await this.now(this.erases(num, why));
    return true;
  }
  #order(num: Num, act: Act, why: string, days: number | null, at: number): void {
    const until = act === 'suspend' && days ? at + days * DAY : null;
    this.sql.exec(`INSERT INTO stands (num, act, why, days, until, at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (num) DO UPDATE SET act = excluded.act, why = excluded.why, days = excluded.days, until = excluded.until, at = excluded.at`, num, act, why, days, until, at);
    this.owe('ops:stand', num, String(at));
  }
  /** What the desk knows of these members: how many cases are about each one, and whether their address is barred. */
  known(desk: string, nums: readonly Num[]): Readonly<Record<Num, { readonly reports: number; readonly barred: boolean }>> | Refusal {
    return this.#mine(desk) ?? Object.fromEntries(nums.map((num) => [num, {
      reports: this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM cases WHERE about_num = ?', num).one().n, barred: this.standOf(num)?.act === 'ban',
    }]));
  }
  async set(desk: string, who: Num, { signUps, holdNew }: BoardSettings, why: string): Promise<BoardSettings | Refusal> {
    const no = this.#mine(desk); if (no) return no;
    const { kv } = this.ctx.storage, was = kv.get<BoardSettings>('settings');
    if (was?.signUps !== signUps || was.holdNew !== holdNew) this.write(() => {
      kv.put('settings', { signUps, holdNew });
      this.line(who, ACTS.settings, `sign-ups ${signUps ? 'open' : 'closed'}, first posts ${holdNew ? 'held' : 'free'}`, why);
      this.owe('ops:settings', ITSELF, String(Date.now()));
      this.tellSeated();
    });
    await this.now(this.settle());
    return { signUps, holdNew };
  }
  /** `id` is the page's own number for this press: the same notice sent twice is one. */
  async notice(desk: string, who: Num, id: string, text: string, mail: boolean): Promise<true | Refusal> {
    const no = this.#mine(desk); if (no) return no;
    this.write(() => {
      const now = Date.now();
      if (!this.sql.exec('INSERT OR IGNORE INTO notices (id, text, at, mail) VALUES (?, ?, ?, ?)', id, text, now, mail ? 1 : 0).rowsWritten) return;
      this.line(who, ACTS.notice, 'every member', text || 'The notice was taken down.', now);
      this.owe('ops:notice', id, '');
      if (mail && text) this.owe('ops:spread', id, '');
    });
    await this.now(this.post(id));
    return true;
  }

  // ── The console and the log ──

  /** The first window of the console. The operator who opens it hears of the new reports from now on. */
  overview(desk: string, who: Num): { readonly open: number; readonly pending: number } | Refusal {
    const no = this.#mine(desk); if (no) return no;
    const now = Date.now(), seat = this.sql.exec<{ at: number }>('SELECT at FROM seated WHERE num = ?', who).toArray()[0];
    if (!erased(this.ctx.storage, who) && !(seat && seat.at > now - DAY)) this.write(() => {
      this.sql.exec('INSERT OR REPLACE INTO seated (num, at) VALUES (?, ?)', who, now);
      this.sql.exec('DELETE FROM seated WHERE at < ?', now - 30 * DAY);
    });
    return this.sql.exec<{ open: number; pending: number }>('SELECT (SELECT COUNT(*) FROM cases WHERE done = 0) AS open, (SELECT COALESCE(SUM(pending), 0) FROM waits) AS pending').one();
  }
  /** One line of the log. It never leaves, and it never changes but for the name of somebody who left. */
  note(desk: string, { who, act, on, why, at }: Trail): true | Refusal {
    return this.#mine(desk) ?? this.write(() => { this.line(who, act, on, why, at); return true; });
  }
  trail(desk: string, next: number | null): Page<Trail> | Refusal {
    const no = this.#mine(desk); if (no) return no;
    type Line = { n: number; at: number; who: string; act: string; item: string; why: string };
    const rows = this.sql.exec<Line>('SELECT * FROM log WHERE n < ? ORDER BY n DESC LIMIT ?', next ?? Number.MAX_SAFE_INTEGER, LINES + 1).toArray();
    const page = rows.slice(0, LINES);
    return { rows: page.map(({ at, who, act, item, why }) => ({ at, who, act, on: item, why })), next: rows.length > LINES ? String(page.at(-1)!.n) : null };
  }
  /** What the desk closed or opened again in a conference or a room, for the object that comes back from an older night copy: the numbers, how, and the reason. Never the words. */
  closedIn(desk: string, where: string): readonly Closed[] | Refusal {
    return this.#mine(desk) ?? this.#closed(where).flatMap(({ target, how, why }) => {
      const at = target.kind === 'file' ? target.in : target;
      return 'n' in at ? [{ n: at.n, how, why, ...(target.kind === 'file' && { file: target.file }) }] : [];
    });
  }
  /** The same for these letters. */
  closedLetters(desk: string, ids: readonly string[]): readonly (Omit<Closed, 'n'> & { readonly id: string })[] | Refusal {
    return this.#mine(desk) ?? this.#closed('letter').flatMap(({ target, how, why }) => { const id = letterOf(target); return id && ids.includes(id) ? [{ id, how, why }] : []; });
  }
  /** The last decision for each thing wins, and what is sealed stays sealed. A thing that members folded in another case waits for the operator there: it does not open. */
  #closed(word: string): { target: Target; how: Shut; why: string }[] {
    const all = new Map<string, { target: Target; how: Shut; why: string }>();
    const rows = this.sql.exec<CaseRow>('SELECT * FROM cases WHERE wanted IS NOT NULL AND instr(target, ?) > 0 ORDER BY COALESCE(judged, at)', `"${word}"`).toArray();
    const waits = new Set(rows.filter((r) => r.wanted === 'fold' && r.judged === null).map((r) => placeOf(targetOf(r))));
    for (const row of rows) {
      const target = targetOf(row), place = placeOf(target);
      if (row.wanted === 'open' && waits.has(place)) continue;
      const was = all.get(place)?.how, law = row.wanted === 'seal' || row.wanted === 'hold';
      if (was !== 'seal' && (was !== 'hold' || law)) all.set(place, { target, how: row.wanted!, why: law ? '' : row.why ?? '' });
    }
    return [...all.values()];
  }
  /** A post that was reported lost the quoted words of somebody who left, and its cases lose them too. A sealed one keeps its box until its legal end. */
  reworded(desk: string, { conference, n, body }: Reworded): true | Refusal {
    const no = this.#mine(desk); if (no) return no;
    this.write(() => this.sql.exec("UPDATE cases SET item = json_set(item, '$.text', ?) WHERE item IS NOT NULL AND spot = ?", body, spotOf({ kind: 'post', conference, n })));
    return true;
  }
  /** A conference says how many posts wait for an approval in it. `unled`: it is private and nobody runs it any more, so an operator does. */
  waits(desk: string, id: string, name: string, pending: number, unled = false): true | Refusal {
    const no = this.#mine(desk); if (no) return no;
    this.write(() => {
      if (pending > 0 || unled) this.sql.exec('INSERT OR REPLACE INTO waits (conference, name, pending, unled) VALUES (?, ?, ?, ?)', id, name, pending, unled ? 1 : 0);
      else this.sql.exec('DELETE FROM waits WHERE conference = ?', id);
      this.tellSeated();
    });
    return true;
  }
  pending(desk: string): Waiting[] | Refusal {
    return this.#mine(desk) ?? this.sql.exec<{ conference: string; name: string; pending: number; unled: number }>('SELECT * FROM waits ORDER BY unled DESC, pending DESC, name LIMIT 200').toArray()
      .map(({ unled, ...one }) => ({ ...one, ...(unled && { unled: true as const }) }));
  }

  // ── The end of an account ──

  /**
   * Takes a member out of the cases: their name, the words that they wrote, their notes, their slips. The log keeps the number, and a sealed case stays whole until its legal end.
   * `name`: as their account had it. The visit brings it, because a reason that an operator or a moderator typed can hold it, and it is kept nowhere here.
   */
  forget(desk: string, who: Num, name = ''): { gone: number; more: boolean } | Refusal { return this.#mine(desk) ?? this.#erase(who, name); }
  #erase(who: Num, name = ''): { gone: number; more: boolean } {
    this.changed();
    let full = false;
    const { gone } = eraseHere(this.ctx.storage, who, () => {
      const count = (sql: string): number => this.sql.exec(`${sql} RETURNING 1`, who).toArray().length;
      const about = this.sql.exec<CaseRow>("SELECT * FROM cases WHERE about_num = ? LIMIT ?", who, PAGE).toArray();
      const by = this.sql.exec<CaseRow>("SELECT * FROM cases WHERE by_num = ? LIMIT ?", who, PAGE).toArray();
      const covered = this.#unname(who, [name, ...about.map((row) => row.about_name), ...by.map((row) => row.by_name)], [...about, ...by].map((row) => row.number));
      for (const row of about) {
        // What is sealed for the law keeps its box, its files and its end, and the box alone says who. The number of a member is in the address of a profile too.
        if (row.state !== 'sealed') { this.letFiles(row); this.sql.exec("UPDATE cases SET item = NULL, files = '[]' WHERE id = ?", row.id); }
        this.sql.exec(`UPDATE cases SET about_num = NULL, about_name = '', spot = ${LEFT},
          target = replace(target, ?, 'former') WHERE id = ?`, who, row.id);
      }
      for (const { id } of by) this.sql.exec("UPDATE cases SET by_num = NULL, by_name = '', note = '' WHERE id = ?", id);
      full = about.length === PAGE || by.length === PAGE;
      return covered + about.length + by.length + count('DELETE FROM reports WHERE by_num = ?')
        + count("DELETE FROM stands WHERE num = ? AND act <> 'ban'") + count('DELETE FROM seated WHERE num = ?')
        // A bar keeps the prints of its address. Its reason was told, and an operator may have typed the name in it.
        + count("UPDATE stands SET why = '' WHERE num = ? AND why <> ''")
        // A message that has not left yet has nobody to reach any more.
        + count("DELETE FROM owed WHERE (kind = 'ops:tell' AND target = ?1) OR (kind = 'ops:paper' AND target LIKE '% ' || ?1)");
    });
    return { gone, more: full };
  }
  /** The name goes out of each reason of the log, of a case and of a suspension. In those about this member, each part of it goes too. Gives how many reasons changed. */
  #unname(who: Num, names: readonly string[], theirs: readonly string[]): number {
    if (!names.some(Boolean)) return 0;
    const whole = covering(names, FORMER), each = covering([...names, ...names.flatMap(partsOf)], FORMER), marks = [who, ...theirs];
    const turn = (rows: readonly { key: string | number; of: string; why: string }[], sql: string): number => {
      let changed = 0;
      for (const { key, of, why } of rows) {
        const said = (marks.some((mark) => of.includes(mark) || why.includes(mark)) ? each : whole)(why);
        if (said !== why) { this.sql.exec(sql, said, key); changed++; }
      }
      return changed;
    };
    const rows = (sql: string) => this.sql.exec<{ key: string | number; of: string; why: string }>(sql).toArray();
    let changed = turn(rows("SELECT id AS key, number || ' ' || COALESCE(about_num, '') AS of, why FROM cases WHERE why <> ''"), 'UPDATE cases SET why = ? WHERE id = ?')
      + turn(rows("SELECT num AS key, num AS of, why FROM stands WHERE why <> ''"), 'UPDATE stands SET why = ? WHERE num = ?');
    // The log only grows, so it is read in pieces.
    for (let after = 0; ;) {
      const page = rows(`SELECT n AS key, item AS of, why FROM log WHERE n > ${after} ORDER BY n LIMIT ${LOOKED}`);
      changed += turn(page.filter((one) => one.why), 'UPDATE log SET why = ? WHERE n = ?');
      if (page.length < LOOKED) return changed;
      after = Number(page.at(-1)!.key);
    }
  }
  protected override opening(after: Opening): void {
    super.opening(after);
    for (const who of after.erased) while (this.#erase(who).more) { /* one page at a time */ }
  }
}

const cursor = (next: string | null): [number, string] => {
  const [, at, id] = /^(\d{1,15})\.(.{1,80})$/.exec(next ?? '') ?? [];
  return at && id ? [Number(at), id] : [Number.MAX_SAFE_INTEGER, ''];
};
function paged<R extends { at: number; id: string }, T>(rows: readonly R[], most: number, view: (row: R) => T): Page<T> {
  const page = rows.slice(0, most), last = page.at(-1);
  return { rows: page.map(view), next: rows.length > most && last ? `${last.at}.${last.id}` : null };
}

