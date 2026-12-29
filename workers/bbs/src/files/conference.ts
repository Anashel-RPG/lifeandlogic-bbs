// follows: owner, intake
import { isRefusal, refuse, type Refusal } from '#hub-core/door/refusal';
import type { Step } from '#hub-core/steps';
import { ConferenceNotices } from '../conf/notices';
import type { Stored } from '../inside';
import type { Num, Page } from '../shapes/base';
import type { LibraryRow } from '../shapes/files';
import { refOf } from './serve';

const PAGE = 50;
const MINE: Step[] = [{
  name: 'download_counts',
  // A number and no name: the privacy page says nothing of who downloads the file of a post, so nothing of it is kept.
  sql: 'CREATE TABLE download_counts (n INTEGER NOT NULL, file TEXT NOT NULL, times INTEGER NOT NULL, PRIMARY KEY (n, file)) WITHOUT ROWID',
}];

/** The File Library reads attachments from posts, so the conference checks who may see each post and who may download its files. */
export abstract class ConferenceFiles extends ConferenceNotices {
  static override readonly STEPS: readonly Step[] = [...ConferenceNotices.STEPS, ...MINE];
  protected override ending(): void { super.ending(); this.sql.exec('DELETE FROM download_counts'); }

  /** The author of a post that waits, and who may say yes to it. */
  #seesPending(id: string, who: Num | null, author: Num | null, staff: boolean): boolean { return (who !== null && who === author) || !isRefusal(this.may(id, who, 'approve', staff)); }

  /** Only for who may download here now, and who reads the whole message: its author and those who decide, when it waits, was refused, folded or removed. `download` counts it. */
  fileOf(id: string, who: Num | null, n: number, file: string, download: boolean, staff = false): Stored | Refusal {
    const no = this.bindTo(id); if (no) return no;
    if (!n) return this.picture(id, who, file, staff); // the welcome of a BBS
    const role = this.may(id, who, 'download', staff);
    if (isRefusal(role)) return role;
    const found = this.postFiles(n, who, staff).find((f) => f.id === file);
    if (!found) return refuse('NOT_FOUND');
    if (download) this.write(() => this.sql.exec('INSERT INTO download_counts (n, file, times) VALUES (?, ?, 1) ON CONFLICT (n, file) DO UPDATE SET times = times + 1', n, file));
    return found;
  }

  /** Whether this post arrived, for its author who put a mark on its files before it left. `post` is the number of its sending, or the name under which a picture was lent. */
  hasPost(id: string, post: string): boolean | Refusal {
    return this.bindTo(id) ?? (this.hasPicture(post) || this.sql.exec('SELECT 1 FROM posts WHERE draft = ?', post).toArray().length > 0);
  }

  /**
   * The files of a conference, the newest first. One that waits shows its title, and neither its size nor its kind, to a member who cannot open it.
   * A visitor does not learn of it, as in the list of the posts. The print goes to who may open the file: a short text would be found by trying.
   */
  library(id: string, who: Num | null, next: number | null, staff = false): Page<LibraryRow> | Refusal {
    const no = this.bindTo(id); if (no) return no;
    const role = this.may(id, who, 'list', staff);
    if (isRefusal(role)) return role;
    const reads = !isRefusal(this.may(id, who, 'read', staff)), opens = who !== null && !isRefusal(this.may(id, who, 'download', staff));
    const posts = this.withFiles(next, PAGE);
    const rows = posts.flatMap(({ n, from, at, subject, body, state, files }) => {
      const pending = state === 'pending', open = reads && (!pending || this.#seesPending(id, who, from.id, staff));
      if (pending && !open && who === null) return [];
      return files.map((f): LibraryRow => {
        const seen: Stored = open ? { ...f, print: opens ? f.print : '' } : { id: f.id, key: '', name: subject, size: 0, type: 'txt', print: '' };
        const times = this.sql.exec<{ times: number }>('SELECT times FROM download_counts WHERE n = ? AND file = ?', n, f.id).toArray()[0]?.times ?? 0;
        return { n, file: refOf(seen, `/files/c/${id}/${n}/${f.id}`), about: open ? f.about ?? body.slice(0, 500) : '', by: from.name, at, downloads: times, pending };
      });
    });
    return { rows, next: posts.length === PAGE ? String(posts.at(-1)!.n) : null };
  }
}
