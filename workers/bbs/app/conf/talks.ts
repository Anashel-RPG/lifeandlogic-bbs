// follows: need, edge, rule
// The discussions of one conference that this window has asked for so far, each with its newest answers and the older ones that the person asked for.
// No page here: the questions to the board are given.
import type { Answers, PostRow, Talk, Talks } from '../../src/shapes/conf';

export interface World {
  talks(asked: { readonly down: boolean; readonly next?: string }): Promise<Talks>;
  older(thread: number, before: number): Promise<Answers>;
}
/** A list that never ends would be a fault of the board: the page stops asking there. */
const PAGES = 400;
/** The number of the discussion. Its first message can be out of sight, and another one then stands at its head. */
export const threadOf = (talk: Talk): number => talk.topic.thread;
/** TalkFeed refreshes discussions and their open replies together so the window never mixes two stages of a refresh. */
export class TalkFeed {
  /** The discussion that moved last comes first. */
  down = true;
  more = false;
  /** The numbers that nobody can open any more, as the board gives them with its first page. */
  gone: readonly number[] = [];
  private readonly world: World;
  private talks = new Map<number, Talk>();
  private history = new Map<number, readonly PostRow[]>();
  private next: string | null = null;
  private v = -1;
  private last: Promise<unknown> = Promise.resolve();
  constructor(world: World) { this.world = world; }

  /** One question after the other: a page that comes late never undoes a newer one. */
  private turn<T>(run: () => Promise<T>): Promise<T> {
    const mine = this.last.then(run, run);
    this.last = mine.catch(() => undefined);
    return mine;
  }
  /** The answers before that one, by pages, down to the message `to`. */
  private async before(thread: number, from: number, to: number): Promise<PostRow[]> {
    const rows: PostRow[] = [];
    for (let i = 0, more = true, at = from; more && i < PAGES && (i === 0 || at > to); i++) {
      const got = await this.world.older(thread, at);
      rows.push(...got.rows);
      more = got.more && got.rows.length > 0;
      at = rows.at(-1)?.n ?? 0;
    }
    return rows;
  }
  /** Asks again for as many discussions as the window shows, and for the older answers that are open in them. Nothing changes on the screen before all of it is here. */
  private async whole(count: number, down = this.down): Promise<void> {
    const talks = new Map<number, Talk>();
    let more = true, next: string | null = null, v = -1;
    for (let i = 0; i < PAGES && more && (i === 0 || talks.size < count); i++) {
      const got: Talks = await this.world.talks({ down, ...(next !== null && { next }) });
      if (i === 0) { ({ v } = got); if (got.gone) this.gone = got.gone; }
      // One that moved between two pages comes twice, and its newer place is the one that came first.
      for (const talk of got.rows) if (!talks.has(threadOf(talk))) talks.set(threadOf(talk), talk);
      ({ more, next } = got);
    }
    const history = new Map<number, readonly PostRow[]>();
    for (const [thread, rows] of this.history) {
      const talk = talks.get(thread), from = talk?.last.at(-1)?.n;
      if (from !== undefined && rows.length) history.set(thread, await this.before(thread, from, rows.at(-1)!.n));
    }
    this.down = down; this.talks = talks; this.history = history; this.more = more; this.next = next; this.v = v;
  }

  start(down = this.down): Promise<void> { return this.turn(() => this.whole(1, down)); }
  page(): Promise<void> {
    return this.turn(async () => {
      if (!this.more || this.next === null) return;
      const got = await this.world.talks({ down: this.down, next: this.next });
      for (const talk of got.rows) if (!this.talks.has(threadOf(talk))) this.talks.set(threadOf(talk), talk);
      this.more = got.more; this.next = got.next;
    });
  }
  /** Something may have moved. The same version says that nothing did. */
  fresh(v = -1): Promise<void> { return this.turn(async () => { if (v < 0 || v !== this.v) await this.whole(this.talks.size); }); }
  /** One more page of older answers, or all of them down to one message. */
  older(thread: number, to?: number): Promise<void> {
    return this.turn(async () => {
      const have = this.loaded(thread), from = have.at(-1)?.n;
      if (from === undefined || !this.left(thread)) return;
      const came = await this.before(thread, from, to ?? from);
      this.history.set(thread, [...this.history.get(thread) ?? [], ...came]);
    });
  }
  /** The discussion of a message is brought here, wherever it stands. False: it is not in the list of this reader. */
  reach(thread: number): Promise<boolean> {
    return this.turn(async () => {
      for (let i = 0; i < PAGES && !this.talks.has(thread) && this.more && this.next !== null; i++) {
        const got = await this.world.talks({ down: this.down, next: this.next });
        for (const talk of got.rows) if (!this.talks.has(threadOf(talk))) this.talks.set(threadOf(talk), talk);
        this.more = got.more; this.next = got.next;
      }
      return this.talks.has(thread);
    });
  }
  /** A discussion that is folded again forgets its older answers. */
  forget(thread: number): void { this.history.delete(thread); }

  list(): readonly Talk[] { return [...this.talks.values()]; }
  talk(thread: number): Talk | undefined { return this.talks.get(thread); }
  /** The answers that are here, the newest first. */
  loaded(thread: number): readonly PostRow[] { return [...this.talks.get(thread)?.last ?? [], ...this.history.get(thread) ?? []]; }
  /** How many older answers the board still has. */
  left(thread: number): number { const talk = this.talks.get(thread); return talk ? Math.max(0, talk.answers - this.loaded(thread).length) : 0; }
  hasHistory(thread: number): boolean { return Boolean(this.history.get(thread)?.length); }
  /** Every message that is here. */
  rows(): readonly PostRow[] { return this.list().flatMap((talk) => [talk.topic, ...this.loaded(threadOf(talk))]); }
  /** What this person just decided shows at once. The next answer of the board takes its place. Gives whether the message is here. */
  decided(n: number, state: PostRow['state']): boolean {
    const now = (row: PostRow): PostRow => (row.n === n ? { ...row, state } : row), here = this.rows().some((row) => row.n === n);
    if (here) {
      for (const [thread, talk] of this.talks) this.talks.set(thread, { ...talk, topic: now(talk.topic), last: talk.last.map(now) });
      for (const [thread, rows] of this.history) this.history.set(thread, rows.map(now));
    }
    return here;
  }
}
