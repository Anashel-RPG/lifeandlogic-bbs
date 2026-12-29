// follows: owner, door, queue
import { isRefusal, refuse, Refused, type Refusal, type Word } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import type { Opening } from '#hub-core/object/copy';
import { erased } from '#hub-core/object/erase';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { BOARD, boardAt, deskAt, from, personAt, wordsAt } from '../ask';
import { hold, letGo } from '../files/holds';
import { pageOf } from '../leave/page';
import { headsIn, withoutHeads } from '../mail/rules';
import { nameless } from '../ops/cases';
import type { Decided, Item, NewPost, Part, Posted, Reworded, Shut, Stored, Words } from '../inside';
import { FORMER, type Addressee, type Can, type Num, type Page, type PersonRef, type Role } from '../shapes/base';
import type { Post, Posts, PostState } from '../shapes/conf';
import type { Draft, HistoryRow } from '../shapes/mail';
import { ConferenceBase, served } from './conference';
import { holding, ownLines, quotes, unquoted, type Holds, type Quoted } from './quotes';
import { filesOf, foldedIn, goneIn, heldIn, holdOf, LISTED, mineOf, ORDER, postOf, POSTS, rowOf, seenBy, underOf, veilOf, wasOf, withFold } from './rows';
import type { ActRow, By, Hand, Row, Told, Was } from './rows';
import { answerTitle, atLeast, canOf, closed, type Asks } from './rules';
import { folded, titleKey } from './letters';

type Addressed = Item & { readonly to: readonly Addressee[] };

/** Somebody who has no place of their own: the view that the edge copy keeps for every member. No number of a member looks like it. */
export const ANYONE = 'anyone';
const DAY = 86_400_000, STAYS = 30 * DAY, NEW = 7 * DAY, PAGE = 50, THREAD = 200, FORGET = 200, COPY = 100, WORDS = 200, BYTES = 1_000_000, AROUND = 2, FRESH = 10_000;
const QUOTES = 'quotes:', TOGETHER = 50_000, LOOKED = 300_000, UP = 100;

export abstract class ConferencePosts extends ConferenceBase {
  static override readonly STEPS: readonly Step[] = [...ConferenceBase.STEPS, ...POSTS];
  #holds: { readonly at: number; readonly on: boolean } | null = null;

  protected override jobs(): Readonly<Record<string, Job>> { return { ...super.jobs(), ends: { seconds: 60, run: () => this.#ends() } }; }
  protected override owes(): Readonly<Record<string, Handler>> {
    return {
      ...super.owes(),
      // The search holds what can be read, and is told of the post as it is now.
      'conf:words': async ({ target }) => {
        const n = Number(target), row = this.about ? this.#row(n) : undefined;
        await served(row?.state === 'live' ? wordsAt(this.env).learn('words-1', this.#words(row)) : wordsAt(this.env).unlearn('words-1', this.me, n));
      },
      'conf:unlearn': async () => served(wordsAt(this.env).unlearn('words-1', this.me, null)),
      'conf:decided': async ({ target, ref }) => {
        const n = Number(target.split('.')[0]), row = this.#row(n), told = JSON.parse(ref) as Told, about = this.about;
        if (!row?.who || !about) return;
        const draft = told.state === 'refused' && row.kept ? this.#back(row, about.name) : undefined;
        await served(personAt(this.env, row.who).decided(row.who, { conference: this.me, name: about.name, n, ...told, ...(draft && { draft, heads: this.#heads(n) }) } satisfies Decided), true);
      },
      // Words of somebody who left went out of the post of somebody else. They leave the copy that its author kept, and the one of a report.
      'conf:reworded': async ({ target }) => {
        const row = this.#row(Number(target)); if (!row?.kept) return;
        const { who, n, body } = row, now = { conference: this.me, n, body } satisfies Reworded;
        if (who) await served(personAt(this.env, who).reworded(who, now), true);
        await served(deskAt(this.env).reworded('desk', now));
      },
      'conf:files': async ({ target, ref }) => letGo(this.env.FILES, JSON.parse(ref) as Pick<Stored, 'id' | 'key'>[], `${this.me}.${target}`),
      // An older copy came back. A conference that ended since had let the files of its posts go: each post holds its own again. The posts are found a page at a time.
      'conf:hold': async ({ target }) => {
        const all = this.sql.exec<{ n: number }>("SELECT n FROM posts WHERE files <> '' AND draft IS NOT NULL AND n > ? ORDER BY n LIMIT ?", Number(target), COPY).toArray(), last = all.at(-1);
        if (last) this.write(() => { for (const { n } of all) this.owe('conf:mark', String(n), ''); if (all.length === COPY) this.owe('conf:hold', String(last.n), ''); });
      },
      'conf:mark': async ({ target }) => {
        const row = this.#row(Number(target)), holder = `${this.me}.${row?.draft}`; if (!row?.files || !row.draft) return;
        await hold(this.env.FILES, filesOf(row), holder);
        if (!this.#row(row.n)?.files) await letGo(this.env.FILES, filesOf(row), holder); // it was removed meanwhile
      },
      // Somebody whose name stands over a message that was sent on here: the end of their account must find this conference. When it has ended, the name leaves now.
      'conf:named': async ({ target: who }) => {
        if (!this.sql.exec('SELECT 1 FROM heads WHERE who = ? LIMIT 1', who).toArray().length) return;
        const said = await personAt(this.env, who).went(who, 'conference', this.me);
        if (!isRefusal(said)) return;
        if (said.refused !== 'NOT_FOUND') throw new Refused(said.refused as Word, said.why);
        const { changed, left } = this.#unnamed(who);
        if (changed) this.tell({ say: 'posts', last: this.now.last, v: this.now.v });
        return left ? { again: Date.now() } : undefined;
      },
      // The operator's list of what waits. A closed conference is never named there while somebody runs it. Without anybody, it is the operator's, and they hear its name.
      'conf:waits': async () => {
        const about = this.about, unled = this.unled(), said = about !== null && (unled || !closed(about)),
          desk = deskAt(this.env) as unknown as { waits(desk: string, id: string, name: string, pending: number, unled: boolean): Promise<unknown> };
        await served(desk.waits('desk', this.me, said ? about.name : '', said ? this.waiting() : 0, unled));
      },
    };
  }

  // ── What the layers above and the base ask ──
  #row(n: number): Row | undefined { return this.sql.exec<Row>('SELECT * FROM posts WHERE n = ?', n).toArray()[0]; }
  protected override waiting(): number { return this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM posts WHERE state = 'pending'").one().n; }
  protected override particular(most: number): readonly Num[] {
    const rows = this.sql.exec<{ who: Num }>(`SELECT DISTINCT who FROM posts INDEXED BY posts_aside
      WHERE kept = 1 AND state IN ('pending', 'refused', 'removed', 'folded') AND who > '' LIMIT ?`, most);
    return rows.toArray().map((r) => r.who);
  }
  /** The files of a post, for whoever reads the whole of it now, and for nobody else. The caller asks for the right to download. */
  protected postFiles(n: number, who: Num | null, staff: boolean): readonly Stored[] {
    const row = this.about ? this.#row(n) : undefined;
    return row && seenBy(row, who, this.can(who, staff)) === 'whole' ? filesOf(row) : [];
  }
  protected withFiles(before: number | null, most: number): readonly { n: number; from: PersonRef; at: number; subject: string; body: string; state: PostState; files: readonly Stored[] }[] {
    // Without the « + », SQLite takes the index of the states and reads every post of the conference.
    return this.sql.exec<Row>("SELECT * FROM posts WHERE held > 0 AND +state IN ('live', 'pending') AND n < ? ORDER BY n DESC LIMIT ?", before ?? Number.MAX_SAFE_INTEGER, most).toArray()
      .map((row) => ({ n: row.n, from: { id: row.who || null, name: row.name }, at: row.at, subject: row.subject, body: row.body, state: row.state, files: filesOf(row) }));
  }

  // ── A new post ──
  /** The folder of a home that a new post names. One that left meanwhile, or that never was, puts it in the first window. An answer stays with what it answers. */
  protected folderIn(id: string | undefined): string | null { return this.about?.home?.folders.some((f) => f.id === id) ? id! : null; }
  /** Once for each id of each author. The right is asked here, after the last wait and in the same stretch as the write. `from.id` is null for the board alone: no door can say so. */
  async post(id: string, sent: NewPost): Promise<Posted | Refusal> {
    const no = this.known(id); if (no) return no;
    try {
      // The door asked the list of operators at the sending, and a message can wait its turn since. Somebody who left the list writes as the member that they are.
      const { from: { id: who }, staff: _, ...rest } = sent, still = sent.staff === true && who !== null && await from(() => personAt(this.env, who).operates(who));
      const what: NewPost = { ...rest, from: sent.from, ...(still && { staff: true as const }) };
      const slow = this.#fresh(what) ? await this.#slowed(what.from.id) : false;
      return this.known(id) ?? this.#take(what, slow);
    } catch (e) { if (e instanceof Refused) return refuse(e.word, e.why); throw e; }
  }
  #fresh({ from: { id }, staff }: NewPost): boolean { return this.#firstsWait(id, staff === true); }
  #firstsWait(who: Num | null, staff: boolean): boolean { return who !== null && !this.about!.supervised && this.roleHere(who, staff) === 'contributor'; }
  /** Whether what this person writes waits for a yes. */
  #waits(role: Role, slow: boolean): boolean { return !atLeast(role, 'approver') && (this.about!.supervised || slow); }
  /** Whether the first posts of new members wait, and this member is one: here for less than a week, and with nothing approved here yet. */
  async #slowed(who: Num | null): Promise<boolean> {
    if (who === null || erased(this.ctx.storage, who)) return false;
    if (!this.#holds || Date.now() - this.#holds.at > FRESH) this.#holds = { on: (await from(() => boardAt(this.env).settings(BOARD))).holdNew, at: Date.now() };
    if (!this.#holds.on || this.sql.exec("SELECT 1 FROM posts WHERE who = ? AND state = 'live' LIMIT 1", who).toArray().length) return false;
    const seen = await personAt(this.env, who).profile(who, who);
    return isRefusal(seen) || Date.now() - seen.since < NEW;
  }
  #take(what: NewPost, slow: boolean): Posted | Refusal {
    const { id: who, name } = what.from, author = who ?? '';
    if (who !== null && erased(this.ctx.storage, who)) return refuse('NOT_FOUND');
    const [was] = this.sql.exec<Posted & Record<string, SqlStorageValue>>('SELECT n, state FROM posts WHERE who = ? AND draft = ?', author, what.id).toArray();
    if (was) return { n: was.n, state: was.state };
    const no = who === null ? 'controller' as const : this.may(this.me, who, 'post', what.staff === true);
    if (isRefusal(no)) return no;
    // Its author took it back while it was on its way. It has arrived, and nobody sees it.
    if (this.sql.exec('SELECT 1 FROM taken WHERE who = ? AND draft = ?', author, what.id).toArray().length) return { n: 0, state: 'removed' };
    const state: PostState = this.#waits(no, slow) ? 'pending' : 'live';
    const up = what.parent === null ? undefined : this.#row(what.parent), parent = up && seenBy(up, who, canOf(no)) !== 'nothing' ? up : undefined;
    // An answer that quotes such a line brings the name along, so the names of the post above are looked for too.
    const heads = headsIn(what.body, [...what.heads ?? [], ...parent ? this.#heads(parent.n) : []]), left = heads.filter((h) => erased(this.ctx.storage, h.id!));
    const body = withoutHeads(what.body, left.map((h) => h.name));
    const n = this.write(() => {
      const { now } = this, next = now.top + 1, at = Date.now();
      const subject = what.subject || (parent?.state === 'live' ? answerTitle(parent.subject) : '');
      const size = new TextEncoder().encode(body).length + what.files.reduce((sum, f) => sum + f.size, 0);
      this.sql.exec(`INSERT INTO posts (n, draft, who, name, fold, subject, key, at, size, files, held, state, shown, kept, was, thread, parent, depth, folder, about, why, hand, ends, body)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, NULL, ?, ?, ?, ?, ?, '', NULL, NULL, ?)`,
      next, what.id, author, name, folded(name), subject, titleKey(subject), at, size, what.files.length ? JSON.stringify(what.files) : '', what.files.length, state,
      parent?.thread ?? next, parent?.n ?? null, parent ? parent.depth + 1 : 0, parent ? parent.folder : this.folderIn(what.folder), what.about ?? '', body);
      for (const head of heads) {
        if (left.includes(head)) continue;
        this.sql.exec('INSERT INTO heads (who, n, name) VALUES (?, ?, ?) ON CONFLICT (who, n) DO UPDATE SET name = heads.name || char(10) || excluded.name', head.id, next, head.name);
        this.owe('conf:named', head.id!, '');
      }
      this.#did(next, { act: 'sent', who: what.from, why: '' }, at);
      this.now = { ...now, v: now.v + 1, top: next, ...(state === 'live' && { last: next, at, live: now.live + 1 }) };
      if (state === 'live') this.#spread(next); else this.owe('conf:waits', 'desk', '');
      return next;
    });
    this.tell({ say: 'posts', last: this.now.last, v: this.now.v });
    return { n, state };
  }
  #did(n: number, { act, who, why }: By, at: number): void { this.sql.exec('INSERT INTO acts (n, act, who, name, at, note) VALUES (?, ?, ?, ?, ?, ?)', n, act, who.id, who.name, at, why); }
  /** The search and the lobby hear of what readers can open now. */
  #spread(n: number): void { this.owe('conf:words', String(n), ''); this.owe('conf:moved', BOARD, ''); }

  // ── Reading ──
  /** The rows that this reader finds in a list: what a plain reader finds, one's own, and for a moderator what can still be put back. Every list of messages asks it. */
  protected found(who: Num | null, staff: boolean, can: Can, folder?: string): { readonly where: string[]; readonly held: SqlStorageValue[] } {
    const kept = "kept = 1 AND hand IS NOT 'hold'", back = can.remove ? ` OR (state = 'removed' AND ${kept})` : '', own = who ? ` OR (who = ? AND ${kept})` : '';
    const where = [`(shown = 1${back}${own})`, ...(who || staff ? [] : ["state <> 'pending'"]), ...(folder ? ['folder IS ?'] : [])];
    return { where, held: [...(who ? [who] : []), ...(folder ? [folder === 'front' ? null : folder] : [])] };
  }
  /** By number, the newest page first and its newest row last. By a heading, the whole list in that order. The rows of one discussion with `thread`. */
  posts(id: string, who: Num | null, ask: Asks, staff = false): Posts | Refusal {
    const no = this.may(id, who, 'list', staff); if (isRefusal(no)) return no;
    const can = this.can(who, staff), { v, last } = this.now, most = ask.thread ? THREAD : PAGE, { where, held } = this.found(who, staff, can, ask.folder);
    for (const [column, one] of [['thread', ask.thread], ['who', ask.who]] as const) if (one) { where.push(`${column} = ?`); held.push(one); }
    if (ask.sort) { const page = this.#sorted(ask.sort, ask.down ?? false, ask.next ?? null, where, held, who, can); return isRefusal(page) ? page : { v, last, ...page }; }
    if (ask.before) { where.push('n < ?'); held.push(ask.before); }
    if (ask.after !== undefined) { where.push('n > ?'); held.push(ask.after); }
    const up = ask.after !== undefined || ask.thread !== undefined;
    const rows = this.sql.exec<Row>(`SELECT ${LISTED} FROM posts WHERE ${where.join(' AND ')} ORDER BY n ${up ? 'ASC' : 'DESC'} LIMIT ?`, ...held, most + 1).toArray(), page = rows.slice(0, most);
    if (!up) page.reverse();
    return { v, last, rows: page.map((row) => rowOf(row, seenBy(row, who, can))), more: rows.length > most, ...(!up && !ask.before && { gone: goneIn(this.sql, this.now.top) }) };
  }
  #sorted(
    sort: NonNullable<Asks['sort']>, down: boolean, next: number | null, where: string[], held: SqlStorageValue[], who: Num | null, can: Can,
  ): Pick<Posts, 'rows' | 'more' | 'next'> | Refusal {
    const column = ORDER[sort], way = down ? 'DESC' : 'ASC', beyond = down ? '<' : '>', veil = veilOf(sort, can), seen = where.join(' AND ');
    const veiled = veil ? `(${veil.states} AND NOT (${veil.open}))` : '0', given: SqlStorageValue[] = veil ? [who] : [];
    // The next page begins after a row that this reader finds in this very list. Any other number would be compared with what it hides.
    const from = next === null ? null : this.sql.exec<Row & { apart: number }>(
      `SELECT ${LISTED}, ${veiled} AS apart FROM posts WHERE ${seen} AND n = ?`, ...given, ...held, next).toArray()[0];
    if (from === undefined) return refuse('NOT_FOUND');
    const rows: Row[] = [], parts = veil ? (down ? [0, 1] : [1, 0]) : [0];
    for (const apart of from ? parts.slice(parts.indexOf(from.apart)) : parts) {
      const after = from?.apart === apart, left = PAGE + 1 - rows.length;
      if (left <= 0) break;
      const place = !after ? '' : apart ? ` AND n ${beyond} ?` : ` AND (${column}, n) ${beyond} (?, ?)`, at: SqlStorageValue[] = !after ? [] : apart ? [from.n] : [from[column], from.n];
      const those = apart ? `posts INDEXED BY posts_state WHERE ${seen} AND ${veiled}` : `posts WHERE ${seen}${veil ? ` AND NOT ${veiled}` : ''}`;
      rows.push(...this.sql.exec<Row>(`SELECT ${LISTED} FROM ${those}${place} ORDER BY ${apart ? '' : `${column} ${way}, `}n ${way} LIMIT ?`, ...held, ...given, ...at, left).toArray());
    }
    const page = rows.slice(0, PAGE), more = rows.length > PAGE;
    return { rows: page.map((row) => rowOf(row, seenBy(row, who, can))), more, next: more ? String(page.at(-1)!.n) : null };
  }
  /** Changes nothing: the page marks what was read. A post that waits opens for its author and for who may approve it. */
  read(id: string, who: Num | null, n: number, staff = false): Post | Refusal {
    const no = this.may(id, who, 'read', staff); if (isRefusal(no)) return no;
    const row = this.#row(n), can = this.can(who, staff), shows = row ? seenBy(row, who, can) : 'nothing';
    return !row || shows === 'nothing' || shows === 'title' ? refuse('NOT_FOUND') : postOf(id, row, shows, can.download);
  }
  /** Whose names the board wrote in the text of this post, for a draft that takes the text along. A door of ours asks, and no page gets them. */
  headsOf(id: string, who: Num, n: number, staff = false): readonly PersonRef[] | Refusal {
    const post = this.read(id, who, n, staff);
    return isRefusal(post) ? post : this.#heads(n);
  }
  #heads(n: number): PersonRef[] {
    return this.sql.exec<{ who: Num; name: string }>('SELECT who, name FROM heads WHERE n = ?', n).toArray().flatMap(({ who, name: all }) => all.split('\n').map((name) => ({ id: who, name })));
  }
  /** What was done with this post, the oldest first. When the member who asks read it for the first time is known by their own object, and the door adds it. Nobody else's reading is shown. */
  history(id: string, who: Num, n: number, staff = false): Page<HistoryRow> | Refusal {
    const no = this.may(id, who, 'read', staff); if (isRefusal(no)) return no;
    const row = this.#row(n), can = this.can(who, staff);
    if (!row || seenBy(row, who, can) !== 'whole') return refuse('NOT_FOUND');
    // A reason is for the author and for those who decide.
    const reasons = mineOf(row, who) || can.approve;
    const rows = this.sql.exec<ActRow>('SELECT * FROM acts WHERE n = ? ORDER BY at, rowid LIMIT 500', n).toArray()
      .map(({ act, who: by, name, at, note }) => ({ act, who: { id: by, name }, at, ...(reasons && note && { note }) }));
    return { rows, next: null };
  }

  // ── What is decided about a post ──
  decide(id: string, by: PersonRef & { readonly id: Num }, n: number, yes: boolean, why: string, staff = false): true | Refusal {
    const no = this.may(id, by.id, 'approve', staff); if (isRefusal(no)) return no;
    const row = this.#row(n);
    if (!row || seenBy(row, by.id, this.can(by.id, staff)) !== 'whole') return refuse('NOT_FOUND');
    if (row.state === (yes ? 'live' : 'refused')) return true;
    if (row.state !== 'pending') return refuse('CHANGED', 'changed');
    if (!yes && !why) return refuse('BAD_REQUEST', 'empty');
    this.#turn(row, yes ? 'live' : 'refused', { who: by, why: yes ? '' : why, act: yes ? 'approved' : 'refused' }, { hand: null, told: true, logged: true });
    return true;
  }
  /** An author removes their own, for no reason given. Somebody else's asks for the right and for a reason. */
  remove(id: string, by: PersonRef & { readonly id: Num }, n: number, why: string, staff = false): true | Refusal {
    const no = this.may(id, by.id, 'list', staff); if (isRefusal(no)) return no;
    const row = this.#row(n), can = this.can(by.id, staff), mine = row !== undefined && mineOf(row, by.id);
    if (!row || (!mine && seenBy(row, by.id, can) === 'nothing')) return refuse('NOT_FOUND');
    if (!mine && !can.remove) return refuse('CLOSED');
    if (row.state === 'removed') return true;
    if (!mine && !why) return refuse('BAD_REQUEST', 'empty');
    this.#turn(row, 'removed', { who: by, why: mine ? '' : why, act: 'removed' }, { hand: mine ? 'author' : 'moderator', told: !mine, logged: !mine });
    return true;
  }
  /**
   * For 30 days. The one who removed it decides: its author for theirs, and a moderator for what a moderator removed. It goes back to where it was, under its fold when it had one.
   * For an author, putting back is posting: it asks for the right to write as it is now, and waits for a yes where a new post would wait.
   */
  async restore(id: string, by: PersonRef & { readonly id: Num }, n: number, staff = false): Promise<true | Refusal> {
    const no = this.may(id, by.id, 'list', staff); if (isRefusal(no)) return no;
    try {
      const theirs = this.#row(n), asks = theirs?.state === 'removed' && theirs.hand === 'author' && mineOf(theirs, by.id) && this.#firstsWait(by.id, staff);
      return this.#restored(id, by, n, staff, asks ? await this.#slowed(by.id) : false);
    } catch (e) { if (e instanceof Refused) return refuse(e.word, e.why); throw e; }
  }
  #restored(id: string, by: PersonRef & { readonly id: Num }, n: number, staff: boolean, slow: boolean): true | Refusal {
    const no = this.may(id, by.id, 'list', staff); if (isRefusal(no)) return no;
    const row = this.#row(n), can = this.can(by.id, staff), mine = row !== undefined && mineOf(row, by.id);
    if (!row || (!mine && seenBy(row, by.id, can) === 'nothing')) return refuse('NOT_FOUND');
    if (!mine && !can.remove) return refuse('CLOSED');
    if (row.state !== 'removed') return true;
    if (!row.kept) return refuse('CHANGED', 'old');
    if (row.hand === 'author' ? !mine : row.hand !== 'moderator' || !can.remove) return refuse('CLOSED');
    let under = underOf(row.was);
    if (row.hand === 'author') {
      const role = this.may(id, by.id, 'post', staff); if (isRefusal(role)) return role;
      if (under === 'live' && this.#waits(role, slow)) under = 'pending';
    }
    const back = foldedIn(row.was) ? 'folded' : under;
    this.#turn(row, back, { who: by, why: '', act: 'restored' }, { hand: null, told: !mine, logged: !mine, ...(back === 'folded' && { was: under }) });
    return true;
  }
  /** The author takes a message back by the id of its sending. One that has not arrived yet never appears. */
  takeBack(id: string, who: Num, post: string): 'gone' | Refusal {
    const no = this.known(id); if (no) return no.refused === 'NOT_FOUND' ? 'gone' : no;
    const [row] = this.sql.exec<Row>('SELECT * FROM posts WHERE who = ? AND draft = ?', who, post).toArray();
    if (row && row.state !== 'removed') this.#turn(row, 'removed', { who: { id: who, name: row.name }, why: '', act: 'unsent' }, { hand: 'author', told: false, logged: false });
    if (!row && !erased(this.ctx.storage, who)) this.write(() => this.sql.exec('INSERT OR IGNORE INTO taken (who, draft, at) VALUES (?, ?, ?)', who, post, Date.now()));
    return 'gone';
  }
  /** The operator closes one post, opens it again, removes it, or seals it for the law. The desk has written it in its log. What is sealed leaves here at once, and the desk holds it. */
  shut(id: string, n: number, how: Shut, why: string, file?: string): true | Refusal { return this.known(id) ?? (n ? this.#shut(n, how, why, true) : this.shutFront(how, file)); }
  /** `told`: the author hears of a removal, and of its end. */
  #shut(n: number, how: Shut, why: string, told: boolean): true | Refusal {
    const row = this.#row(n), who = { id: null, name: this.env.BOARD };
    if (!row) return refuse('NOT_FOUND');
    if (row.hand === 'seal') return how === 'seal' ? true : refuse('CHANGED', 'changed');
    if (row.hand === 'hold' && how !== 'seal') {
      if (how === 'free') this.#freed(row, who);
      return how === 'free' || how === 'hold' ? true : refuse('CHANGED', 'changed');
    }
    if (how === 'free' || (how === 'hold' && !row.kept)) return true; // nothing is held, or nothing of it is left to hold
    if (how === 'seal') this.#turn(row, 'removed', row.hand === 'hold' ? null : { who, why, act: 'removed' }, { hand: 'seal', told: false, logged: false, was: null });
    else if (how === 'hold') this.#turn(row, 'removed', { who, why: '', act: 'removed' }, { hand: 'hold', told: false, logged: false, was: holdOf(row) });
    else if (how === 'fold') {
      if (row.state === 'live' || row.state === 'pending') this.#turn(row, 'folded', null, { hand: null, told: false, logged: false });
      // It is away for now. It comes back folded.
      else if (row.state === 'removed') this.#under(row, withFold(row.was));
    } else if (how === 'remove') {
      // The decision of the operator holds, whoever removed it before. Nobody else puts it back.
      const theirs = row.state === 'removed' ? row.hand : null;
      if (theirs !== 'operator' && theirs !== 'both') this.#turn(row, 'removed', { who, why, act: 'removed' }, { hand: theirs === 'author' ? 'both' : 'operator', told, logged: false });
    } else if (row.state === 'folded') this.#turn(row, underOf(row.was), null, { hand: null, told: false, logged: false });
    else if (row.state === 'removed') {
      if (!row.kept) return refuse('CHANGED', 'old');
      // What its own author removed stays removed. Its author alone puts it back, and no fold is on it any more.
      if (row.hand === 'author' && !foldedIn(row.was)) return refuse('CHANGED', 'old');
      if (row.hand === 'author') this.#under(row, underOf(row.was));
      else if (row.hand === 'both') this.#turn(row, 'removed', { who, why, act: 'restored' }, { hand: 'author', told: false, logged: false, was: underOf(row.was) });
      else this.#turn(row, underOf(row.was), { who, why, act: 'restored' }, { hand: null, told, logged: false });
    }
    return true;
  }

  /** The report was a mistake: the post is again what it was before it was held. */
  #freed(row: Row, who: By['who']): void {
    const { state, was, hand, why, ends } = heldIn(row);
    this.#turn(row, state, { who, why: '', act: 'restored' }, { hand, told: false, logged: false, was });
    if (ends !== null || why) this.write(() => { this.sql.exec('UPDATE posts SET why = ?, ends = ? WHERE n = ?', why, ends, row.n); if (ends) this.wakeFor('ends', ends); });
  }
  /** Where a removed post goes back to. Nobody sees a difference while it is away. */
  #under(row: Row, was: Was): void { if (row.kept && was !== row.was && underOf(row.was) !== 'refused') this.write(() => this.sql.exec('UPDATE posts SET was = ? WHERE n = ?', was, row.n)); }
  /** The one way for a post to change its state: the row, its history, the numbers, the search, the lobby, the author, the log and the lines. */
  #turn(row: Row, state: PostState, by: By | null, { hand, told, logged, was = wasOf(row, state) }: { hand: Hand | null; told: boolean; logged: boolean; was?: Was | null }): void {
    const { n } = row, at = Date.now(), away = state === 'removed' || state === 'refused', sealed = hand === 'seal';
    // The 30 days of a text begin with the first removal.
    const ends = !away || hand === 'hold' ? null : row.state === 'removed' && state === 'removed' && !sealed ? row.ends : at + STAYS;
    this.write(() => {
      this.sql.exec('UPDATE posts SET state = ?, was = ?, hand = ?, why = ?, ends = ? WHERE n = ?', state, was, hand, by?.why ?? '', ends, n);
      if (sealed) this.#blank(row, at + STAYS);
      if (ends) this.wakeFor('ends', ends);
      if (by) this.#did(n, by, at);
      this.#show(n);
      this.#count(Number(state === 'live') - Number(row.state === 'live'));
      this.touch(true);
      this.#spread(n);
      if (state === 'pending' || row.state === 'pending') this.owe('conf:waits', 'desk', '');
      if (told && by) this.owe('conf:decided', `${n}.${by.act}`, JSON.stringify({ state, why: by.why, by: by.who, at } satisfies Told));
      if (logged && by) this.note(by.who.id, `post ${by.act}`, `${n}.${this.me}`, nameless(by.why, [{ num: row.who || null, name: row.name }]));
    });
    this.tell({ say: 'changed', n, v: this.now.v });
  }
  /** Whether a plain reader finds this post in the list. A removed one keeps its place while an answer stands under it, and so does the one above it. */
  #show(n: number): void {
    for (let at: number | null = n; at !== null;) {
      const [row]: Pick<Row, 'state' | 'parent' | 'shown'>[] = this.sql.exec<Pick<Row, 'state' | 'parent' | 'shown'>>('SELECT state, parent, shown FROM posts WHERE n = ?', at).toArray();
      if (!row) return;
      const under = this.sql.exec('SELECT 1 FROM posts WHERE parent = ? AND shown = 1 LIMIT 1', at).toArray().length;
      const shown = row.state === 'refused' ? 0 : row.state === 'removed' ? Number(under > 0) : 1;
      if (at !== n && shown === row.shown) return;
      this.sql.exec('UPDATE posts SET shown = ? WHERE n = ?', shown, at);
      at = row.parent;
    }
  }
  /** `more`: how many can be read that could not, or fewer than none. The newest number is found again. */
  #count(more: number): void {
    const [newest] = this.sql.exec<{ n: number; at: number }>("SELECT n, at FROM posts WHERE state = 'live' ORDER BY n DESC LIMIT 1").toArray(), { now } = this;
    this.now = { ...now, live: now.live + more, last: newest?.n ?? 0, at: newest?.at ?? this.about?.made ?? 0 };
  }
  /** The text leaves, and its files once nobody else has them. `ends`: when the row's last trace is looked at again. */
  #blank(row: Row, ends: number | null): void {
    // Of a sealed post the files are let go in 30 days: the desk holds them by then. Their names leave now.
    const keep = ends !== null && row.held > 0 ? JSON.stringify(filesOf(row).map(({ id, key }) => ({ id, key }))) : '';
    this.sql.exec("UPDATE posts SET subject = '', key = '', body = '', about = '', why = '', size = 0, held = 0, kept = 0, files = ?, ends = ? WHERE n = ?", keep, ends, row.n);
    this.sql.exec('DELETE FROM heads WHERE n = ?', row.n);
    if (!keep) this.#release(row);
  }
  #release(row: Row): void {
    if (row.files && row.draft) this.owe('conf:files', row.draft, JSON.stringify(filesOf(row).map(({ id, key }) => ({ id, key }))));
  }
  /** One post leaves for good. One that has answers under it stays as an empty place. */
  #drop(row: Row): void {
    this.sql.exec('DELETE FROM acts WHERE n = ?', row.n);
    if (this.sql.exec('SELECT 1 FROM posts WHERE parent = ? LIMIT 1', row.n).toArray().length) return this.#blank(row, null);
    this.#release(row);
    this.sql.exec('DELETE FROM posts WHERE n = ?', row.n);
    this.sql.exec('DELETE FROM heads WHERE n = ?', row.n);
  }
  /** The texts that were removed or refused 30 days ago leave, and every post of a conference that ended. */
  #ends(): number | null {
    const over = !this.about, { rows, more } = pageOf(over ? this.sql.exec<Row>('SELECT * FROM posts ORDER BY n DESC LIMIT ?', FORGET + 1)
      : this.sql.exec<Row>('SELECT * FROM posts WHERE ends <= ? ORDER BY ends LIMIT ?', Date.now(), FORGET + 1), FORGET, (r) => r.body.length);
    if (rows.length) this.write(() => { for (const row of rows) this.#drop(row); if (over) this.sql.exec('DELETE FROM taken'); });
    if (more) return Date.now();
    return over ? null : this.sql.exec<{ next: number | null }>('SELECT MIN(ends) AS next FROM posts WHERE ends IS NOT NULL').one().next;
  }
  protected override ending(): void {
    this.owe('conf:unlearn', 'words-1', '');
    this.owe('conf:waits', 'desk', '');
    this.sql.exec("DELETE FROM owed WHERE kind IN ('conf:words', 'conf:decided', 'conf:moved')");
    this.wakeFor('ends');
  }

  // ── For the neighbours ──
  #words({ n, who, subject, body, at, files }: Row): Words {
    return { conference: this.me, n, from: who || null, subject, body, at, ...(files && { files: filesOf({ files }).map((f) => `${f.name} ${f.about ?? ''}`.trim()).join('\n') }) };
  }
  /** Every post that can be read, by number, for an index that is made again. */
  wordsFor(id: string, after: number): { readonly rows: readonly Words[]; readonly more: boolean } | Refusal {
    const no = this.known(id); if (no) return no;
    const rows: Words[] = [];
    let bytes = 0;
    for (const row of this.sql.exec<Row>("SELECT * FROM posts WHERE state = 'live' AND n > ? ORDER BY n LIMIT ?", after, WORDS + 1)) {
      if (rows.length === WORDS || (bytes += row.body.length) > BYTES && rows.length) return { rows, more: true };
      rows.push(this.#words(row));
    }
    return { rows, more: false };
  }
  /**
   * One post for the operator's desk, with where it was and what stands around it in its discussion. In a closed conference it comes alone, as a letter does.
   * `who`: the member who reports it, who must be able to read it.
   */
  postFor(id: string, n: number, who?: Num): Addressed | Refusal {
    const no = who === undefined ? this.known(id) : this.may(id, who, 'read'); if (no && isRefusal(no)) return no;
    const row = this.#row(n);
    if (!row?.kept || row.hand === 'seal' || row.hand === 'hold' || (who !== undefined && seenBy(row, who, this.can(who)) !== 'whole')) return refuse('NOT_FOUND');
    const near = (sign: '<' | '>', way: 'DESC' | 'ASC') =>
      this.sql.exec<Pick<Row, 'n' | 'name' | 'body'>>(`SELECT n, name, body FROM posts WHERE thread = ? AND state = 'live' AND n ${sign} ? ORDER BY n ${way} LIMIT ?`, row.thread, n, AROUND)
        .toArray();
    const about = this.about!, around = closed(about) ? [] : [...near('<', 'DESC').reverse(), ...near('>', 'ASC')]
      .map(({ n: at, name, body }) => ({ who: name, text: body, ...(at > n && { after: true as const }) }));
    return { to: [{ kind: 'conference', id: this.me, name: about.name }], about: { id: row.who || null, name: row.name }, at: row.at, title: row.subject, text: row.body, around, files: filesOf(row) };
  }
  /** The refused text, given back as a draft: the same one at each try. */
  #back(row: Row, name: string): Draft {
    const to = [{ kind: 'conference' as const, id: this.me, name }], parent = row.parent === null ? null : { kind: 'post' as const, conference: this.me, n: row.parent };
    const { subject, body, at } = row, files = filesOf(row).map((f) => f.id);
    return { id: `back-${this.me.slice(2)}-${row.n}`, rev: 1, to, cc: [], bcc: [], typed: { to: name, cc: '', bcc: '' }, subject, body, files, parent, priority: 'normal', at };
  }

  /** The texts of somebody who leaves. An answered one keeps its place, and nothing of them stays in it. */
  override forget(id: string, who: Num): { gone: number; more: boolean } | Refusal {
    const above = super.forget(id, who); if (isRefusal(above)) return above;
    const { rows, more: older } = pageOf(this.sql.exec<Row>('SELECT * FROM posts WHERE who = ? ORDER BY n DESC LIMIT ?', who, FORGET + 1), FORGET, (r) => r.body.length);
    const gone = this.write(() => {
      if (this.about) this.#keepQuoted(who, rows);
      for (const row of rows) {
        this.sql.exec('DELETE FROM owed WHERE kind = ? AND target GLOB ?', 'conf:decided', `${row.n}.*`);
        this.sql.exec(`UPDATE posts SET state = 'removed', was = NULL, hand = CASE WHEN hand IN ('seal', 'hold') THEN 'seal' ELSE 'author' END,
          who = NULL, draft = NULL, name = ?, fold = ? WHERE n = ?`,
          FORMER, folded(FORMER), row.n);
        this.#drop(row);
        if (this.about) { this.#show(row.n); if (row.parent !== null) this.#show(row.parent); this.owe('conf:words', String(row.n), ''); }
      }
      this.sql.exec("DELETE FROM owed WHERE kind = 'conf:named' AND target = ?", who);
      const acts = this.sql.exec('UPDATE acts SET who = NULL, name = ? WHERE who = ?', FORMER, who).rowsWritten;
      const taken = this.sql.exec('DELETE FROM taken WHERE who = ?', who).rowsWritten;
      const late = this.sql.exec<{ target: string; ref: string }>("SELECT target, ref FROM owed WHERE kind = 'conf:decided' AND instr(ref, ?) > 0", who).toArray();
      for (const { target, ref } of late) {
        this.sql.exec("UPDATE owed SET ref = ? WHERE kind = 'conf:decided' AND target = ?", JSON.stringify({ ...JSON.parse(ref) as Told, by: { id: null, name: FORMER } } satisfies Told), target);
      }
      if (rows.length && this.about) {
        this.#count(-rows.filter((r) => r.state === 'live').length);
        this.touch(true);
        this.owe('conf:moved', BOARD, '');
        if (rows.some((r) => r.state === 'pending')) this.owe('conf:waits', 'desk', '');
      }
      return rows.length + Number(acts > 0) + Number(taken > 0);
    });
    const quoted = this.#unquote(who), named = this.#unnamed(who), changed = quoted.changed + named.changed, more = above.more || older || quoted.left || named.left;
    if (rows.length || changed) this.tell({ say: 'posts', last: this.now.last, v: this.now.v });
    // A page of a long discussion where nobody quoted them is a step too: the erase goes on only from a place that moved.
    return { gone: above.gone + gone + changed || Number(more), more };
  }
  /** One page of the posts where the board wrote this name over a message that was sent on. The name leaves that line, and every other word stays. */
  #unnamed(who: Num): { changed: number; left: boolean } {
    const { rows, more } = pageOf(this.sql.exec<Row & { names: string }>('SELECT p.*, h.name AS names FROM heads h JOIN posts p ON p.n = h.n WHERE h.who = ? ORDER BY h.n LIMIT ?', who, FORGET + 1),
      FORGET, (r) => r.body.length);
    if (rows.length) this.write(() => {
      for (const row of rows) {
        this.#rewrite(row, withoutHeads(row.body, row.names.split('\n')));
        this.sql.exec('DELETE FROM heads WHERE who = ? AND n = ?', who, row.n);
      }
      if (this.about) this.touch(true);
    });
    return { changed: rows.length, left: more };
  }
  /** Words of somebody who left go out of the post of somebody else. The search learns it again, and the other copies of the text follow. */
  #rewrite(row: Row, body: string): void {
    const bytes = new TextEncoder();
    this.sql.exec('UPDATE posts SET body = ?, size = ? WHERE n = ?', body, row.size - bytes.encode(row.body).length + bytes.encode(body).length, row.n);
    if (this.about && row.state === 'live') this.owe('conf:words', String(row.n), '');
    this.owe('conf:reworded', String(row.n), '');
  }
  /** Before the texts leave: what may be quoted further down is kept, one entry for some posts of one discussion. */
  #keepQuoted(who: Num, rows: readonly Row[]): void {
    const open = new Map<number, { size: number; said: Quoted['said'][number][] }>();
    const keep = (thread: number, said: Quoted['said']): void => {
      const after = Math.min(...said.map((s) => s.n));
      this.ctx.storage.kv.put(`${QUOTES}${who}:${after}`, { thread, after, said } satisfies Quoted);
    };
    for (const { n, thread, body } of rows) {
      const lines = ownLines(body);
      if (!lines.length || !this.sql.exec('SELECT 1 FROM posts WHERE thread = ? AND n > ? LIMIT 1', thread, n).toArray().length) continue;
      const one = open.get(thread) ?? { size: 0, said: [] };
      if (one.said.length && one.size + body.length > TOGETHER) { keep(thread, one.said); one.size = 0; one.said = []; }
      one.size += body.length; one.said.push({ n, lines });
      open.set(thread, one);
    }
    for (const [thread, { said }] of open) keep(thread, said);
  }
  /** One page of a discussion where somebody who left was quoted. Their words leave the quotes, and the search learns the posts again. */
  #unquote(who: Num): { changed: number; left: boolean } {
    const { kv } = this.ctx.storage, [first] = [...kv.list<Quoted>({ prefix: `${QUOTES}${who}:`, limit: 1 })];
    if (!first) return { changed: 0, left: false };
    const [key, { thread, said, after }] = first, theirs = said.map(({ n, lines }) => ({ n, holds: holding(lines) }));
    const page: Row[] = [];
    let size = 0, changed = 0, over = true;
    for (const row of this.sql.exec<Row>('SELECT * FROM posts WHERE thread = ? AND n > ? AND kept = 1 AND who IS NOT ? ORDER BY n LIMIT ?', thread, after, who, FORGET + 1)) {
      if (page.length === FORGET || (page.length && size + row.body.length > LOOKED)) { over = false; break; }
      page.push(row); size += row.body.length;
    }
    return this.write(() => {
      for (const row of page) {
        if (!quotes(row.body)) continue;
        let others: readonly Holds[] | undefined;
        // The same words can be somebody else's, higher in the discussion. A quote that is as close to theirs is theirs, and it stays.
        const body = unquoted(row.body, (line) => {
          const near = Math.max(0, ...theirs.map((t) => (t.n < row.n ? t.holds(line) : 0)));
          return near > 0 && !(others ??= this.#above(row, who)).some((holds) => holds(line) >= near);
        });
        if (body === null) continue;
        this.#rewrite(row, body);
        changed++;
      }
      if (over) kv.delete(key); else kv.put(key, { thread, said, after: page.at(-1)!.n } satisfies Quoted);
      if (changed && this.about) this.touch(true);
      return { changed, left: [...kv.list({ prefix: `${QUOTES}${who}:`, limit: 1 })].length > 0 };
    });
  }
  /** What the other people wrote in the posts that this one answers, the nearest first. */
  #above(row: Row, who: Num): readonly Holds[] {
    const out: Holds[] = [];
    for (let at = row.parent, steps = 0, size = 0; at !== null && steps < UP && size < LOOKED; steps++) {
      const up = this.#row(at);
      if (!up) break;
      if (up.who !== who && up.kept) { out.push(holding(ownLines(up.body))); size += up.body.length; }
      at = up.parent;
    }
    return out;
  }
  /** What this member wrote here, for the copy of their account. */
  copyFor(id: string, who: Num, next: string | null): Part | Refusal {
    const no = this.bindTo(id); if (no) return no;
    const about = this.about, name = about?.name ?? '';
    const page = pageOf(this.sql.exec<Row>('SELECT * FROM posts WHERE who = ? AND n > ? ORDER BY n LIMIT ?', who, Number(next ?? 0), COPY + 1), COPY, (r) => r.body.length);
    const mine = page.rows.filter((r) => r.kept && r.hand !== 'hold');
    return {
      rows: mine.map((r) => ({
        kind: 'post', value: { conference: id, name, n: r.n, subject: r.subject, body: r.body, at: r.at, state: r.state, ...(r.about && { about: r.about }) }, files: filesOf(r),
      })),
      files: [], next: page.more ? String(page.rows.at(-1)!.n) : null,
    };
  }

  /** What the operator closed or opened here, as the desk has it now. An older copy knows nothing of it. When the desk is silent this throws, and the object stays closed. */
  #closedSince: readonly { readonly n: number; readonly how: Shut; readonly why: string; readonly file?: string }[] = [];
  protected override async bringBack(): Promise<readonly string[]> {
    this.#closedSince = await from(() => deskAt(this.env).closedIn('desk', this.me));
    return super.bringBack();
  }
  /**
   * A copy came back. What the operator closed or opened since is so again, and its author hears nothing twice. The people who left since leave again.
   * No number is given twice, and no edge copy of before answers for what is here now.
   */
  protected override opening(after: Opening): void {
    super.opening(after);
    const { now } = this, floor = Math.max(now.v, Date.now());
    this.now = { ...now, v: floor, w: floor, top: Math.max(now.top, after.highest ?? 0) };
    this.inside(() => {
      if (this.about) for (const { n, how, why, file } of this.#closedSince) {
        const row = how === 'open' ? this.#row(n) : undefined; // what a moderator removed stays removed, and no fold of the desk is on it any more
        if (!n) this.shutFront(how, file); else if (row?.hand === 'moderator') this.#under(row, underOf(row.was)); else this.#shut(n, how, why, false);
      }
      for (const who of after.erased) {
        for (let more = true; more;) {
          const said = this.forget(this.me, who);
          if (isRefusal(said)) throw new Refused(said.refused);
          ({ more } = said);
        }
      }
    });
    if (this.about) { this.owe('conf:plant', BOARD, ''); this.owe('conf:hold', '0', ''); }
  }
}
