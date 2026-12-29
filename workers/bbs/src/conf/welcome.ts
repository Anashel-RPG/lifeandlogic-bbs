// follows: owner, intake, vault
// The picture that fills the welcome of a member's BBS. Its number there is 0, before the first message: it is opened, reported and closed by the ways of the file of a post.
// Whoever chose it lends it, as they lend the files of a message. It leaves when another one takes its place, when its BBS ends, and with the account of who chose it.
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import { erased } from '#hub-core/object/erase';
import type { Handler } from '#hub-core/outbox';
import { hold, letGo } from '../files/holds';
import type { Lent, Part, Shut, Stored } from '../inside';
import type { FileRef, Num, PersonRef } from '../shapes/base';
import type { ConferenceView } from '../shapes/conf';
import type { Dress, HomeDoor, HomeView } from '../shapes/home';
import type { About } from './conference';
import { ConferenceHome } from './home';

/** What the door gives: a picture that was lent, null to take the one of now away, or nothing about it. */
export interface Dressed extends Dress { readonly picture?: Lent | null }
/** The entry `welcome`. `folded`: members reported it, and it waits for the operator. `held`: it is closed until the operator tells the police, or says that the report was a mistake. */
interface Welcome extends Lent { readonly by: PersonRef; readonly at: number; readonly folded?: true; readonly held?: true }

export abstract class ConferenceWelcome extends ConferenceHome {
  get #welcome(): Welcome | null { return this.ctx.storage.kv.get<Welcome>('welcome') ?? null; }
  /** Inside a change. The file of before is let go. The new one has its mark already. */
  #keep(next: Welcome | null): void {
    const { kv } = this.ctx.storage, was = this.#welcome;
    if (was && was.place !== next?.place) this.owe('conf:files', was.place, JSON.stringify([{ id: was.file.id, key: was.file.key }]));
    if (next) kv.put('welcome', next); else kv.delete('welcome');
  }
  /** What everybody at this door sees now. */
  get #shown(): Stored | null { const now = this.#welcome; return now && !now.folded && !now.held ? now.file : null; }
  get #ref(): { readonly picture?: FileRef } {
    const file = this.#shown; if (!file) return {};
    const { id, name, size, type, print } = file;
    return { picture: { id, name, size, type, print, path: `/files/c/${this.me}/0/${id}` } };
  }
  protected override homeOf(about: About): HomeView | undefined { const home = super.homeOf(about); return home && { ...home, ...this.#ref }; }
  override door(id: string, who: Num): HomeDoor | Refusal { const said = super.door(id, who); return isRefusal(said) ? said : { ...said, home: { ...said.home, ...this.#ref } }; }

  /** The bytes, for whoever finds this BBS at its door, and for who may change how it looks. */
  protected picture(id: string, who: Num | null, file: string, staff: boolean): Stored | Refusal {
    const found = this.#shown;
    if (found?.id !== file || who === null) return refuse('NOT_FOUND');
    return isRefusal(this.door(id, who)) && isRefusal(this.may(id, who, 'rights', staff)) ? refuse('NOT_FOUND') : found;
  }
  /** Whether the picture that a member lent under this name stands here. */
  protected hasPicture(place: string): boolean { return this.#welcome?.place === place; }

  override dress(id: string, by: PersonRef & { readonly id: Num }, { picture, ...dress }: Dressed, staff = false): ConferenceView | Refusal {
    const no = this.runs(id, by.id, staff); if (no) return no;
    if (picture && erased(this.ctx.storage, by.id)) return refuse('NOT_FOUND');
    if (picture !== undefined) this.write(() => { this.#keep(picture && { ...picture, by: { id: by.id, name: by.name }, at: Date.now() }); });
    return super.dress(id, by, dress, staff);
  }

  /** The picture for the operator's desk, with the name and the welcome of its BBS. `who`: the member who reports it, who must be able to see it. */
  override postFor(id: string, n: number, who?: Num): ReturnType<ConferenceHome['postFor']> {
    if (n) return super.postFor(id, n, who);
    const no = who === undefined ? this.known(id) : this.door(id, who); if (no && isRefusal(no)) return no;
    const now = this.#welcome, { name, about } = this.about!;
    if (!now || now.held || (who !== undefined && now.folded)) return refuse('NOT_FOUND');
    return { to: [{ kind: 'conference', id: this.me, name }], about: now.by, at: now.at, title: name, text: about, around: [], files: [now.file] };
  }
  /** The operator decided for one picture. The one that took its place since is another thing. */
  protected override shutFront(how: Shut, file?: string): true | Refusal {
    const now = this.#welcome;
    if (!now || (file !== undefined && now.file.id !== file)) return refuse('NOT_FOUND');
    if (now.held && how !== 'seal' && how !== 'free') return how === 'hold' ? true : refuse('CHANGED', 'changed');
    const { folded, held: _, ...rest } = now, gone = how === 'remove' || how === 'seal';
    this.write(() => {
      this.#keep(gone ? null : { ...rest, ...((how === 'fold' || (folded && how !== 'open')) && { folded: true as const }), ...(how === 'hold' && { held: true as const }) });
      this.touch(false);
    });
    this.tell({ say: 'about' });
    return true;
  }

  protected override owes(): Readonly<Record<string, Handler>> {
    const all = super.owes(), posts = all['conf:hold']!;
    return { ...all,
      // An older copy came back, and its picture had been let go since: it is held again, as the files of the posts are.
      'conf:hold': async (owed, signal) => {
        const now = this.#welcome, holder = `${this.me}.${now?.place}`;
        if (now && owed.target === '0') {
          await hold(this.env.FILES, [now.file], holder);
          if (!this.hasPicture(now.place)) await letGo(this.env.FILES, [now.file], holder);
        }
        return posts(owed, signal);
      },
    };
  }
  protected override ending(): void { super.ending(); this.#keep(null); }
  override copyFor(id: string, who: Num, next: string | null): Part | Refusal {
    const said = super.copyFor(id, who, next), now = this.#welcome; if (isRefusal(said) || next !== null || now?.by.id !== who || now.held) return said;
    return { ...said, rows: [{ kind: 'welcome', value: { name: this.about?.name ?? '', at: now.at }, files: [now.file] }, ...said.rows] };
  }
  override forget(id: string, who: Num): { gone: number; more: boolean } | Refusal {
    const said = super.forget(id, who); if (isRefusal(said) || this.#welcome?.by.id !== who) return said;
    this.write(() => { this.#keep(null); this.touch(false); });
    return { ...said, gone: said.gone + 1 };
  }
}
