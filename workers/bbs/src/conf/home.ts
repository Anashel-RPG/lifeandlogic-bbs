// follows: owner, ceiling
// The BBS of a member: its folders, its dress, who joins it and who asks to. One object holds all of it, so one role opens or closes the whole of it.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import { erased } from '#hub-core/object/erase';
import type { Part } from '../inside';
import type { Shelf } from '../shapes/agent';
import type { Num, Page, PersonRef } from '../shapes/base';
import type { ConferenceChange, ConferenceView } from '../shapes/conf';
import type { AskRow, Dress, Folder, FolderChange, HomeDoor, HomeView } from '../shapes/home';
import type { About } from './conference';
import { ConferenceTalks } from './talks';

type Me = PersonRef & { readonly id: Num };
/** Sixty folders, three deep. The page says so before the press, and the object holds it. */
export const FOLDERS_MOST = 60, DEEP = 3;
const ASKING = 500, MEMBERS = 10_000;

/** How deep a folder of this list stands: 1 in the first window. */
export function depthOf(folders: readonly Folder[], id: string | null): number {
  let depth = 0;
  for (let at = id; at !== null && depth <= folders.length; depth++) at = folders.find((f) => f.id === at)?.parent ?? null;
  return depth;
}
/** How many levels stand in a folder, itself among them. */
export const heightOf = (folders: readonly Folder[], id: string): number => 1 + Math.max(0, ...folders.filter((f) => f.parent === id).map((f) => heightOf(folders, f.id)));
/** Whether a folder is this one, or stands somewhere inside it. */
const isIn = (folders: readonly Folder[], id: string | null, inside: string): boolean => {
  for (let at = id, steps = 0; at !== null && steps <= folders.length; steps++) { if (at === inside) return true; at = folders.find((f) => f.id === at)?.parent ?? null; }
  return false;
};
/** The list after one change, or why it cannot be. No store here. */
export function changed(folders: readonly Folder[], fresh: string, { id, name, icon, parent, before, shelf }: FolderChange): readonly Folder[] | Refusal {
  const was = folders.find((f) => f.id === id);
  if (id !== undefined && !was) return refuse('NOT_FOUND');
  if (!was && !name) return refuse('BAD_REQUEST', 'empty');
  if (!was && folders.length >= FOLDERS_MOST) return refuse('BAD_REQUEST', 'full');
  const shows = shelf === undefined ? was?.shelf : shelf === 'none' ? undefined : shelf;
  const now: Folder = { id: was?.id ?? fresh, name: name ?? was!.name, icon: icon ?? was?.icon ?? 'folder', parent: parent === undefined ? was?.parent ?? null : parent === 'front' ? null : parent,
    ...(shows && { shelf: shows }) };
  if (now.parent !== null && (!folders.some((f) => f.id === now.parent) || isIn(folders, now.parent, now.id))) return refuse('BAD_REQUEST', 'parent');
  if (depthOf(folders, now.parent) + (was ? heightOf(folders, was.id) : 1) > DEEP) return refuse('BAD_REQUEST', 'deep');
  if (was && before === undefined) return folders.map((f) => (f.id === was.id ? now : f));
  const rest = folders.filter((f) => f.id !== now.id), at = rest.findIndex((f) => f.id === before);
  return at < 0 ? [...rest, now] : [...rest.slice(0, at), now, ...rest.slice(at)];
}

export abstract class ConferenceHome extends ConferenceTalks {
  protected override homeOf({ home, by }: About): HomeView | undefined {
    if (!home) return undefined;
    const { entry, theme, art, folders } = home;
    const newest = (folder: string | null): number =>
      this.sql.exec<{ n: number }>("SELECT n FROM posts WHERE folder IS ? AND state = 'live' ORDER BY n DESC LIMIT 1", folder).toArray()[0]?.n ?? 0;
    return { entry, theme, art, by, folders: folders.map((f) => ({ ...f, last: newest(f.id) })), front: newest(null) };
  }
  protected override asking(): number { return this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM asks').one().n; }
  protected override ending(): void { super.ending(); this.sql.exec('DELETE FROM asks'); }

  /** What somebody must have here for an act on a home. Any other conference answers as if nothing were there. */
  protected runs(id: string, who: Num, staff: boolean): Refusal | undefined {
    const no = this.may(id, who, 'rights', staff); if (isRefusal(no)) return no;
    return this.about!.home ? undefined : refuse('NOT_FOUND');
  }
  #home(change: Partial<NonNullable<About['home']>>): void { const about = this.about!; this.settle({ ...about, home: { ...about.home!, ...change } }); }

  // ── Who gets in ──
  /**
   * The act of the member, and of nobody else. An open home takes them in, to read and to write. One that says yes or no keeps their name until somebody answers.
   * Somebody who was put out stays out. The same act twice is one.
   */
  join(id: string, by: Me): 'in' | 'asked' | Refusal {
    const no = this.known(id); if (no) return no;
    const { home } = this.about!, own = this.own(by.id)?.role;
    if (erased(this.ctx.storage, by.id) || !home) return refuse('NOT_FOUND');
    if (own && own !== 'none') return 'in';
    if (home.entry !== 'open' && home.entry !== 'ask') return refuse('NOT_FOUND');
    if (own === 'none') return refuse('CLOSED');
    if (home.entry === 'open') {
      this.write(() => { this.place(by.id, by.name, 'contributor', by.id); });
      this.recheck(by.id);
      return 'in';
    }
    if (this.sql.exec('SELECT 1 FROM asks WHERE who = ?', by.id).toArray().length) return 'asked';
    this.write(() => { this.sql.exec('INSERT INTO asks (who, name, at) VALUES (?, ?, ?)', by.id, by.name, Date.now()); });
    this.tell({ say: 'about' });
    return 'asked';
  }
  /** What stands at the door, for somebody who may know that it exists: everybody but for one that is by invitation. */
  door(id: string, who: Num): HomeDoor | Refusal {
    const no = this.known(id); if (no) return no;
    const { name, about, icon, home, by } = this.about!, own = this.own(who)?.role ?? 'none';
    if (!home || (own === 'none' && home.entry !== 'open' && home.entry !== 'ask')) return refuse('NOT_FOUND');
    const { entry, theme, art } = home, asked = this.sql.exec('SELECT 1 FROM asks WHERE who = ?', who).toArray().length > 0;
    return { id, name, about, icon, home: { entry, theme, art, by }, state: own !== 'none' ? 'in' : asked ? 'asked' : 'out' };
  }
  /** Once it is open to everybody, those who were waiting are in: they asked, and nobody has to say yes any more. */
  override change(id: string, by: PersonRef, what: ConferenceChange, staff = false): ConferenceView | Refusal {
    const said = super.change(id, by, what, staff); if (isRefusal(said) || what.entry !== 'open') return said;
    const all = this.sql.exec<{ who: Num; name: string }>('SELECT who, name FROM asks').toArray();
    if (all.length) this.write(() => { for (const { who, name } of all) this.place(who, name, 'contributor', by.id); });
    return all.length ? this.view(id, by.id, staff) : said;
  }
  /** They change their mind before the answer. */
  unask(id: string, who: Num): true | Refusal {
    const no = this.known(id); if (no) return no;
    // Somebody who asked nothing learns what the door tells them, and no more: one by invitation does not exist for them.
    if (!this.sql.exec('SELECT 1 FROM asks WHERE who = ?', who).toArray().length) { const seen = this.door(id, who); return isRefusal(seen) ? seen : true; }
    this.write(() => { this.sql.exec('DELETE FROM asks WHERE who = ?', who); });
    return true;
  }
  /** The oldest first, five hundred at most: the others show as these are answered. */
  asks(id: string, who: Num, staff = false): Page<AskRow> | Refusal {
    const no = this.runs(id, who, staff); if (no) return no;
    const rows = this.sql.exec<{ who: Num; name: string; at: number }>('SELECT * FROM asks ORDER BY at, who LIMIT ?', ASKING).toArray();
    return { rows: rows.map((r) => ({ who: { id: r.who, name: r.name }, at: r.at })), next: null };
  }
  /** Yes lets them in, to read and to write. No takes the question away. Somebody who asks nothing is let in by nobody here: the list of rights does that. */
  answer(id: string, by: Me, who: Num, yes: boolean, staff = false): true | Refusal {
    const no = this.runs(id, by.id, staff); if (no) return no;
    const [ask] = this.sql.exec<{ name: string }>('SELECT name FROM asks WHERE who = ?', who).toArray();
    if (!ask) return refuse('CHANGED', 'changed');
    this.write(() => {
      this.sql.exec('DELETE FROM asks WHERE who = ?', who);
      if (yes) this.place(who, ask.name, 'contributor', by.id);
      this.note(by.id, yes ? 'right given' : 'right refused', this.me, `${who}: ${yes ? 'contributor' : 'none'}`);
    });
    this.recheck(who);
    return true;
  }
  /** The numbers of those who are in, for somebody who is in: the Directory shows the lines of those who chose to be listed. */
  members(id: string, who: Num): readonly Num[] | Refusal {
    const no = this.known(id); if (no) return no;
    if ((this.own(who)?.role ?? 'none') === 'none') return refuse('NOT_FOUND');
    return this.sql.exec<{ who: Num }>("SELECT who FROM rights WHERE role <> 'none' ORDER BY at, who LIMIT ?", MEMBERS).toArray().map((r) => r.who);
  }

  // ── How it looks ──
  dress(id: string, by: Me, dress: Dress, staff = false): ConferenceView | Refusal {
    const no = this.runs(id, by.id, staff); if (no) return no;
    this.write(() => { this.#home({ theme: dress.theme, art: dress.art }); });
    this.tell({ say: 'about' });
    return this.view(id, by.id, staff);
  }
  /** Makes a folder, or changes one: its name, its drawing, its place. */
  folder(id: string, by: Me, fresh: string, change: FolderChange, staff = false): ConferenceView | Refusal {
    const no = this.runs(id, by.id, staff); if (no) return no;
    const folders = changed(this.about!.home!.folders, fresh, change); if (isRefusal(folders)) return folders;
    this.write(() => { this.#home({ folders }); });
    this.tell({ say: 'about' });
    return this.view(id, by.id, staff);
  }
  /** What a folder shows from the portal, for somebody who may read this BBS. A folder of messages or of events has no such thing. */
  shelf(id: string, who: Num, folder: string, staff = false): Shelf | Refusal {
    const may = this.may(id, who, 'read', staff); if (isRefusal(may)) return may;
    const shows = this.about!.home?.folders.find((f) => f.id === folder)?.shelf;
    return shows && shows !== 'events' ? shows : refuse('NOT_FOUND');
  }
  /** The folder leaves. What stood in it goes up one place, posts and folders alike, and nothing is lost. */
  unfold(id: string, by: Me, folder: string, staff = false): ConferenceView | Refusal {
    const no = this.runs(id, by.id, staff); if (no) return no;
    const { folders } = this.about!.home!, gone = folders.find((f) => f.id === folder);
    if (gone) {
      this.write(() => {
        this.sql.exec('UPDATE posts SET folder = ? WHERE folder = ?', gone.parent, folder);
        this.#home({ folders: folders.filter((f) => f.id !== folder).map((f) => (f.parent === folder ? { ...f, parent: gone.parent } : f)) });
      });
      this.tell({ say: 'about' });
      this.tell({ say: 'posts', last: this.now.last, v: this.now.v });
    }
    return this.view(id, by.id, staff);
  }

  /** Their question is theirs too, and it goes in the copy of their account with what they wrote. */
  override copyFor(id: string, who: Num, next: string | null): Part | Refusal {
    const said = super.copyFor(id, who, next); if (isRefusal(said) || next !== null) return said;
    const [ask] = this.sql.exec<{ at: number }>('SELECT at FROM asks WHERE who = ?', who).toArray();
    return ask ? { ...said, rows: [{ kind: 'ask', value: { name: this.about?.name ?? '', at: ask.at } }, ...said.rows] } : said;
  }
  /** The account of somebody who asked ended: their question leaves with the rest. */
  override forget(id: string, who: Num): { gone: number; more: boolean } | Refusal {
    const said = super.forget(id, who); if (isRefusal(said)) return said;
    const asked = this.sql.exec('SELECT 1 FROM asks WHERE who = ?', who).toArray().length;
    if (asked) this.write(() => { this.sql.exec('DELETE FROM asks WHERE who = ?', who); });
    return { ...said, gone: said.gone + asked };
  }
}
