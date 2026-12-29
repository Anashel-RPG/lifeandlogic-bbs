// follows: owner, view, ceiling
// The MailBox of a member: its rows, its folders, its trash, its orders, its search and its history. Nothing leaves from here: person.ts sends and receives.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import type { Opening } from '#hub-core/object/copy';
import type { Handler } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { isPerson } from '#hub-core/vault/person';
import { personAt } from '../ask';
import { letGo } from '../files/holds';
import type { Part, Stored } from '../inside';
import { pageOf } from '../leave/page';
import { PersonPeople } from '../people/person';
import { holds, indexed, matchOf, pieceOf, wordsOf } from '../search/fold';
import { FORMER, type Addressee, type At, type Num, type Page, type PersonRef, type Sorted } from '../shapes/base';
import type { Act, Folder, HistoryRow, Letter, LetterRow, Parent, Priority } from '../shapes/mail';
import type { Hit } from '../shapes/search';
import type { Glance } from '../sign/person';
import { cursorOf, DAY, fileRef, keyIn, nameNow, namesOf, orderOf, ownOf, PAGE, sortKey, withoutHeads, type Key } from './rules';
import { DELIVERY, LETTERS } from './steps';

export interface People {
  readonly to: readonly Addressee[]; readonly cc: readonly Addressee[]; readonly bcc: readonly Addressee[];
  /** Whose names the board wrote inside the text. No page and no copy of the account gets this list. */
  readonly heads?: readonly PersonRef[];
}
export type Invited = { readonly kind: 'date' | 'room'; readonly id: string };
export type Shown = 'mailbox' | 'trash' | 'shut';
/** One line of the MailBox, as it is kept. */
export interface Kept extends Record<string, SqlStorageValue> {
  n: number; id: string; way: 'in' | 'out' | 'draft'; from_id: string | null; from_name: string; people: string; who: string; subject: string; body: string; files: string; file_count: number;
  size: number; at: number; unread: number; priority: Priority; parent: string | null; invitation: string | null; box: string; was: string; gone: number | null;
  shut: 'fold' | 'remove' | 'seal' | 'hold' | null;
  board: number; held: number; awaits: string | null; staff: number;
}
export interface NewRow {
  readonly id: string; readonly way: Kept['way']; readonly from: PersonRef; readonly people: People; readonly subject: string; readonly body: string; readonly files: readonly Stored[];
  readonly at: At; readonly priority: Priority; readonly parent: Parent | null; readonly unread?: boolean; readonly invitation?: Invited; readonly board?: boolean; readonly held?: boolean;
  readonly awaits?: readonly string[]; readonly staff?: boolean;
  /** The text of a draft: only its size is kept in the list. */
  readonly extra?: string;
}
interface FolderRow extends Record<string, SqlStorageValue> { id: string; name: string; parent: string | null; at: number; gone: number | null }

/** The rows of a list, without their text. */
const LINE = 'n, id, way, from_id, who, subject, at, size, unread, file_count, priority, box, gone';
const TRASH_DAYS = 30, REMEMBERED = 90 * DAY, FOLDERS = 1000, WORDS_PAGE = 200, NAMED_PAGE = 200, PARTS = 100, HOUR = 3_600_000,
  /** How many letters with the words of a search are put in the order of their hours. */
  LOOKED = 1_000,
  /** Pages of the index that one step joins, and how long the steps go on in one turn. */
  JOINED = 200, JOINING = 200, UNSETTLED = "('files', 'later', 'owed', 'recalling')";
const bytes = (text: string): number => new TextEncoder().encode(text).length;
export const peopleOf = (row: Pick<Kept, 'people'>): People => JSON.parse(row.people) as People;
export const filesIn = (row: Pick<Kept, 'files'>): Stored[] => JSON.parse(row.files) as Stored[];

export abstract class PersonBox extends PersonPeople {
  static override readonly STEPS: readonly Step[] = [...PersonPeople.STEPS, LETTERS, DELIVERY];
  /** The words are made again from the letters. */
  static override readonly LEFT_OUT: readonly string[] = [...PersonPeople.LEFT_OUT, 'letter_words'];

  protected override jobs(): Readonly<Record<string, Job>> {
    return { ...super.jobs(), trash: { seconds: 60, run: () => this.#emptyTrash() }, 'mail-words': { seconds: 60, run: () => this.#wordsAgain() },
      'mail-join': { seconds: 60, run: () => this.#join() } };
  }
  protected override owes(): Readonly<Record<string, Handler>> {
    return { ...super.owes(), 'mail:loose': async ({ target, ref }) => letGo(this.env.FILES, JSON.parse(ref) as Stored[], target.split('/')[0]!),
      'mail:meet': async ({ target }) => {
        const said = await personAt(this.env, target).met(target, this.num);
        if (isRefusal(said) && said.refused !== 'NOT_FOUND') throw new Error('the other member did not hear');
        // Nobody has this number any more: it leaves whole, one page at a time, and no visit has to come for it.
        if (isRefusal(said)) while (this.write(() => this.drops(target)).more) await scheduler.wait(0);
      } };
  }
  protected override opening(after: Opening): void {
    super.opening(after);
    this.#waits = null;
    this.sql.exec("INSERT INTO letter_words (letter_words) VALUES ('delete-all')");
    this.ctx.storage.kv.put('mail-words', 0);
    this.wakeFor('mail-words');
  }
  /** What the layer of the dates and the one of the rooms say of an invitation. */
  protected answerTo(_invitation: Invited): 'yes' | 'no' | 'maybe' | null { return null; }
  /** Every open page of this member asks again for what it shows. */
  protected mailSays(): void { this.says({ say: 'mail', unread: this.#unread() }); }
  protected override glance(): Glance { return { ...super.glance(), unread: this.#unread() }; }
  /** A member who is suspended or gone writes nothing, even when the door let them in a moment before. */
  protected closed(num: Num): Refusal | undefined { return this.bindTo(num) ?? (this.facts?.standing === 'member' ? undefined : refuse('CLOSED')); }

  // ── One row ──

  protected row(id: string): Kept | undefined { return this.sql.exec<Kept>('SELECT * FROM letters WHERE id = ?', id).toArray()[0]; }
  /** A letter that this member may open: received or sent, and not taken away by the operator. */
  protected open(id: string): Kept | undefined { const row = this.row(id); return row && row.way !== 'draft' && row.box !== 'shut' ? row : undefined; }

  protected lay({ id, way, from, people, subject, body, files, at, priority, parent, unread = false, invitation, board = false, held = true, awaits, staff = false, extra = '' }: NewRow): void {
    const { to, cc, bcc, heads = [] } = people, who = way === 'in' ? nameNow(from) : namesOf(to) || namesOf(cc) || namesOf(bcc),
      size = bytes(subject) + bytes(body) + bytes(extra) + files.reduce((sum, f) => sum + f.size, 0);
    this.sql.exec(`INSERT INTO letters (id, way, from_id, from_name, people, who, who_key, subject, subject_key, body, files, file_count, size,
      at, unread, priority, parent, invitation, box, was, board, held, awaits, staff)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'mailbox', 'mailbox', ?, ?, ?, ?)`,
      id, way, from.id, from.name, JSON.stringify({ to, cc, bcc, ...(heads.length && { heads }) }), who, sortKey(who), subject, sortKey(subject), body, JSON.stringify(files),
        files.length + (awaits?.length ?? 0), size, at,
        unread ? 1 : 0, priority,
      parent && JSON.stringify(parent), invitation ? JSON.stringify(invitation) : null, board ? 1 : 0, held ? 1 : 0, awaits?.length ? JSON.stringify(awaits) : null, staff ? 1 : 0);
    if (way !== 'draft') this.#learn(this.row(id)!);
    for (const one of new Set([from.id, ...[...to, ...cc, ...bcc, ...heads].map((a) => a.id)])) if (one) this.nameIn(one, id);
  }
  /** This person's name is in this row, so that the end of their account finds it. */
  protected nameIn(who: Num, letter: string): void {
    const known = this.sql.exec("SELECT 1 FROM named n JOIN traces t ON t.place = 'person' AND t.id = n.who WHERE n.who = ? LIMIT 1", who).toArray().length > 0;
    this.sql.exec('INSERT OR IGNORE INTO named (who, letter) VALUES (?, ?)', who, letter);
    if (!known && who !== this.num && isPerson(who)) this.#meets(who);
  }
  /**
   * The first of my letters that names this person: their object has to know my number, so that the end of their account comes here. Somebody who left goes out of here at once.
   * A trace alone proves nothing: it may be there because they keep my number, and not because they know that I keep theirs.
   */
  #meets(who: Num): void { this.trace('person', who); this.owe('mail:meet', who, ''); }
  /** Another member keeps my number or my name in a letter, a draft or a history. No page ever shows who. */
  met(num: Num, who: Num): true | Refusal {
    const no = this.bindTo(num) ?? (this.facts?.name ? undefined : refuse('NOT_FOUND')); if (no) return no;
    this.write(() => this.trace('person', who));
    return true;
  }
  #learn({ n, subject, body, files }: Kept): void {
    const names = (JSON.parse(files) as Stored[]).map((f) => `${f.name} ${f.about ?? ''}`).join('\n');
    this.sql.exec('INSERT INTO letter_words (rowid, subject, body, files) VALUES (?, ?, ?, ?)', n, indexed(subject), indexed(body), indexed(names));
  }
  /** The words again, after a letter took its files, or lost everything. `less`: some of them have to leave. */
  protected learnAgain(id: string, less = false): void {
    const row = this.row(id);
    if (!row || row.way === 'draft') return;
    if (less) this.#wordsLeave();
    this.sql.exec('DELETE FROM letter_words WHERE rowid = ?', row.n);
    if (row.shut !== 'seal') this.#learn(row);
  }
  #wordsLeave(): void { this.wakeFor('mail-join', Date.now() + HOUR); }
  /**
   * A word that was taken out stays in the pages of the index until they are joined into new ones: in a table that keeps no text, a deletion is only a mark, and the setting « secure-delete »
   * of the engine changes nothing there. An hour after, so that a whole trash that is emptied is joined once.
   */
  #join(): number | null {
    const began = Date.now(), { kv } = this.ctx.storage, changes = (): number => this.sql.exec<{ n: number }>('SELECT total_changes() AS n').one().n;
    for (let pages = kv.get('mail-joining') ? JOINED : -JOINED; Date.now() - began < JOINING; pages = JOINED) {
      const before = changes();
      this.sql.exec("INSERT INTO letter_words (letter_words, rank) VALUES ('merge', ?)", pages);
      if (changes() - before < 2) { kv.delete('mail-joining'); return null; }
    }
    kv.put('mail-joining', true);
    return Date.now();
  }
  #wordsAgain(): number | null {
    const after = this.ctx.storage.kv.get<number>('mail-words');
    if (after === undefined) return null;
    const { rows, more } = pageOf(this.sql.exec<Kept>('SELECT * FROM letters WHERE n > ? ORDER BY n LIMIT ?', after, WORDS_PAGE + 1), WORDS_PAGE, (r) => r.body.length);
    this.write(() => {
      for (const row of rows) this.learnAgain(row.id);
      if (!more) this.ctx.storage.kv.delete('mail-words'); else this.ctx.storage.kv.put('mail-words', rows.at(-1)!.n);
    });
    return more ? Date.now() : null;
  }

  /** The files that a row or a draft kept lose this mark, by owed work: a bucket that is silent does not stop the change. */
  protected loosen(files: readonly Stored[], holder: string): void {
    if (files.length) this.owe('mail:loose', `${holder}/${crypto.randomUUID()}`, JSON.stringify(files.map(({ id, key }) => ({ id, key }))));
  }
  protected holderOf(id: string): string { return `${this.num}.${id}`; }
  /** The row leaves for good, with its words, its history and its marks. Its number stays known, so that nothing late brings it back. */
  protected remove(row: Kept): void {
    this.loosen(filesIn(row), this.holderOf(row.id));
    this.#wordsLeave();
    this.sql.exec('DELETE FROM letter_words WHERE rowid = ?', row.n);
    for (const table of ['mail_history', 'copies', 'named']) this.sql.exec(`DELETE FROM ${table} WHERE letter = ?`, row.id);
    this.sql.exec('DELETE FROM letters WHERE n = ?', row.n);
  }

  // ── The list ──

  #folders(): FolderRow[] { return this.sql.exec<FolderRow>('SELECT * FROM folders ORDER BY name, id').toArray(); }
  /** This folder and every folder inside it, at any depth. */
  #under(top: string, all: readonly FolderRow[]): Set<string> {
    const found = new Set([top]);
    for (let before = 0; before < found.size;) { before = found.size; for (const f of all) if (f.parent && found.has(f.parent)) found.add(f.id); }
    return found;
  }
  /** The folders that are in the trash, with what they hold. */
  #away(all = this.#folders()): Set<string> { return new Set(all.filter((f) => f.gone !== null).flatMap((f) => [...this.#under(f.id, all)])); }
  /** How many letters are not read, for as long as nothing changes here. Every change forgets it. */
  #waits: number | null = null;
  protected override write<T>(work: () => T): T {
    this.#waits = null;
    try { return super.write(work); } finally { this.#waits = null; }
  }
  /** The save of a draft. A draft is never « not read », so the count that was right before is right after, and thousands of rows are not counted at each pause of the writer. */
  protected writeDraft<T>(work: () => T): T {
    const waits = this.#unread(), done = this.write(() => { this.#waits = waits; return work(); });
    this.#waits = waits;
    return done;
  }
  #unread(): number { return this.#waits ??= this.#countUnread(); }
  #countUnread(): number {
    const away = this.#away();
    return this.sql.exec<{ box: string; n: number }>("SELECT box, COUNT(*) AS n FROM letters WHERE unread = 1 AND box NOT IN ('trash', 'shut') GROUP BY box").toArray()
      .reduce((sum, { box, n }) => sum + (away.has(box) ? 0 : n), 0);
  }
  /** What has not left yet. Null: it waits for its files. Undefined: everything has left. */
  #leaves(id: string): At | null | undefined {
    const [one] = this.sql.exec<{ files: number; due: number | null }>("SELECT SUM(state = 'files') AS files, MIN(CASE state WHEN 'later' THEN due END) AS due FROM copies WHERE letter = ?",
      id).toArray();
    return one?.files ? null : one?.due ?? undefined;
  }
  protected line(row: Kept): LetterRow {
    const { id, way, who, subject, at, size, unread, file_count: files, priority, box, gone } = row, leaves = way === 'out' ? this.#leaves(id) : undefined;
    return { id, way, who, subject, at, size, unread: unread === 1, files, priority, folder: box, ...(gone !== null && { gone }), ...(leaves !== undefined && { leaves }) };
  }

  /** One page of one folder. The next one starts after a row and never at a rank, so a letter that arrives moves nothing and hides nothing. */
  mail(num: Num, { folder = 'mailbox', next, ...sorted }: { readonly folder?: string; readonly next?: string } & Sorted): Page<LetterRow> | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (folder === 'shut' || (folder !== 'mailbox' && folder !== 'trash' && !this.#folders().some((f) => f.id === folder))) return refuse('NOT_FOUND');
    const order = orderOf(sorted), key: Key | null = next ? keyIn(next, order) : [];
    if (!key) return refuse('BAD_REQUEST', 'next');
    const { columns, down } = order, after = key.length ? ` AND (${columns.join(', ')}) ${down ? '<' : '>'} (${columns.map(() => '?').join(', ')})` : '';
    const by = columns.map((c) => `${c} ${down ? 'DESC' : 'ASC'}`).join(', ');
    const rows = this.sql.exec<Kept>(`SELECT ${LINE}, who_key, subject_key FROM letters WHERE box = ?${after} ORDER BY ${by} LIMIT ?`, folder, ...key, PAGE + 1).toArray(), last = rows[PAGE - 1];
    return { rows: rows.slice(0, PAGE).map((r) => this.line(r)), next: rows.length > PAGE && last ? cursorOf(columns.map((c) => last[c] as string | number)) : null };
  }

  /** One letter, whole. Somebody who received it in blind copy sees themselves there, and nobody else ever does. */
  openLetter(num: Num, id: string): Letter | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.open(id);
    return row ? this.#view(row) : refuse('NOT_FOUND');
  }
  #view(row: Kept): Letter {
    const { to, cc, bcc } = peopleOf(row), me: Addressee = { kind: 'person', id: this.num, name: this.ref.name }, invitation = row.invitation ? JSON.parse(row.invitation) as Invited : undefined;
    const blind = row.way === 'in' && !row.board && !invitation && ![...to, ...cc].some((a) => a.id === this.num);
    let parent = row.parent ? JSON.parse(row.parent) as Parent : null;
    if (parent?.kind === 'letter' && !this.open(parent.id)) parent = this.open(ownOf(parent.id)) ? { kind: 'letter', id: ownOf(parent.id) } : null;
    return {
      ...this.line(row), from: { id: row.from_id, name: row.from_name }, to, cc, bcc: row.way === 'out' ? bcc : blind ? [me] : [], body: row.body,
      attached: filesIn(row).map((f) => fileRef(f, `/files/mail/${row.id}/${f.id}`)), parent, ...(invitation && { invitation: { ...invitation, answered: this.answerTo(invitation) } }),
    };
  }

  // ── The history ──

  /** One line of a history. With `once`, the same news a second time changes nothing. True when it was new. */
  protected note(letter: string, act: Act, who: PersonRef, at: At, note?: string, once?: string): boolean {
    if (who.id) this.nameIn(who.id, letter);
    return this.sql.exec('INSERT OR IGNORE INTO mail_history (letter, act, who_id, who_name, at, note, once) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING 1',
      letter, act, who.id, who.name, at, note ?? null, once ? `${letter}/${act}/${once}` : null).toArray().length > 0;
  }
  /** What the sender may know of their letter, or what a receiver did with theirs. Each one keeps their own, so a receiver never learns what another one did. */
  history(num: Num, id: string): Page<HistoryRow> | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (!this.open(id)) return refuse('NOT_FOUND');
    const rows = this.sql.exec<{ act: Act; who_id: string | null; who_name: string; at: number;
      note: string | null }>('SELECT act, who_id, who_name, at, note FROM mail_history WHERE letter = ? ORDER BY at, n', id).toArray();
    return { rows: rows.map(({ act, who_id, who_name, at, note }) => ({ act, who: { id: who_id, name: who_name }, at, ...(note !== null && { note }) })), next: null };
  }

  // ── Folders, moves and the trash ──

  folders(num: Num): Page<Folder> | Refusal {
    const no = this.bindTo(num); if (no) return no;
    // Two counts, and an index alone answers each of them. One count of both opens every letter, with its text.
    const of = (where: string): Map<string, number> => new Map(this.sql.exec<{ box: string; n: number }>(`SELECT box, COUNT(*) AS n FROM letters ${where} GROUP BY box`).toArray()
      .map(({ box, n }) => [box, n]));
    const all = this.#folders(), many = of(''), waiting = of('WHERE unread = 1');
    const count = (id: string): { count: number; unread: number } => ({ count: many.get(id) ?? 0, unread: waiting.get(id) ?? 0 });
    const rows = all.map(({ id, name, parent, gone }): Folder => ({ id, name, parent: gone === null ? parent : 'trash', ...count(id), ...(gone !== null && { gone }) }));
    return { rows: [...rows, { id: 'trash', name: 'Trash', parent: null, count: count('trash').count, unread: 0 }], next: null };
  }
  #folder(id: string): FolderRow | undefined { return this.sql.exec<FolderRow>('SELECT * FROM folders WHERE id = ?', id).toArray()[0]; }
  /** A folder as the MailBox shows it, for the copy of the account. */
  #nameOf(box: string): string { return box === 'trash' ? 'Trash' : this.#folder(box)?.name ?? 'MailBox'; }
  protected live(id: string): boolean { return this.#folder(id) !== undefined && !this.#away().has(id); }
  #folderView(id: string): Folder {
    const { name, parent } = this.#folder(id)!, { n, unread } = this.sql.exec<{ n: number; unread: number }>('SELECT COUNT(*) AS n, COALESCE(SUM(unread), 0) AS unread FROM letters WHERE box = ?',
      id).one();
    return { id, name, parent, count: n, unread };
  }
  /** The same name in the same place is the same folder: a button pressed twice makes one. */
  newFolder(num: Num, name: string, parent: string | null): Folder | Refusal {
    const no = this.closed(num); if (no) return no;
    if (!name) return refuse('BAD_REQUEST', 'empty');
    if (parent !== null && !this.live(parent)) return refuse('NOT_FOUND');
    const all = this.#folders(), had = all.find((f) => f.name === name && f.parent === parent && f.gone === null), id = had?.id ?? `f-${crypto.randomUUID()}`;
    if (!had && all.length >= FOLDERS) return refuse('BAD_REQUEST', 'full');
    if (!had) this.write(() => { this.sql.exec('INSERT INTO folders (id, name, parent, at) VALUES (?, ?, ?, ?)', id, name, parent, Date.now()); this.mailSays(); });
    return this.#folderView(id);
  }
  renameFolder(num: Num, id: string, name: string): Folder | Refusal {
    const no = this.closed(num); if (no) return no;
    if (!name) return refuse('BAD_REQUEST', 'empty');
    if (!this.#folder(id)) return refuse('NOT_FOUND');
    this.write(() => { this.sql.exec('UPDATE folders SET name = ? WHERE id = ?', name, id); this.mailSays(); });
    return this.#folderView(id);
  }
  /** Without `sure` it says how many things are inside, and changes nothing. */
  dropFolder(num: Num, id: string, sure: boolean): { readonly inside: number; readonly done: boolean } | Refusal {
    const no = this.closed(num); if (no) return no;
    const folder = this.#folder(id);
    if (!folder) return refuse('NOT_FOUND');
    const within = this.#under(id, this.#folders()), inside = within.size - 1 + this.#letters([...within]);
    if (sure) this.#toTrash([id]);
    return { inside, done: sure || folder.gone !== null };
  }
  #letters(boxes: readonly string[]): number { return this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM letters WHERE box IN (SELECT value FROM json_each(?))', JSON.stringify(boxes)).one().n; }

  /** What these numbers name: letters, drafts and folders. When none of them is here, nothing is said of why. */
  #known(ids: readonly string[]): { readonly rows: readonly Kept[]; readonly folders: readonly FolderRow[] } | null {
    const rows = ids.flatMap((id) => { const row = this.row(id); return row && row.box !== 'shut' ? [row] : []; }), folders = ids.flatMap((id) => this.#folder(id) ?? []);
    return rows.length || folders.length ? { rows, folders } : null;
  }
  move(num: Num, ids: readonly string[], to: string): true | Refusal {
    const no = this.closed(num); if (no) return no;
    if (to === 'trash') return this.toTrash(num, ids);
    const known = this.#known(ids), all = this.#folders();
    if (!known || (to !== 'mailbox' && !this.live(to))) return refuse('NOT_FOUND');
    if (known.folders.some((f) => this.#under(f.id, all).has(to))) return refuse('BAD_REQUEST', 'inside');
    this.write(() => {
      for (const { n } of known.rows) this.sql.exec('UPDATE letters SET box = ?, was = ?, gone = NULL WHERE n = ?', to, to, n);
      for (const { id } of known.folders) this.sql.exec('UPDATE folders SET parent = ?, gone = NULL WHERE id = ?', to === 'mailbox' ? null : to, id);
      this.mailSays();
    });
    return true;
  }
  /** Into the trash, for 30 days. What is there already keeps its day. The copies of other people do not change. */
  toTrash(num: Num, ids: readonly string[]): true | Refusal {
    const no = this.closed(num); if (no) return no;
    if (!this.#known(ids)) return refuse('NOT_FOUND');
    this.#toTrash(ids);
    return true;
  }
  #toTrash(ids: readonly string[]): void {
    const { rows, folders } = this.#known(ids)!, now = Date.now();
    this.write(() => {
      this.wakeFor('trash', now + TRASH_DAYS * DAY);
      for (const { n, box } of rows) if (box !== 'trash') this.sql.exec("UPDATE letters SET was = ?, box = 'trash', gone = ? WHERE n = ?", box, now, n);
      for (const { id, gone } of folders) if (gone === null) this.sql.exec('UPDATE folders SET gone = ? WHERE id = ?', now, id);
      this.mailSays();
    });
  }
  /** Back where it was. When that place is in the trash too, it comes back at the top. */
  putBack(num: Num, ids: readonly string[]): true | Refusal {
    const no = this.closed(num); if (no) return no;
    const known = this.#known(ids);
    if (!known) return refuse('NOT_FOUND');
    this.write(() => {
      for (const { id, gone } of known.folders) if (gone !== null) this.sql.exec('UPDATE folders SET gone = NULL WHERE id = ?', id);
      for (const { id, gone, parent } of known.folders) if (gone !== null && parent !== null && !this.live(parent)) this.sql.exec('UPDATE folders SET parent = NULL WHERE id = ?', id);
      for (const { n, box, was } of known.rows) if (box === 'trash') {
        const to = was === 'mailbox' || this.live(was) ? was : 'mailbox';
        this.sql.exec('UPDATE letters SET box = ?, was = ?, gone = NULL WHERE n = ?', to, to, n);
      }
      this.mailSays();
    });
    return true;
  }
  /** What was removed for good is known by its number for 90 days, so that nothing late brings it back. */
  protected remembers(id: string, at: At): boolean {
    this.wakeFor('trash', at + REMEMBERED);
    return this.sql.exec('INSERT OR IGNORE INTO arrived (letter, at) VALUES (?, ?) RETURNING 1', id, at).toArray().length > 0;
  }
  /** After 30 days it leaves for good, a page at a time. A letter that has not reached everybody yet waits one more day. */
  #emptyTrash(): number | null {
    const now = Date.now(), limit = now - TRASH_DAYS * DAY, all = this.#folders(), old = all.filter((f) => f.gone !== null && f.gone <= limit);
    const boxes = [...new Set(old.flatMap((f) => [...this.#under(f.id, all)]))], named = JSON.stringify(boxes);
    const settled = `NOT EXISTS (SELECT 1 FROM copies c WHERE c.letter = l.id AND c.state IN ${UNSETTLED})`;
    const { rows, more } = pageOf(this.sql.exec<Kept>(`SELECT * FROM letters l WHERE ((box = 'trash' AND gone <= ?) OR box IN (SELECT value FROM json_each(?))) AND ${settled} LIMIT ?`,
      limit, named, WORDS_PAGE + 1), WORDS_PAGE, (r) => r.body.length);
    this.write(() => {
      for (const row of rows) { if (row.way === 'draft') this.endDraft(row.id, null); else this.remove(row); }
      if (!this.#letters(boxes)) for (const id of boxes) {
        this.sql.exec('DELETE FROM folders WHERE id = ?', id);
        if (this.unpinned('folder', id)) this.says({ say: 'desk' });
      }
      if (rows.length || boxes.length) this.mailSays();
    });
    if (more) return now;
    this.sql.exec('DELETE FROM arrived WHERE at <= ? AND letter NOT IN (SELECT id FROM letters)', now - REMEMBERED);
    const { oldest } = this.sql.exec<{ oldest: number | null }>('SELECT MIN(at) AS oldest FROM arrived WHERE letter NOT IN (SELECT id FROM letters)').one(),
      known = oldest === null ? Infinity : Math.max(oldest + REMEMBERED, now + DAY);
    const { first } = this.sql.exec<{ first: number | null }>(`SELECT MIN(gone) AS first FROM
      (SELECT gone FROM letters WHERE box = 'trash' AND gone IS NOT NULL UNION ALL SELECT gone FROM folders WHERE gone IS NOT NULL)`).one();
    const next = Math.min(known, first === null ? Infinity : first <= limit ? now + DAY : first + TRASH_DAYS * DAY);
    return next === Infinity ? null : next;
  }
  /** The draft leaves the list. `letter`: the one that it became, or null when it was thrown away. The layer of the drafts does it. */
  protected abstract endDraft(id: string, letter: string | null): void;
  /** The same for a text that is not sent yet: these names leave the lines that the board wrote in it. */
  protected abstract unheadDraft(id: string, names: readonly string[]): void;
  /** And this number leaves its addresses. */
  protected abstract unnameDraft(id: string, who: Num): void;

  // ── The search ──

  /**
   * The letters that hold these words, received and sent, the newest first. The trash is not searched. A common word is in most letters, so the reading goes back from the last one that came
   * and stops after LOOKED of them. A letter that waited for its file or for its turn has another hour than its number says: it stands at its hour here, as it does in the MailBox.
   */
  search(num: Num, q: string, most: number, only?: 'files'): readonly Hit[] | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const words = wordsOf(q), all = this.#folders();
    if (!words.length) return [];
    const shut = JSON.stringify(['trash', 'shut', ...this.#away(all)]), match = only ? `{files} : (${matchOf(words)})` : matchOf(words), limit = Math.min(Math.max(Math.trunc(most) || 1, 1), 200);
    const found = this.sql.exec<{ id: string; at: At }>(`SELECT l.id, l.at FROM letter_words w JOIN letters l ON l.n = w.rowid
      WHERE letter_words MATCH ? AND l.box NOT IN (SELECT value FROM json_each(?)) ORDER BY w.rowid DESC LIMIT ?`, match, shut, LOOKED).toArray();
    const rows = found.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)).slice(0, limit).map(({ id }) => this.row(id)!);
    return rows.flatMap((row) => {
      const { id, at, subject, body } = row, base = { who: row.from_id === null ? FORMER : row.from_name, from: row.from_id, place: this.#placeOf(row.box, all), at };
      const files = filesIn(row).filter((f) => holds(`${f.name} ${f.about ?? ''}`,
        words)).map((f): Hit => ({ ...base, target: { kind: 'file', file: f.id, in: { letter: id } }, subject: f.name, piece: f.about ?? '' }));
      return only || (files.length && !holds(`${subject}\n${body}`, words)) ? files : [{ ...base, target: { kind: 'letter', id } as const, subject, piece: pieceOf(body, words) }, ...files];
    }).slice(0, limit);
  }
  #placeOf(box: string, all: readonly FolderRow[]): string {
    const way: string[] = [];
    for (let at = all.find((f) => f.id === box); at && way.length < 50; at = all.find((f) => f.id === at!.parent)) way.unshift(at.name);
    return ['MailBox', ...way].join(' › ');
  }

  // ── The copy of the account, and the people who left ──

  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    return {
      ...super.parts(),
      letters: async (next) => {
        const { rows, more } = pageOf(this.sql.exec<Kept>("SELECT * FROM letters WHERE n > ? AND way <> 'draft' AND box <> 'shut' ORDER BY n LIMIT ?", Number(next ?? 0), PARTS + 1), PARTS,
          (r) => r.body.length);
        return { rows: rows.map((r) => ({ kind: 'letter', value: { ...this.#view(r), folder: this.#nameOf(r.box) }, files: filesIn(r) })), files: [], next: more ? String(rows.at(-1)!.n) : null };
      },
      folders: async () => ({ rows: this.#folders().map(({ id }) => ({ kind: 'folder', value: this.#folderView(id) })), files: [], next: null }),
    };
  }
  /** The name leaves the lines that the board wrote over a message that was sent on, and the words that the search keeps. */
  #unhead(row: Kept, names: readonly string[]): void {
    if (row.way === 'draft') this.unheadDraft(row.id, names); else this.reword(row, withoutHeads(row.body, names));
  }
  /** A letter that is kept loses some of its words, and the search loses them too. */
  protected reword(row: Kept, body: string): void {
    if (body === row.body) return;
    this.sql.exec('UPDATE letters SET body = ?, size = ? WHERE n = ?', body, row.size - bytes(row.body) + bytes(body), row.n);
    this.learnAgain(row.id, true);
  }
  /** The name leaves, and the letters stay. */
  protected override drops(who: Num): { gone: number; more: boolean } {
    // A page ends by its size too: hundreds of long drafts that name one person would pass the memory of this object.
    const above = super.drops(who), { rows: found, more } = pageOf(this.sql.exec<{ letter: string; size: number }>(`SELECT n.letter,
        COALESCE(LENGTH(l.body), 0) + COALESCE(LENGTH(d.content), 0) AS size
      FROM named n LEFT JOIN letters l ON l.id = n.letter LEFT JOIN drafts d ON d.id = n.letter WHERE n.who = ? LIMIT ?`, who, NAMED_PAGE + 1), NAMED_PAGE, (r) => r.size);
    const without = (list: readonly Addressee[]): Addressee[] => list.map((a) => (a.id === who ? { ...a, id: '', name: FORMER } : a));
    for (const { letter } of found) {
      const row = this.row(letter);
      if (row) {
        const { to, cc, bcc, heads = [] } = peopleOf(row), others = heads.filter((h) => h.id !== who), author = row.from_id === who;
        const people: People = { to: without(to), cc: without(cc), bcc: without(bcc), ...(others.length && { heads: others }) };
        const name = row.way === 'in' ? (author ? FORMER : row.who) : namesOf(people.to) || namesOf(people.cc) || namesOf(people.bcc);
        // The number of a date holds the number of who made it, and that date is gone.
        const invitation = row.invitation?.includes(who) ? null : row.invitation;
        this.sql.exec('UPDATE letters SET from_id = ?, from_name = ?, people = ?, who = ?, who_key = ?, invitation = ? WHERE n = ?',
          author ? null : row.from_id, author ? FORMER : row.from_name, JSON.stringify(people), name, sortKey(name), invitation, row.n);
        if (row.way === 'draft') this.unnameDraft(row.id, who);
        if (others.length < heads.length) this.#unhead(row, heads.filter((h) => h.id === who).map((h) => h.name));
      }
      this.sql.exec('UPDATE mail_history SET who_id = NULL, who_name = ?, once = NULL WHERE letter = ? AND who_id = ?', FORMER, letter, who);
      this.sql.exec('DELETE FROM named WHERE who = ? AND letter = ?', who, letter);
    }
    if (found.length) this.mailSays();
    return { gone: above.gone + found.length, more: above.more || more };
  }
}
