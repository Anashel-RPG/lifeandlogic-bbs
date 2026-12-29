// follows: owner, queue, simple
// What a member sends and receives. A message is written once here, with one copy for each person and each conference, and each copy leaves by owed work: one that is silent stops no other.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import type { Opening } from '#hub-core/object/copy';
import type { Emptied, Place } from '#hub-core/object/erase';
import type { Handler } from '#hub-core/outbox';
import { isPerson } from '#hub-core/vault/person';
import { CONFERENCE, conferenceAt, deskAt, from, personAt } from '../ask';
import { hold, letGo } from '../files/holds';
import type { Decided, Happened, Incoming, Item, NewPost, Posted, Reworded, Shut, Stored } from '../inside';
import { pageOf } from '../leave/page';
import { keyOf, partsOf, wordsOf } from '../people/names';
import { FORMER, type Addressee, type At, type Num, type Page, type PersonRef } from '../shapes/base';
import type { Act, Draft, Parent, Sent, UnsentRow } from '../shapes/mail';
import type { Glance } from '../sign/person';
import { greetingIn } from '../words/greetings';
import { letterIn } from '../words/letters';
import { filesIn, peopleOf, type Kept } from './box';
import { PersonDrafts, type Held } from './drafts';
import { BLANK, contentOf, DAY, headsIn, isBlank, MOST, onceEach, ownOf, timesOf, wireOf, type Pace } from './rules';

/** The people and the conferences of one sending, as the door found them just before. `staff`: an operator writes. */
export interface Sending { readonly to: readonly Addressee[]; readonly cc: readonly Addressee[]; readonly bcc: readonly Addressee[]; readonly staff: boolean }
type State = 'files' | 'later' | 'owed' | 'delivered' | 'recalling' | 'gone' | 'kept' | 'refused';
interface Copy extends Record<string, SqlStorageValue> {
  n: number; letter: string; kind: Addressee['kind']; id: string; name: string; way: string; state: State; due: number | null; posted: number | null;
}

const HOUR = 3_600_000, WEEK = 7 * DAY, LEAVES = 'mail-leaves', PACE = 'mail-pace', LOOK = 600_000, INLINE = 4_000, PAGE = 50, COPIES = 200, SUGGESTED = 8;
const refOf = ({ id, name }: Addressee): PersonRef => ({ id: id || null, name }), onceOf = ({ id, n }: Copy): string => id || String(n);
/** Whether this changes what the letter is now. What was emptied for the law stays so. */
const turns = ({ shut }: Kept, how: Shut): boolean => {
  if (shut === 'seal') return false;
  if (shut === 'hold') return how === 'free' || how === 'seal' || how === 'remove'; // a plain « open » is not for a held letter
  return how !== 'free' && (how === 'open' ? shut !== null : shut !== how);
};
/** What closes for the law, and what undoes it, goes to the conferences too. */
const goesFar = (how: string): how is 'seal' | 'hold' | 'free' => how === 'seal' || how === 'hold' || how === 'free';

export abstract class PersonMail extends PersonDrafts {
  protected override jobs(): Readonly<Record<string, Job>> { return { ...super.jobs(), [LEAVES]: { seconds: 60, run: () => this.write(() => this.#turns()) } }; }
  protected override owes(): Readonly<Record<string, Handler>> {
    return {
      ...super.owes(),
      'mail:hold': ({ target, ref }) => this.#mark(target, ref),
      'mail:send': ({ target }) => this.#deliver(target),
      'mail:recall': async ({ target }) => { const copy = this.#copyOf(target); if (copy) await this.#back(copy); },
      'mail:happened': async ({ ref }) => {
        const { to, what } = JSON.parse(ref) as { to: Num; what: Happened };
        this.#heard(to === this.num ? this.happened(to, what) : await personAt(this.env, to).happened(to, what));
      },
      'mail:shut': async ({ target, ref }) => {
        const [letter = '', who = ''] = target.split('/');
        if (CONFERENCE.test(who)) {
          const posted = this.#copyOf(`${letter}/conference/${who}`)?.posted;
          if (goesFar(ref) && posted) this.#heard(await conferenceAt(this.env, who).shut(who, posted, ref, ''));
          return;
        }
        this.#heard(await personAt(this.env, who).shutLetter(who, wireOf(letter), ref as Shut, false));
      },
    };
  }
  /** Somebody who left hears nothing more. Every other refusal is tried again. */
  #heard(answer: true | Refusal): void { if (isRefusal(answer) && answer.refused !== 'NOT_FOUND') throw new Error('the other member did not hear'); }
  protected override glance(): Glance {
    return { ...super.glance(), waiting: this.sql.exec<{ n: number }>("SELECT COUNT(DISTINCT letter) AS n FROM copies WHERE state IN ('files', 'later')").one().n };
  }
  #copies(letter: string): Copy[] { return this.sql.exec<Copy>('SELECT * FROM copies WHERE letter = ? ORDER BY n', letter).toArray(); }
  #copyOf(target: string): Copy | undefined {
    const [letter = '', kind = '', id = ''] = target.split('/');
    return this.sql.exec<Copy>('SELECT * FROM copies WHERE letter = ? AND kind = ? AND id = ?', letter, kind, id).toArray()[0];
  }
  #set({ n }: Copy, state: State, due: At | null = null): void { this.sql.exec('UPDATE copies SET state = ?, due = ? WHERE n = ?', state, due, n); }

  // ── Sending ──

  #sentView({ letter, at }: { readonly letter: string; readonly at: At }): Sent {
    const row = this.row(letter), line = row && this.line(row);
    return line?.leaves === undefined ? { id: letter, at: row?.at ?? at, state: 'sent' } : { id: letter, at: line.at, state: 'waiting', ...(line.leaves !== null && { leaves: line.leaves }) };
  }
  /** For the door, before it asks each person and each conference: the draft, or the letter that it has already become. */
  sending(num: Num, id: string): { readonly sent: Sent } | { readonly draft: Draft } | Refusal {
    const no = this.closed(num); if (no) return no;
    const sent = this.sentAs(id), held = this.held(id);
    if (sent) return sent.letter ? { sent: this.#sentView({ letter: sent.letter, at: sent.at }) } : refuse('CHANGED', 'closed');
    return held ? { draft: { id, rev: held.rev, at: held.at, ...held.content } } : refuse('NOT_FOUND');
  }
  /** The draft becomes one letter with one copy for each address, in one write. The same draft sent twice is one letter, whatever became of the first answer. */
  send(num: Num, id: string, rev: number, { staff, ...given }: Sending): Sent | Refusal {
    const before = this.sending(num, id); if (isRefusal(before)) return before;
    if ('sent' in before) return before.sent;
    const held = this.held(id)!, { content } = held, [to = [], cc = [], bcc = []] = onceEach([given.to, given.cc, given.bcc]), all = [...to, ...cc, ...bcc],
      { files, waiting, lost } = this.filesFor(held);
    if (held.rev !== rev || lost.length) return refuse('CHANGED', 'changed');
    if (!all.length) return refuse('BAD_REQUEST', 'who');
    if (all.length > MOST.people) return refuse('BAD_REQUEST', 'full');
    if (isBlank(content.body) && !content.files.length) return refuse('BAD_REQUEST', 'empty');
    const letter = `s-${crypto.randomUUID()}`, now = Date.now(), me = this.ref;
    return this.write(() => {
      if (waiting.length) this.wakeFor(LEAVES, now + LOOK);
      const { subject, body, priority, parent } = content;
      this.lay({ id: letter, way: 'out', from: me, people: { to, cc, bcc, heads: headsIn(body, peopleOf(this.row(id)!).heads ?? []) }, subject, body, files, awaits: waiting,
        held: !files.length && !waiting.length, at: now, priority, parent, staff });
      for (const [way, list] of Object.entries({ to, cc, bcc })) for (const { kind, id: whom, name } of list) {
        this.sql.exec("INSERT INTO copies (letter, kind, id, name, way, state) VALUES (?, ?, ?, ?, ?, 'files')", letter, kind, whom, name, way);
      }
      this.note(letter, 'created', me, held.made, undefined, 'me');
      if (files.length) this.owe('mail:hold', `${letter}/${id}`, JSON.stringify(held.carried));
      this.endDraft(id, letter);
      this.#told(held, letter, all, now);
      if (!waiting.length) this.#start(letter);
      this.mailSays();
      return this.#sentView({ letter, at: now });
    });
  }
  /** The letter that is answered or sent on keeps it in its history. Its author hears of the answer only when the answer goes to them. */
  #told({ content: { parent }, forwards }: Held, letter: string, all: readonly Addressee[], at: At): void {
    if (forwards && this.open(forwards)) this.note(forwards, 'forwarded', this.ref, at, undefined, letter);
    const row = parent?.kind === 'letter' ? this.open(parent.id) : undefined;
    if (!row || !this.note(row.id, 'replied', this.ref, at, undefined, letter)) return;
    if (all.some((a) => a.id === row.from_id)) this.#tell(row, 'replied', at, letter);
  }

  /** The turn of each copy that waited for the files. What the pace holds back has its time. Inside a change. */
  #start(letter: string): void {
    const now = Date.now(), all = this.#copies(letter).filter((c) => c.state === 'files'), copies = all.filter((c) => c.id), { posts, correspondents } = this.env.LIMITS,
      age = now - (this.facts?.joined ?? now);
    const { pace, due } = timesOf(this.ctx.storage.kv.get<Pace>(PACE) ?? { level: null, strangers: [] }, copies, (who) => who === this.num || this.#knows(who),
      { posts: age < DAY ? posts.first : posts.after, strangers: age < WEEK ? correspondents : null }, now);
    this.ctx.storage.kv.put(PACE, pace);
    // Their account ended while the letter waited for its files.
    for (const copy of all) if (!copy.id) this.#returned(copy, this.row(letter)!, 'who');
    for (const [i, copy] of copies.entries()) if (due[i]! > now) { this.#set(copy, 'later', due[i]); this.wakeFor(LEAVES, due[i]); } else this.#go(copy);
  }
  #knows(who: Num): boolean { return this.sql.exec('SELECT 1 FROM correspondents WHERE who = ?', who).toArray().length > 0; }
  #knownNow({ id, name }: PersonRef, at: At): void {
    if (!id || id === this.num || !isPerson(id)) return;
    this.sql.exec('INSERT INTO correspondents (who, name, at) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET name = excluded.name, at = MAX(at, excluded.at)', id, name, at);
  }
  /** This copy leaves now. Where it goes is written before it goes, so that the end of this account finds it. */
  #go(copy: Copy): void {
    const now = Date.now();
    this.#set(copy, 'owed');
    if (copy.id !== this.num) this.trace(copy.kind, copy.id);
    this.owe('mail:send', `${copy.letter}/${copy.kind}/${copy.id}`, '');
    if (this.note(copy.letter, 'sent', this.ref, now, undefined, 'me')) this.sql.exec('UPDATE letters SET at = ? WHERE id = ?', now, copy.letter);
  }
  /** What waited and whose time has come. A member who is suspended sends nothing: it waits for the end of the suspension. */
  #turns(): number | null {
    const now = Date.now(), away = this.facts?.standing !== 'member';
    for (const { id } of this.sql.exec<{ id: string }>("SELECT id FROM letters WHERE awaits IS NOT NULL AND way = 'out'").toArray()) this.#filesCame(id);
    const due = this.sql.exec<Copy>("SELECT * FROM copies WHERE state = 'later' AND due <= ? ORDER BY due LIMIT 200", now).toArray();
    for (const copy of due) if (away) this.#set(copy, 'later', now + HOUR); else this.#go(copy);
    if (due.length) this.mailSays();
    const { next } = this.sql.exec<{ next: number | null }>("SELECT MIN(due) AS next FROM copies WHERE state = 'later'").one();
    const waits = this.sql.exec("SELECT 1 FROM letters WHERE awaits IS NOT NULL AND way = 'out' LIMIT 1").toArray().length > 0;
    return waits ? Math.min(next ?? Infinity, now + LOOK) : next;
  }

  // ── The files of a letter ──

  /** An upload ended, well or badly. The letters that waited for it look again. Inside the change of the layer of the files. */
  protected fileReady(file: string): void {
    for (const { id } of this.sql.exec<{ id: string }>("SELECT id FROM letters WHERE awaits IS NOT NULL AND way = 'out' AND instr(awaits, ?) > 0", `"${file}"`).toArray()) this.#filesCame(id);
  }
  #filesCame(id: string): void {
    const row = this.row(id)!, awaits = JSON.parse(row.awaits!) as string[], { files, waiting } = this.stored(awaits);
    if (files.length + waiting.length < awaits.length) return this.#takeWhole(row, files);
    if (!files.length) return;
    const all = [...filesIn(row), ...files];
    this.sql.exec('UPDATE letters SET files = ?, awaits = ?, held = 0, size = size + ? WHERE id = ?', JSON.stringify(all), waiting.length ? JSON.stringify(waiting) : null,
      files.reduce((sum, f) => sum + f.size, 0), id);
    this.learnAgain(id);
    this.owe('mail:hold', `${id}/${files[0]!.id}`, '');
    if (!waiting.length) this.#start(id);
    this.mailSays();
  }
  /** One of its files can never come. Nothing has left yet: the whole message is a draft again. */
  #takeWhole(row: Kept, more: readonly Stored[]): void {
    const { to, cc, bcc, heads } = peopleOf(row), carried = [...filesIn(row), ...more];
    this.newDraft({ id: `back-${row.id.slice(2)}`, carried, returned: 'type', heads, content: { ...this.#contentOf(row), to, cc, bcc, files: carried.map((f) => f.id) } });
    this.sql.exec('UPDATE sent SET letter = NULL WHERE letter = ?', row.id);
    this.remove(row);
    this.mailSays();
  }
  #contentOf(row: Kept): Omit<Draft, 'id' | 'rev' | 'at'> {
    return { ...BLANK, subject: row.subject, body: row.body, files: filesIn(row).map((f) => f.id), parent: row.parent ? JSON.parse(row.parent) as Parent : null, priority: row.priority };
  }
  /** Puts the mark of a letter or of a draft beside its files. `before`: files that the draft of this letter carried, whose own mark leaves after. */
  async #mark(target: string, before: string): Promise<void> {
    const [id = '', draft = ''] = target.split('/'), holder = this.holderOf(id);
    const files = (): readonly Stored[] => { const row = this.row(id); return !row ? [] : row.way === 'draft' ? this.held(id)?.carried ?? [] : filesIn(row); }, now = files();
    if (now.length) await hold(this.env.FILES, now, holder);
    const kept = files().map((f) => f.key);
    await letGo(this.env.FILES, now.filter((f) => !kept.includes(f.key)), holder);
    this.write(() => {
      if (kept.length === now.length) this.sql.exec('UPDATE letters SET held = 1 WHERE id = ? AND awaits IS NULL', id);
      if (before) this.loosen(JSON.parse(before) as Stored[], this.holderOf(draft));
    });
  }
  /**
   * Marks files in the name of who will receive them. The layer of the files remembers it, until the receiver has the letter or never will.
   * `way` is the target of the owed `mail:send`.
   */
  protected lend(files: readonly Stored[], holder: string, _way: string): Promise<void> { return hold(this.env.FILES, files, holder); }
  /** What the layer of the files may open for this member: the files of a letter that they hold, or of a draft. Null: not found. */
  protected filesOf(of: { readonly letter: string } | { readonly draft: string }): { readonly from: PersonRef | null; readonly files: readonly Stored[] } | null {
    if ('draft' in of) { const held = this.held(of.draft); return held ? { from: null, files: this.filesFor(held).files } : null; }
    const row = this.open(of.letter);
    return row ? { from: { id: row.from_id, name: row.from_name }, files: filesIn(row) } : null;
  }
  /** The first download of each file goes in the history of this member, and the sender hears of it. Inside a change. */
  protected downloaded(letter: string, file: string): void {
    const row = this.open(letter), found = row && filesIn(row).find((f) => f.id === file), at = Date.now();
    if (row?.way === 'in' && found && this.note(letter, 'downloaded', this.ref, at, found.name, file)) { this.#tell(row, 'downloaded', at, file, found.name); this.mailSays(); }
  }
  /** Owes the news to the author. The board and an invitation ask for none. */
  #tell({ id, from_id, board, invitation }: Kept, act: Act, at: At, once: string, note?: string): void {
    if (!from_id || board || invitation || !isPerson(from_id)) return;
    this.owe('mail:happened', `${id}/${act}/${once}`, JSON.stringify({ to: from_id, what: { id: wireOf(id), act, who: this.ref, at, ...(note !== undefined && { note }) } satisfies Happened }));
  }

  // ── The way of one copy ──

  async #deliver(target: string): Promise<void> {
    const copy = this.#copyOf(target), row = copy && this.row(copy.letter);
    if (!copy || !row || copy.state !== 'owed') return;
    if (row.shut) return void this.write(() => this.#set(copy, 'gone'));
    if (this.facts?.standing === 'suspended') return void this.write(() => { this.wakeFor(LEAVES, Date.now() + HOUR); this.#set(copy, 'later', Date.now() + HOUR); });
    const files = filesIn(row), id = wireOf(row.id), holder = `${copy.id}.${id}`, still = (): boolean => this.#copyOf(target)?.state === 'owed';
    await this.lend(files, holder, target);
    if (!still()) return letGo(this.env.FILES, files, holder);
    const said = copy.kind === 'person' ? await this.#toPerson(copy, row) : await this.#toConference(copy, row, id);
    if (!isRefusal(said)) {
      // Who wrote a message has read it.
      if (typeof said === 'object') this.mark(this.num, { conference: copy.id, read: [said.n] }, true);
      return void this.write(() => {
        if (typeof said === 'object') this.sql.exec('UPDATE copies SET posted = ? WHERE n = ?', said.n, copy.n);
        if (copy.kind === 'person') this.#knownNow(copy, Date.now());
        if (!still()) return;
        this.#set(copy, 'delivered');
        this.note(row.id, 'delivered', refOf(copy), Date.now(), undefined, copy.id);
        if (this.row(row.id)?.shut && copy.id !== this.num) this.owe('mail:shut', `${row.id}/${copy.id}`, this.row(row.id)!.shut!);
        this.mailSays();
      });
    }
    if (said.refused === 'TRY_AGAIN' || said.refused === 'WAIT') throw new Error('the copy was not taken yet');
    await letGo(this.env.FILES, files, holder);
    if (still()) this.write(() => {
      // Nobody has this number any more: this copy comes back, and `mail:meet` finds the same and takes the number out of everything else.
      if (copy.kind === 'person' && said.refused === 'NOT_FOUND') {
        this.sql.exec("UPDATE copies SET id = '', name = ? WHERE n = ?", FORMER, copy.n);
        this.owe('mail:meet', copy.id, '');
        return this.#returned({ ...copy, id: '', name: FORMER }, row, 'who');
      }
      this.#returned(copy, row, copy.kind === 'person' ? 'who' : said.why ?? (said.refused === 'CLOSED' ? 'reader' : 'closed'));
    });
  }
  #toPerson(copy: Copy, row: Kept): Promise<'kept' | Refusal> | 'kept' | Refusal {
    const { to, cc, heads } = peopleOf(row), letter: Incoming = {
      id: wireOf(row.id), from: { id: this.num, name: row.from_name }, to, cc, subject: row.subject, body: row.body, files: filesIn(row),
      parent: row.parent ? JSON.parse(row.parent) as Parent : null, priority: row.priority, at: row.at, ...(heads && { heads }),
    };
    return copy.id === this.num ? this.receive(this.num, letter) : personAt(this.env, copy.id).receive(copy.id, letter);
  }
  /** Where this copy goes, as it was written: with the folder of a BBS, when it names one. */
  #addressOf(row: Kept, { kind, id, name }: Copy): Addressee {
    const { to, cc, bcc } = peopleOf(row), folder = [...to, ...cc, ...bcc].find((a) => a.kind === kind && a.id === id)?.folder;
    return { kind, id, name, ...(folder && { folder }) };
  }
  #toConference(copy: Copy, row: Kept, id: string): Promise<Posted | Refusal> {
    const parent = row.parent ? JSON.parse(row.parent) as Parent : null, heads = headsIn(row.body, peopleOf(row).heads ?? []);
    const { folder } = this.#addressOf(row, copy), post: NewPost = {
      ...(folder && { folder }), id, from: { id: this.num, name: row.from_name }, subject: row.subject, body: row.body, files: filesIn(row),
      parent: parent?.kind === 'post' && parent.conference === copy.id ? parent.n : null, at: row.at, ...(heads.length && { heads }), ...(row.staff && { staff: true as const }),
    };
    return conferenceAt(this.env, copy.id).post(copy.id, post);
  }
  /** This copy will never arrive. Its text and its files come back as a draft to that one address, with the reason. */
  #returned(copy: Copy, row: Kept, why: string): void {
    this.#set(copy, 'refused');
    this.note(row.id, 'refused', refOf(copy), Date.now(), why, onceOf(copy));
    this.#giveBack(copy, row, why);
    this.mailSays();
  }
  #giveBack(copy: Copy, row: Kept, why: string): void {
    this.newDraft({ id: `back-${row.id.slice(2)}-${copy.n}`, carried: filesIn(row), returned: why, heads: peopleOf(row).heads,
      content: { ...this.#contentOf(row), to: [this.#addressOf(row, copy)] } });
  }

  // ── What arrives ──

  /** A letter arrives. Once for each id. The sender hears « kept » even when this member blocked them. It never waits, so another layer calls it inside its own change. */
  receive(num: Num, letter: Incoming): 'kept' | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (!this.facts?.name) return refuse('NOT_FOUND');
    const { id, from, to, cc, at, board = false } = letter, now = Date.now(), here = this.row(id);
    if (here?.shut === null) return 'kept';
    return this.write(() => {
      const first = this.remembers(id, now);
      // The sender has my number, and I may keep theirs: the end of either account finds the other. `lay` does it for everybody else that the letter names.
      if (from.id && from.id !== num && isPerson(from.id)) this.trace('person', from.id);
      if (!first || (!board && this.blocks(from.id))) { if (!here) this.loosen(letter.files, this.holderOf(id)); return 'kept'; }
      this.lay({ id, way: 'in', from, people: { to, cc, bcc: [], heads: letter.heads }, subject: letter.subject, body: letter.body, files: letter.files, at, unread: true, priority: letter.priority,
        parent: letter.parent,
        invitation: letter.invitation, board });
      this.note(id, 'sent', from, at, undefined, 'author');
      this.note(id, 'delivered', this.ref, now, undefined, 'me');
      if (!board) this.#knownNow(from, now);
      this.mailSays();
      return 'kept';
    });
  }
  /** The first opening of a letter is written once, here and for its author. The mark « not read » can come and go. */
  seenLetter(num: Num, id: string, read: boolean): true | Refusal {
    const no = this.closed(num); if (no) return no;
    const row = this.open(id), at = Date.now();
    if (!row) return refuse('NOT_FOUND');
    if (row.way === 'in' && (row.unread === 1) === read) this.write(() => {
      this.sql.exec('UPDATE letters SET unread = ? WHERE n = ?', read ? 0 : 1, row.n);
      if (read && this.note(id, 'read', this.ref, at, undefined, 'me')) this.#tell(row, 'read', at, 'me');
      this.mailSays();
    });
    return true;
  }
  /** What somebody did with something that this member sent. Only a person who received it is heard, and each news once. */
  happened(num: Num, { id, act, who, at, note }: Happened): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.row(ownOf(id));
    if (row && who.id && this.#copies(row.id).some((c) => c.kind === 'person' && c.id === who.id)) this.write(() => {
      if (this.note(row.id, act, who, at, note, `${who.id}/${act === 'read' ? '' : act === 'downloaded' ? note ?? '' : at}`)) this.mailSays();
    });
    return true;
  }
  /** What became of a post. A refused one comes back as a draft, with its files and the reason that the approver wrote. */
  decided(num: Num, { conference, name, n, state, why, by, at, draft, heads }: Decided): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const [copy] = this.sql.exec<Copy>("SELECT * FROM copies WHERE id = ? AND posted = ? AND kind = 'conference'", conference, n).toArray(), row = copy && this.row(copy.letter);
    this.write(() => {
      if (copy && row) {
        const removed = this.sql.exec("SELECT 1 FROM mail_history WHERE letter = ? AND act = 'removed' LIMIT 1", row.id).toArray().length > 0;
        const act: Act | null = state === 'refused' ? 'refused' : state === 'removed' ? 'removed' : state === 'live' ? (removed ? 'restored' : 'approved') : null;
        if (act) this.note(row.id, act, by, at, why ? `${name}: ${why}` : name, `${conference}/${n}/${state}/${at}`);
      }
      if (state === 'refused') {
        if (copy && row && !row.shut) this.#giveBack(copy, row, why || 'closed');
        else if (draft) this.newDraft({ id: draft.id, content: contentOf(draft), carried: this.stored(draft.files).files, returned: why || 'closed', heads: heads ?? [] });
      }
      this.mailSays();
    });
    return true;
  }

  // ── Taking back ──

  /** What was not sent yet never leaves. The other copies are asked back, and the answer says person by person where it stands. The same call later gives the answer of that day. */
  async unsend(num: Num, id: string): Promise<Page<UnsentRow> | Refusal> {
    const no = this.closed(num); if (no) return no;
    const row = this.open(ownOf(id));
    if (!row || row.way !== 'out') return refuse('NOT_FOUND');
    const asked = this.write(() => {
      for (const copy of this.#copies(row.id)) {
        if (copy.state === 'files' || copy.state === 'later') { this.#set(copy, 'gone'); this.note(row.id, 'unsent', refOf(copy), Date.now(), 'gone', onceOf(copy)); }
        // The letter of somebody who left went with their account.
        else if (copy.state === 'delivered' && !copy.id) this.#set(copy, 'gone');
        else if (copy.state === 'owed' || copy.state === 'delivered') { this.#set(copy, 'recalling'); this.owe('mail:recall', `${row.id}/${copy.kind}/${copy.id}`, ''); }
      }
      this.sql.exec('UPDATE letters SET awaits = NULL WHERE id = ?', row.id);
      this.mailSays();
      return this.#copies(row.id).filter((c) => c.state === 'recalling');
    });
    await Promise.race([Promise.allSettled(asked.map((copy) => this.#back(copy))), scheduler.wait(INLINE)]);
    const result = { recalling: 'waiting', kept: 'kept' } as const;
    return this.bindTo(num) ?? { rows: this.#copies(row.id).map((c) => ({ who: { kind: c.kind, id: c.id, name: c.name }, result: result[c.state as keyof typeof result] ?? 'gone' })), next: null };
  }
  async #back(copy: Copy): Promise<void> {
    if (copy.state !== 'recalling') return;
    const id = wireOf(copy.letter);
    const said = copy.kind === 'conference' ? await conferenceAt(this.env, copy.id).takeBack(copy.id, this.num, id)
      : copy.id === this.num ? this.recall(this.num, id, this.num) : await personAt(this.env, copy.id).recall(copy.id, id, this.num);
    if (isRefusal(said) && said.refused !== 'NOT_FOUND') throw new Error('the copy was not taken back yet');
    const state = isRefusal(said) ? 'gone' : said;
    this.write(() => {
      if (!this.sql.exec("UPDATE copies SET state = ? WHERE n = ? AND state = 'recalling' RETURNING 1", state, copy.n).toArray().length) return;
      this.note(copy.letter, 'unsent', refOf(copy), Date.now(), state, copy.id);
      this.mailSays();
    });
  }
  /** The author takes a letter back. One that was put in a folder stays. One that has not arrived yet never will. */
  recall(num: Num, letter: string, from: Num): 'gone' | 'kept' | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.row(letter);
    if (row && row.from_id !== from) return refuse('NOT_FOUND');
    if (row && ![row.box, ...row.was.split('/')].every((place) => ['mailbox', 'trash', 'shut', 'none'].includes(place))) return 'kept';
    return this.write(() => {
      this.remembers(letter, Date.now());
      if (row?.shut) this.sql.exec("UPDATE letters SET was = 'none' WHERE n = ?", row.n);
      else if (row) { this.remove(row); this.mailSays(); }
      return 'gone';
    });
  }

  // ── What the operator sees and decides ──

  /** The one letter that this member reports, for the operator's desk, with the people and the conferences that it shows. A blind copy is not said: its reader does not see one. */
  letterFor(num: Num, letter: string): (Item & { readonly to: readonly Addressee[] }) | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const row = this.row(letter);
    if (!row || row.way !== 'in' || row.shut === 'seal' || row.shut === 'hold') return refuse('NOT_FOUND');
    const { to, cc } = peopleOf(row);
    return { about: { id: row.from_id, name: row.from_name }, at: row.at, title: row.subject, text: row.body, around: [], files: filesIn(row), to: [...to, ...cc] };
  }
  /**
   * Hides a letter, gives it back, or empties it for good. The author passes it on to every copy, blind ones too, and a receiver to the people that the letter shows.
   * `onward` is false for who hears it from another member.
   */
  shutLetter(num: Num, letter: string, how: Shut, onward = true): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const rows = this.#both(letter);
    if (!rows.length || (how !== 'seal' && rows.every((r) => r.shut === 'seal'))) return refuse('NOT_FOUND');
    const todo = rows.filter((r) => turns(r, how));
    if (todo.length) this.write(() => {
      for (const row of todo) { this.#shut(row, how); if (onward) this.#onward(row, how); }
      this.mailSays();
    });
    return true;
  }
  /** A post is held, sealed or free again: the copy that its author kept is so too, with everything it became. */
  sealPosted(num: Num, conference: string, n: number, how: 'seal' | 'hold' | 'free'): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const [copy] = this.sql.exec<Copy>("SELECT * FROM copies WHERE id = ? AND posted = ? AND kind = 'conference'", conference, n).toArray();
    return copy ? this.shutLetter(num, copy.letter, how) : refuse('NOT_FOUND');
  }
  /** A post lost the quoted words of somebody who left, and so does the copy that its author kept. What was emptied for the law stays empty. */
  reworded(num: Num, { conference, n, body }: Reworded): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const [copy] = this.sql.exec<Copy>("SELECT * FROM copies WHERE id = ? AND posted = ? AND kind = 'conference'", conference, n).toArray(), row = copy && this.row(copy.letter);
    if (row && row.shut !== 'seal') this.write(() => this.reword(row, body));
    return true;
  }
  /** What the operator closed or opened among these letters, as the desk has it now. An older copy knows nothing of it. When the desk is silent this throws, and the account stays closed. */
  #closedSince: readonly { readonly id: string; readonly how: Shut }[] = [];
  protected override async bringBack(): Promise<readonly string[]> {
    const ids = new Set(this.sql.exec<{ id: string }>("SELECT id FROM letters WHERE way <> 'draft'").toArray().map(({ id }) => wireOf(id)));
    this.#closedSince = ids.size ? await from(() => deskAt(this.env).closedLetters('desk', [...ids])) : [];
    return super.bringBack();
  }
  protected override opening(after: Opening): void {
    super.opening(after);
    for (const { id, how } of this.#closedSince) for (const row of this.#both(id)) if (turns(row, how)) this.#shut(row, how);
    // What was removed for good since this copy had let its files go. Each letter and each draft that is here again holds its own.
    const mine = "SELECT id FROM letters WHERE files <> '[]' UNION SELECT id FROM drafts WHERE carried <> '[]'";
    for (const { id } of this.sql.exec<{ id: string }>(mine).toArray()) this.owe('mail:hold', `${id}/`, '');
  }
  /** The letter that arrived and the one that was sent under this number: a member who writes to themselves has both. */
  #both(letter: string): Kept[] { return [...new Set([wireOf(letter), ownOf(letter)])].flatMap((id) => { const row = this.row(id); return row && row.way !== 'draft' ? [row] : []; }); }
  #shut(row: Kept, how: Shut): void {
    // What was in the trash goes back there, with its day: « trash/ » stands before its folder, and `gone` stays.
    const was = row.box === 'shut' ? row.was : row.box === 'trash' ? `trash/${row.was}` : row.box;
    if (how === 'open' || how === 'free') {
      if (was === 'none') return this.remove(row);
      if (was.startsWith('trash/')) {
        this.sql.exec("UPDATE letters SET box = 'trash', was = ?, shut = NULL WHERE n = ?", was.slice('trash/'.length), row.n);
        return this.wakeFor('trash'); // its 30 days may be over
      }
      // The folder where it was may have left meanwhile, and no list would show it there.
      return void this.sql.exec('UPDATE letters SET box = ?, shut = NULL WHERE n = ?', was === 'mailbox' || this.live(was) ? was : 'mailbox', row.n);
    }
    this.sql.exec("UPDATE letters SET box = 'shut', was = ?, shut = ? WHERE n = ?", was, how, row.n);
    if (how !== 'seal' && how !== 'hold') return;
    // What came back to the author as a draft has the same words.
    for (const { id } of this.sql.exec<{ id: string }>('SELECT id FROM drafts WHERE instr(id, ?) = 1', `back-${row.id.slice(2)}`).toArray()) this.endDraft(id, null);
    if (how === 'hold') return; // its words and its files stay closed here, until the operator decides
    this.loosen(filesIn(row), this.holderOf(row.id));
    this.sql.exec("UPDATE letters SET subject = '', subject_key = '', body = '', files = '[]', file_count = 0, size = 0 WHERE n = ?", row.n);
    this.sql.exec("UPDATE mail_history SET note = NULL WHERE letter = ? AND act = 'downloaded'", row.id);
    this.learnAgain(row.id, true);
  }
  #onward(row: Kept, how: Shut): void {
    const to = new Set<Num>();
    if (row.way === 'in') for (const a of [...peopleOf(row).to, ...peopleOf(row).cc]) if (a.kind === 'person') to.add(a.id);
    if (row.way === 'out') for (const c of this.#copies(row.id)) {
      if (how !== 'open' && how !== 'free' && (c.state === 'files' || c.state === 'later')) this.#set(c, 'gone');
      else if (c.kind === 'person' ? c.state !== 'gone' && c.state !== 'refused' : goesFar(how) && c.posted !== null) to.add(c.id);
    }
    for (const who of to) if (who && who !== this.num) this.owe('mail:shut', `${row.id}/${who}`, how);
  }

  // ── Names ──

  /** Me and the people I wrote with, listed in the Directory or not, whose name has these parts of words. */
  correspondents(num: Num, q: string): readonly PersonRef[] | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const parts = partsOf(q), found: PersonRef[] = [];
    if (!parts.length) return found;
    const all = [this.ref, ...this.sql.exec<{ id: string; name: string }>('SELECT who AS id, name FROM correspondents ORDER BY at DESC').toArray()];
    // An exact name comes before every other one, so that a full page never hides it.
    for (const { id, name } of all) { const words = wordsOf(name); if (parts.every((p) => words.some((w) => w.startsWith(p)))) found.push({ id, name }); }
    return found.sort((a, b) => Number(keyOf(b.name) === keyOf(q)) - Number(keyOf(a.name) === keyOf(q))).slice(0, SUGGESTED);
  }

  // ── The first letter, and the last ones ──

  protected override joined(): void {
    super.joined();
    const { name, lang } = this.facts!, { BOARD: board, RUN_BY: operator, CONTACT: contact, PAGE: page, GREETER: greeter, GREETER_NAME: called } = this.env, now = Date.now();
    const to = [{ kind: 'person', id: this.num, name }] as const;
    // A person greets the new member, and an answer goes to that person. The number is a new one each time: they have a first message of their own.
    if (isPerson(greeter) && called && greeter !== this.num) {
      const words = greetingIn(lang, Math.random(), { name, greeter: called });
      this.receive(this.num, { id: `l-${crypto.randomUUID()}`, from: { id: greeter, name: called }, to, cc: [], ...words, files: [], parent: null, priority: 'normal', at: now });
      return;
    }
    const { subject, plain } = letterIn('welcome', lang, { name, board, operator, contact, home: `${new URL(page).origin}/` });
    this.receive(this.num, { id: 'welcome', from: { id: 'board', name: board }, to, cc: [], subject, body: plain, files: [], parent: null,
      priority: 'normal', at: now, board: true });
  }
  protected override visits(): Readonly<Record<string, Place>> { return { ...super.visits(), 'letters-files': (_who, signal) => this.#emptyFiles(signal) }; }
  /** The end of the account: the mark of this member leaves each file of a letter or a draft. A file that nobody else holds goes with it. */
  async #emptyFiles(signal: AbortSignal): Promise<Emptied> {
    const letters = this.sql.exec<{ id: string; files: string }>("SELECT id, files FROM letters WHERE way <> 'draft' AND files <> '[]' LIMIT ?", PAGE).toArray();
    const drafts = this.sql.exec<{ id: string; files: string }>("SELECT id, carried AS files FROM drafts WHERE carried <> '[]' LIMIT ?", PAGE).toArray();
    for (const { id, files } of [...letters, ...drafts]) {
      signal.throwIfAborted();
      await letGo(this.env.FILES, JSON.parse(files) as Stored[], this.holderOf(id));
      this.write(() => { this.sql.exec("UPDATE letters SET files = '[]' WHERE id = ?", id); this.sql.exec("UPDATE drafts SET carried = '[]' WHERE id = ?", id); });
    }
    return { gone: letters.length + drafts.length, more: letters.length === PAGE || drafts.length === PAGE };
  }
  /**
   * `mail:meet` still owed: that person has not said that they know me, so what is here came after their end, or it leaves before anybody counted on it.
   * It leaves whole and is not counted. A member who writes this number again and again never keeps the visits of that end going.
   */
  protected override drops(who: Num): { gone: number; more: boolean } {
    const asked = (): boolean => this.sql.exec("SELECT 1 FROM owed WHERE kind = 'mail:meet' AND target = ?", who).toArray().length > 0;
    if (who === this.num) return super.drops(who);
    if (!asked()) return this.#drops(who);
    if (this.#drops(who).more) return { gone: 0, more: true };
    this.sql.exec("DELETE FROM owed WHERE kind = 'mail:meet' AND target = ?", who);
    this.sql.exec("DELETE FROM traces WHERE place = 'person' AND id = ?", who);
    return { gone: 0, more: false };
  }
  /** What was on its way to somebody who left comes back to me as a draft. What still waits for its files comes back with them. */
  #drops(who: Num): { gone: number; more: boolean } {
    const above = super.drops(who), { kv } = this.ctx.storage, pace = kv.get<Pace>(PACE);
    // Those that come back bring their text again, so a page ends by its size too.
    const { rows: copies, more } = pageOf(this.sql.exec<Copy & { size: number }>(`SELECT c.*, CASE WHEN c.state IN ('later', 'owed') THEN COALESCE(LENGTH(l.body), 0) ELSE 0 END AS size
      FROM copies c LEFT JOIN letters l ON l.id = c.letter WHERE c.id = ? LIMIT ?`, who, COPIES + 1), COPIES, (c) => c.size);
    for (const was of copies) {
      this.sql.exec("UPDATE copies SET id = '', name = ? WHERE n = ?", FORMER, was.n);
      const row = this.row(was.letter), copy: Copy = { ...was, id: '', name: FORMER };
      if (was.state === 'recalling') this.#set(copy, 'gone');
      if (was.state === 'later' || was.state === 'owed') { if (row && !row.shut) this.#returned(copy, row, 'who'); else this.#set(copy, 'gone'); }
    }
    const left = copies.length + this.sql.exec('DELETE FROM correspondents WHERE who = ? RETURNING 1', who).toArray().length;
    if (pace?.strangers.some((s) => s.who === who)) kv.put(PACE, { ...pace, strangers: pace.strangers.filter((s) => s.who !== who) });
    this.sql.exec("DELETE FROM owed WHERE kind IN ('mail:send', 'mail:recall', 'mail:shut', 'mail:happened') AND (instr(target, ?) > 0 OR instr(ref, ?) > 0)", who, who);
    return { gone: above.gone + left, more: above.more || more };
  }
}
