// follows: owner, view, edge
import { refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import type { Opening } from '#hub-core/object/copy';
import type { Handler, Later } from '#hub-core/outbox';
import type { Step } from '#hub-core/steps';
import { BOARD, conferenceAt, from, roomAt } from '../ask';
import { Kept } from '../kept';
import { RELEASE } from '../pages';
import type { At } from '../shapes/base';
import type { Branch, RoomRow, Tree } from '../shapes/conf';
import type { Moves } from '../shapes/lines';
import type { BoardDress } from '../shapes/home';
import type { BoardSettings } from '../shapes/ops';
import type { BoardFace } from '../shapes/sign';
import { FRESH } from './copies';
import { OWN } from '../words/links';
import { firstConferences, firstDate, firstNews, firstRoom, itself, MAIN_ROOM, NEWS, SUPPORT } from './first';
import { Hall, type News } from './hall';
import { lobbies, lobbyAt } from './lobby';
import { drawTree, dropBranch, hasBranch, moveBranch, putBranch, putRoom, TREE } from './tree';

/** What the edge copy holds. `holdNew`: the first posts of new members wait for a yes. */
export type Face = BoardFace & { readonly v: number; readonly holdNew: boolean };
/** `last`: when the lobbies were told. `tree`: when they must hear that the tree changed, or null. `crowd`: how many lines were open.
 *  `moves`: what changed since the version that they have, or null when it is more than posts and people who come and go. */
interface Bell { readonly last: number; readonly tree: number | null; readonly crowd: number; readonly moves?: Moves | null }
type Move = { readonly post: readonly [string, number, number] } | { readonly room: readonly [string, number] };
/** `conferences` and `news`: when each half of the opening day was asked for. */
interface Opened { readonly conferences: number; readonly news: number | null; readonly boards?: boolean; readonly support?: boolean;
  /** Each window has its own announcements. */
  readonly apart?: boolean }

type Note = { id: string; text: string; at: number };

const SECOND = 1000, NOTICES = 50, NO_SETTINGS: BoardSettings = { signUps: true, holdNew: false }, SILENT: Bell = { last: 0, tree: null, crowd: 0 };
/** Each open page asks for the tree after a word. With more lines, the word comes less often: all of them together ask about so many questions a second. It never waits more than `SLOWEST`. */
const ASKS = 1000, SLOWEST = 20 * SECOND;
/** People who come and go in a room change a figure that can wait. */
const CALM = 10 * SECOND;
/** With more of them, the word would be long, and each open page hears it: the pages then ask for the tree. */
const MOVES = 50;
/** A page that hears of a notice asks for the face, and a copy that the edge made just before the notice still serves for some seconds. The word leaves when no such copy
 *  is left. One second more, for two clocks that differ. */
const SETTLED = (FRESH + 1) * SECOND;
/** The last move of each conference and of each room. */
function withMove({ from: since, posts, rooms }: Moves, move: Move, v: number): Moves | null {
  const all: Moves = 'post' in move ? { from: since, rooms, posts: [...posts.filter(([id]) => id !== move.post[0]), [...move.post, v]] }
    : { from: since, posts, rooms: [...rooms.filter(([id]) => id !== move.room[0]), [...move.room, v]] };
  return all.posts.length + all.rooms.length > MOVES ? null : all;
}
const paceOf = (crowd: number): number => Math.min(SLOWEST, Math.max(SECOND, Math.ceil((crowd / ASKS) * SECOND)));

/** `board` holds the tree of what everybody may see, the settings and the notices. `lobby-00` and the next ones hold the open lines of the Desktops, and nothing else. */
export class Board extends Hall {
  static override readonly STEPS: readonly Step[] = [...Kept.STEPS, ...TREE];
  /** The tree of this version, already drawn. A restart draws it again from the rows. */
  #drawn: Tree | null = null;

  // The constructor above asks for a job before the fields of this class exist, so nothing here is read before the job runs.
  protected override jobs(): Readonly<Record<string, Job>> { return { ...super.jobs(), news: { seconds: 40, run: () => this.#ring() } }; }
  protected override owes(): Readonly<Record<string, Handler>> {
    return {
      ...super.owes(),
      // A lobby that did not answer. It hears once what it missed, and the others did not wait for it.
      'board:hear': async ({ target }) => { await this.#say(target, { v: this.#v, moved: true, closed: [], notices: this.#latest().slice(0, 1).map((n) => n.id), release: null, again: true }); },
      'board:open': ({ target }) => this.#open(target),
      'board:room': async ({ target }) => { await from(() => roomAt(this.env, target).open(target, itself(this.env), firstRoom), 10); },
      'board:post': async ({ target, since }) => { await from(() => conferenceAt(this.env, target).post(target, { ...firstNews(this.env), at: since }), 10); },
      'board:date': async ({ target, since }) => {
        await from(() => conferenceAt(this.env, target).fix(target, itself(this.env), firstDate(this.env, since)), 10);
      },
    };
  }
  protected override opening(after: Opening): void {
    super.opening(after);
    // A page or an edge copy may hold a version that this copy does not know yet. The next one is above them all.
    this.ctx.storage.kv.put('v', Math.max(this.#v, after.highest ?? 0) + 1);
    this.ctx.storage.kv.put('bell', { ...this.#bell, moves: null } satisfies Bell);
    this.#drawn = null;
  }

  get #v(): number { return this.ctx.storage.kv.get<number>('v') ?? 1; }
  get #bell(): Bell { return this.ctx.storage.kv.get<Bell>('bell') ?? SILENT; }
  get #settings(): BoardSettings { return this.ctx.storage.kv.get<BoardSettings>('settings') ?? NO_SETTINGS; }
  #latest(): Note[] { return this.sql.exec<Note>('SELECT id, text, at FROM notices ORDER BY at DESC, id DESC LIMIT 1').toArray(); }

  /** Only the object `board` has a face, a tree and settings. A lobby answers that nothing is there. */
  #mine(board: string): Refusal | undefined { this.gauge.call(); return this.bindTo(board) ?? (board === BOARD ? undefined : refuse('NOT_FOUND')); }

  /** The board's name, its notice, whether sign-ups are open, and the version of the tree. Every page asks it through the edge copy. */
  face(board: string): Face | Refusal {
    const no = this.#mine(board); if (no) return no;
    this.#begin();
    const { signUps, holdNew } = this.#settings, [notice] = this.#latest();
    return { name: this.env.BOARD, contact: this.env.CONTACT, signUps: this.env.OPENING === 'open' && signUps, holdNew, notice: notice?.text ? notice : null, v: this.#v };
  }
  tree(board: string): Tree | Refusal {
    const no = this.#mine(board); if (no) return no;
    this.#begin();
    return this.#drawn?.v === this.#v ? this.#drawn : (this.#drawn = drawTree(this.sql, this.#v, this.ctx.storage.kv.get<BoardDress>('dress')));
  }
  /** A conference that everybody may see was made or changed. */
  plant(board: string, branch: Branch): true | Refusal { return this.#mine(board) ?? this.#change(() => (putBranch(this.sql, branch) ? 'now' : 'same')); }
  /** It became hidden, or it ended. */
  uproot(board: string, conference: string): true | Refusal { return this.#mine(board) ?? this.#change(() => (dropBranch(this.sql, conference) ? 'now' : 'same')); }
  /** A new post, at most once a second for each conference. A conference that is not in the tree is closed: its number goes only to the lines that have a place in it. */
  moved(board: string, conference: string, last: number, at: At): true | Refusal {
    return this.#mine(board) ?? this.#change(() => {
      if (hasBranch(this.sql, conference)) return moveBranch(this.sql, conference, last, at) ? { post: [conference, last, at] } : 'same';
      this.#soon('closed', conference);
      return 'same';
    });
  }
  /** A room that everybody may see, with how many people are in it. Null: it closed. */
  room(board: string, id: string, row: RoomRow | null): true | Refusal {
    return this.#mine(board) ?? this.#change(() => { const how = putRoom(this.sql, id, row); return how === 'changed' ? 'now' : how === 'here' && row ? { room: [id, row.here] } : 'same'; });
  }
  /** The two switches of the console. `face` says whether somebody can really join: the setting `OPENING` can hold the door closed. */
  /** How the whole board looks, by the operator. It goes with the tree to every page. */
  dress(board: string, dress: BoardDress): true | Refusal { return this.#mine(board) ?? this.#change(() => { this.ctx.storage.kv.put('dress', dress); return 'now'; }); }
  settings(board: string): BoardSettings | Refusal { return this.#mine(board) ?? this.#settings; }
  set(board: string, { signUps, holdNew }: BoardSettings): BoardSettings | Refusal {
    const no = this.#mine(board); if (no) return no;
    if (typeof signUps !== 'boolean' || typeof holdNew !== 'boolean') return refuse('BAD_REQUEST', 'settings');
    this.write(() => { this.ctx.storage.kv.put('settings', { signUps, holdNew }); });
    return this.#settings;
  }
  /** Told once to every open Desktop, and shown to the others when they come. An empty text takes the last one down. */
  notice(board: string, id: string, text: string): true | Refusal {
    const no = this.#mine(board); if (no) return no;
    this.write(() => {
      if (!this.sql.exec('INSERT OR IGNORE INTO notices (id, text, at) VALUES (?, ?, ?)', id, text.trim(), Date.now()).rowsWritten) return;
      this.sql.exec('DELETE FROM notices WHERE id NOT IN (SELECT id FROM notices ORDER BY at DESC, id DESC LIMIT ?)', NOTICES);
      this.#soon('notice', id);
    });
    return true;
  }

  /** One change of the tree raises its version, in the same write. The lines may hear later of the people who come and go. */
  #change(work: () => 'now' | 'same' | Move): true {
    this.write(() => {
      const how = work();
      if (how === 'same') return;
      const { kv } = this.ctx.storage, bell = this.#bell, now = Date.now(), pace = paceOf(bell.crowd), v = this.#v + 1;
      const due = Math.max(now, bell.last + (how !== 'now' && 'room' in how ? Math.max(CALM, pace) : pace)), tree = Math.min(bell.tree ?? due, due);
      this.wakeFor('news', tree);
      kv.put('v', v);
      kv.put('bell', { ...bell, tree, moves: how === 'now' || !bell.moves ? null : withMove(bell.moves, how, v) } satisfies Bell);
    });
    return true;
  }
  /** News that does not wait for the crowd: a notice, a closed conference that moved, a new release. */
  #soon(kind: 'closed' | 'notice' | 'release', id: string): void {
    this.wakeFor('news', Math.max(Date.now(), this.#bell.last + SECOND));
    this.sql.exec('INSERT INTO news (kind, id, mark) VALUES (?1, ?2, (SELECT COALESCE(MAX(mark), 0) + 1 FROM news)) ON CONFLICT (kind, id) DO UPDATE SET mark = excluded.mark', kind, id);
  }

  /** Tells the lobbies all that waits, in one call for each, and never twice in one second. */
  async #ring(): Promise<number | null> {
    const began = Date.now(), { last, tree, moves } = this.#bell, moved = tree !== null && tree <= began, v = this.#v;
    // A notice that is too young stays, and the other news leaves without it.
    const young = this.sql.exec<{ id: string; at: number }>("SELECT id, at FROM notices WHERE at > ? AND id IN (SELECT id FROM news WHERE kind = 'notice') ORDER BY at", began - SETTLED).toArray();
    const rows = this.sql.exec<{ kind: string; id: string; mark: number }>('SELECT kind, id, mark FROM news ORDER BY mark LIMIT 1000').toArray()
      .filter((r) => r.kind !== 'notice' || !young.some(({ id }) => id === r.id));
    if (!rows.length && !moved) return young[0] ? Math.min(tree ?? Infinity, young[0].at + SETTLED) : tree;
    if (began < last + SECOND) return last + SECOND;
    const of = (kind: string): string[] => rows.filter((r) => r.kind === kind).map((r) => r.id), release = of('release').map(Number);
    const news: News = { v, moved, closed: of('closed'), notices: of('notice'), release: release.length ? Math.max(...release) : null, ...(moved && moves && { moves }) };
    const all = lobbies(this.env), heard = await Promise.all(all.map((lobby) => this.#say(lobby, news).catch(() => null)));
    // What came during the sending has a higher mark or a higher version. It stays, and it leaves a second later.
    return this.write(() => {
      const crowd = heard.reduce<number>((sum, n) => sum + (n ?? 0), 0), bell = this.#bell, more = this.#v > v;
      all.forEach((lobby, i) => { if (heard[i] === null) this.owe('board:hear', lobby, String(v)); });
      for (const { kind, id, mark } of rows) this.sql.exec('DELETE FROM news WHERE kind = ? AND id = ? AND mark = ?', kind, id, mark);
      const next = moved ? (more ? began + paceOf(crowd) : null) : bell.tree;
      // What moved during the sending is for the next word, which starts from the version of this one.
      const late: Moves | null = bell.moves ? { from: v, posts: bell.moves.posts.filter((p) => p[3] > v), rooms: bell.moves.rooms.filter((r) => r[2] > v) }
        : more ? null : { from: v, posts: [], rooms: [] };
      this.ctx.storage.kv.put('bell', { last: began, crowd, tree: next, moves: moved ? late : bell.moves ?? null } satisfies Bell);
      return this.sql.exec('SELECT 1 FROM news LIMIT 1').toArray().length ? began + SECOND : next;
    });
  }
  async #say(lobby: string, news: News): Promise<number> { return from(() => lobbyAt(this.env, lobby).hear(lobby, news)); }

  /** At a question of a page: the opening day, once, and a release that the open pages do not know yet. */
  #begin(): void {
    const { kv } = this.ctx.storage, opened = kv.get<Opened>('opened'), told = kv.get<number>('release'), open = this.env.OPENING === 'open';
    if (told !== RELEASE) this.write(() => { if (told !== undefined && RELEASE > told) this.#soon('release', String(RELEASE)); kv.put('release', RELEASE); });
    if (opened?.boards && opened.support && opened.apart && (opened.news !== null || !open)) return;
    const now = Date.now();
    this.write(() => {
      if (!opened?.boards) for (const [id, what] of Object.entries(firstConferences(this.env))) {
        if (!what.parent && (!opened || what.kind === 'talk')) this.owe('board:open', id, '');
      }
      // A board that has its topics already takes the new name of this one alone.
      else if (!opened.support) this.owe('board:open', SUPPORT, '');
      // One that is open already takes the two folders that it lacks. What was written stays where it is.
      if (opened && !opened.apart) for (const id of [OWN.board, OWN.news]) this.owe('board:open', id, '');
      if (!opened) this.owe('board:room', MAIN_ROOM, '');
      // The first News says that the board opens today. It waits for the day when anybody may join.
      if (open && opened?.news == null) { this.owe('board:post', NEWS, ''); this.owe('board:date', NEWS, ''); }
      kv.put('opened', { boards: true, support: true, apart: true, conferences: opened?.conferences ?? now, news: opened?.news ?? (open ? now : null) } satisfies Opened);
    });
  }
  async #open(id: string): Promise<void | Later> {
    const all = firstConferences(this.env), what = all[id];
    if (!what) return;
    const { parent } = what;
    const covered = parent ? (await from(() => conferenceAt(this.env, parent).nest(parent, id))).covered : false;
    const view = await from(() => conferenceAt(this.env, id).open(id, itself(this.env), { ...what, covered }), 10);
    // During a rollout an awake object may still answer with the old title. Keep the job until the owner checks it.
    if (what.earlier && !view.checkedLayout && view.name === what.earlier.name && view.icon === what.earlier.icon
      && view.open && !view.supervised && view.by.id === null && view.parent === null && view.about === what.earlier.about) return { again: Date.now() + 5 * SECOND };
    // Queue children only after their parent exists. Repeating either call is safe.
    const inside = Object.keys(all).filter((child) => all[child]?.parent === id);
    if (inside.length) this.write(() => { for (const child of inside) this.owe('board:open', child, ''); });
  }
}
