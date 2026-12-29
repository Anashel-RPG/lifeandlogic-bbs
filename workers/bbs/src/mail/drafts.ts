// follows: owner, need
// What a member is writing: saved at each pause, on any device, with its files. A draft that was sent or thrown away never comes back under its number.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Part, Stored } from '../inside';
import { pageOf } from '../leave/page';
import { FILE_TYPES, FORMER, type Addressee, type At, type FileType, type Num, type Page, type PersonRef } from '../shapes/base';
import type { Upload } from '../shapes/files';
import type { Audience, Draft, DraftView } from '../shapes/mail';
import { filesIn, PersonBox, peopleOf } from './box';
import { answerTitle, audience, BLANK, contentOf, fileRef, forwardTitle, headsIn, quoted, sentOn, wireOf, withoutHeads, type Content, type Source } from './rules';

interface Row extends Record<string, SqlStorageValue> { id: string; rev: number; made: number; content: string; carried: string; forwards: string | null; returned: string | null }
/** `carried`: files of somebody else that this draft sends on, or those of a message that came back. `forwards`: the letter that it sends on. */
export interface Held {
  readonly id: string; readonly rev: number; readonly made: At; readonly at: At; readonly content: Content;
  readonly carried: readonly Stored[]; readonly forwards: string | null; readonly returned: string | null;
}
interface NewDraft { readonly id: string; readonly content: Content; readonly carried?: readonly Stored[]; readonly forwards?: string | null; readonly returned?: string | null;
  readonly heads?: readonly PersonRef[] }
/** A post that is answered or sent on, as its conference gave it to this member. */
export interface FromPost { readonly source: Source; readonly files: readonly Stored[]; readonly heads?: readonly PersonRef[] }

const PARTS = 100, same = (a: Content, b: Content): boolean => JSON.stringify(contentOf(a as Draft)) === JSON.stringify(contentOf(b as Draft));
const typeSaid = (name: string): FileType => { const end = name.split('.').pop()!.toLowerCase(); return FILE_TYPES.find((t) => t === (end === 'jpg' ? 'jpeg' : end)) ?? 'txt'; };

export abstract class PersonDrafts extends PersonBox {
  #held(row: Row & { at: number }): Held {
    const { id, rev, made, at, content, carried, forwards, returned } = row;
    return { id, rev, made, at, content: JSON.parse(content) as Content, carried: JSON.parse(carried) as Stored[], forwards, returned };
  }
  protected held(id: string): Held | undefined {
    const [row] = this.sql.exec<Row & { at: number }>('SELECT d.*, l.at FROM drafts d JOIN letters l ON l.id = d.id WHERE d.id = ?', id).toArray();
    return row && this.#held(row);
  }
  /** Undefined: this number never left. A letter: it was sent as this one. Null: it was thrown away. */
  protected sentAs(id: string): { readonly letter: string | null; readonly at: At } | undefined {
    return this.sql.exec<{ letter: string | null; at: number }>('SELECT letter, at FROM sent WHERE draft = ?', id).toArray()[0];
  }

  /** The files of a draft, in its order: those that are here, and the numbers of those that are still on their way. */
  protected filesFor({ content, carried }: Pick<Held, 'content' | 'carried'>): { readonly files: readonly Stored[]; readonly waiting: readonly string[]; readonly lost: readonly string[] } {
    const { files, waiting } = this.stored(content.files), here = new Map([...files, ...carried].map((f) => [f.id, f]));
    return { files: content.files.flatMap((id) => here.get(id) ?? []), waiting: content.files.filter((id) => !here.has(id) && waiting.includes(id)),
      lost: content.files.filter((id) => !here.has(id) && !waiting.includes(id)) };
  }
  #view(held: Held): DraftView {
    const { id, rev, at, content, returned } = held, { files, waiting } = this.filesFor(held), here = new Map(files.map((f) => [f.id, f]));
    const attached = content.files.flatMap((file): DraftView['attached'][number][] => {
      const stored = here.get(file), path = `/files/drafts/${id}/${file}`;
      if (stored) return [{ ...fileRef(stored, path), ready: true }];
      // The layer of the files, above this one, knows the name and the size of an upload that goes on.
      const upload = waiting.includes(file) ? (this as unknown as { upload(num: Num, id: string): Upload | Refusal }).upload(this.num, file) : null;
      return upload && !isRefusal(upload) ? [{ id: file, name: upload.name, size: upload.size, type: typeSaid(upload.name), path, print: '', ready: false }] : [];
    });
    return { id, rev, at, ...content, attached, ...(returned !== null && { returned }) };
  }

  /** Written, with its line in the MailBox. A draft that was in the trash comes out of it: somebody is writing in it. Inside a change. */
  #put({ id, content, carried = [], forwards = null, returned = null, ...given }: NewDraft, rev: number, made: At): void {
    const was = this.row(id), { to, cc, bcc } = content, heads = given.heads ?? (was && peopleOf(was).heads), box = was && was.box !== 'trash' ? was.box : 'mailbox',
      { files, waiting, lost } = this.filesFor({ content, carried });
    this.sql.exec('INSERT OR REPLACE INTO drafts (id, rev, made, content, carried, forwards, returned) VALUES (?, ?, ?, ?, ?, ?, ?)', id, rev, made, JSON.stringify(content), JSON.stringify(carried),
      forwards, returned);
    // Whoever the draft named and does not name any more leaves the list. The others stay in it, so nobody is asked again at each save.
    const named = [this.num, ...[...to, ...cc, ...bcc, ...heads ?? []].map((a) => a.id)];
    this.sql.exec('DELETE FROM named WHERE letter = ? AND who NOT IN (SELECT value FROM json_each(?))', id, JSON.stringify(named));
    this.sql.exec("DELETE FROM letters WHERE id = ? AND way = 'draft'", id);
    this.lay({ id, way: 'draft', from: this.ref, people: { to, cc, bcc, heads }, subject: content.subject, body: '', files, awaits: [...waiting, ...lost], at: Date.now(), priority: content.priority,
      parent: null,
      extra: content.body });
    this.sql.exec('UPDATE letters SET box = ?, was = ? WHERE id = ?', box, box, id);
    this.mailSays();
  }
  #unlist(id: string): void {
    this.sql.exec('DELETE FROM named WHERE letter = ?', id);
    this.sql.exec("DELETE FROM letters WHERE id = ? AND way = 'draft'", id);
  }
  /** A draft that the board makes: an answer, or a message that came back. Its files keep their mark by owed work, and the thing they come from holds them meanwhile. */
  protected newDraft(draft: NewDraft): void {
    if (this.sentAs(draft.id) || this.held(draft.id)) return;
    this.#put(draft, 1, Date.now());
    if (draft.carried?.length) this.owe('mail:hold', `${draft.id}/draft`, '');
  }

  drafts(num: Num): Page<DraftView> | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const rows = this.sql.exec<Row & { at: number }>("SELECT d.*, l.at FROM drafts d JOIN letters l ON l.id = d.id WHERE l.box <> 'trash' ORDER BY l.at DESC, d.id DESC LIMIT 200").toArray();
    return { rows: rows.map((r) => this.#view(this.#held(r))), next: null };
  }
  draft(num: Num, id: string): DraftView | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const held = this.held(id);
    return held ? this.#view(held) : refuse('NOT_FOUND');
  }
  /** An older `rev` was written on another device meanwhile: nothing is lost there, and the page asks which text stays. The same words again are the same save. */
  saveDraft(num: Num, draft: Draft): { readonly rev: number } | Refusal {
    const no = this.closed(num); if (no) return no;
    const { id, rev } = draft, had = this.held(id), content = contentOf(draft);
    if (this.sentAs(id) || (!had && (rev > 0 || this.row(id)))) return refuse('CHANGED', 'closed');
    if (had && same(had.content, content)) return { rev: had.rev };
    if (had && had.rev !== rev) return refuse('CHANGED', 'changed');
    this.writeDraft(() => this.#put({ id, content, carried: had?.carried, forwards: had?.forwards, returned: had?.returned }, rev + 1, had?.made ?? Date.now()));
    return { rev: rev + 1 };
  }
  /** Thrown away for good. The same call again finds nothing and says the same. The number of a letter that arrived is no draft: its names stay where the end of an account finds them. */
  discard(num: Num, id: string): true | Refusal {
    const no = this.closed(num); if (no) return no;
    const sent = this.sentAs(id), row = this.row(id);
    if (sent?.letter) return refuse('CHANGED', 'closed');
    if (row && row.way !== 'draft') return refuse('NOT_FOUND');
    if (!sent) this.write(() => { this.endDraft(id, null); this.mailSays(); });
    return true;
  }
  protected override endDraft(id: string, letter: string | null): void {
    const held = this.held(id);
    if (held && letter === null) this.loosen(held.carried, this.holderOf(id));
    this.#unlist(id);
    this.sql.exec('DELETE FROM drafts WHERE id = ?', id);
    this.sql.exec('INSERT OR REPLACE INTO sent (draft, letter, at) VALUES (?, ?, ?)', id, letter, Date.now());
  }

  /** What an answer starts from, when it is one of my letters. */
  #from(id: string): FromPost | undefined {
    const row = this.open(id);
    if (!row) return undefined;
    const { to, cc, heads } = peopleOf(row), { from_id, from_name: name, subject, body, at } = row;
    return { source: { parent: { kind: 'letter', id: wireOf(row.id) }, from: { id: from_id, name }, to, cc, subject, body, at, conference: null, mine: from_id === this.num }, files: filesIn(row),
      heads };
  }
  /** A new draft with its title, its people and its quote. A forward takes the files along and answers nobody. */
  answerDraft(num: Num, given: string | FromPost, to: Audience | 'forward', quote: boolean): DraftView | Refusal {
    const no = this.closed(num); if (no) return no;
    const start = typeof given === 'string' ? this.#from(given) : given, facts = this.facts!;
    if (!start) return refuse('NOT_FOUND');
    const { source, files, heads = [] } = start, id = crypto.randomUUID();
    const one: NewDraft = to === 'forward'
      ? { id, carried: files, forwards: typeof given === 'string' ? given : null,
        content: { ...BLANK, subject: forwardTitle(source.subject), body: sentOn(source, quote, facts.lang, facts.zone), files: files.map((f) => f.id) } }
      : { id, content: { ...BLANK, ...audience(source, to, num), subject: answerTitle(source.subject), body: quote ? `${quoted(source.body)}\n\n` : '', parent: source.parent } };
    // The names that the board writes over the text, and those that a quote brings along.
    this.write(() => this.newDraft({ ...one, heads: headsIn(one.content.body, [source.from, ...heads]) }));
    return this.#view(this.held(id)!);
  }

  protected override usesFile(file: string): boolean {
    const named = `"${file}"`;
    return super.usesFile(file) || this.sql.exec('SELECT 1 FROM drafts WHERE instr(content, ?) > 0 LIMIT 1', named).toArray().length > 0
      || this.sql.exec("SELECT 1 FROM letters WHERE (held = 0 OR awaits IS NOT NULL) AND way = 'out' AND (instr(files, ?) > 0 OR instr(COALESCE(awaits, ''), ?) > 0) LIMIT 1", named,
        named).toArray().length > 0;
  }
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    return {
      ...super.parts(),
      drafts: async (next) => {
        const page = pageOf(this.sql.exec<Row & { at: number }>('SELECT d.*, l.at FROM drafts d JOIN letters l ON l.id = d.id WHERE d.id > ? ORDER BY d.id LIMIT ?', next ?? '',
          PARTS + 1), PARTS, (r) => r.content.length), rows = page.rows.map((r) => this.#held(r));
        return { rows: rows.map((held) => ({ kind: 'draft', value: this.#view(held), files: this.filesFor(held).files })), files: [],
          next: page.more ? rows.at(-1)!.id : null };
      },
    };
  }
  /** A page that has this draft open wrote the older text: its next save is asked which one stays. */
  protected override unheadDraft(id: string, names: readonly string[]): void {
    const held = this.held(id), body = held && withoutHeads(held.content.body, names);
    if (held && body !== held.content.body) this.sql.exec('UPDATE drafts SET content = ?, rev = rev + 1 WHERE id = ?', JSON.stringify({ ...held.content, body }), id);
  }
  /** A number that the member typed in the text is theirs, and it stays: only an address changes. */
  protected override unnameDraft(id: string, who: Num): void {
    const held = this.held(id), without = (list: readonly Addressee[]): Addressee[] => list.map((a) => (a.id === who ? { ...a, id: '', name: FORMER } : a));
    if (!held) return;
    const { to, cc, bcc } = held.content;
    this.sql.exec('UPDATE drafts SET content = ? WHERE id = ?', JSON.stringify({ ...held.content, to: without(to), cc: without(cc), bcc: without(bcc) }), id);
  }
}
