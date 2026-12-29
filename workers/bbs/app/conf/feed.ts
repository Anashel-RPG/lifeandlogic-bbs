// follows: need, edge, rule
// The messages of one conference in one list, in the order of a heading, as far as this window has asked for them. The page asks for what it shows and nothing more.
// No page here: the question to the board is given.
import type { Sorted } from '../../src/shapes/base';
import type { Posts, PostRow } from '../../src/shapes/conf';
import type { Sort } from '../kit/lists';
import { isSort } from './order';

export type Asked = { readonly next?: string } & Sorted;
export type Ask = (asked: Asked) => Promise<Posts>;
/** A list that never ends would be a fault of the board: the page stops asking there. */
const PAGES = 400;
/** The list in one piece begins with the newest message, and so does its heading « Date ». */
export const NEWEST: Sort = { by: 'at', down: true };
/** Feed loads a flat list of posts and can rebuild it from the first page if the post marking the next page disappears. */
export class Feed {
  sort: Sort = NEWEST;
  more = false;
  /** The numbers that nobody can open any more, as the board gives them with its newest page. */
  gone: readonly number[] = [];
  private readonly ask: Ask;
  /** The post that named the next page has left the list. */
  private readonly lost: (e: unknown) => boolean;
  private rows = new Map<number, PostRow>();
  private v = -1;
  private key: string | null = null;
  private last: Promise<unknown> = Promise.resolve();
  constructor(ask: Ask, lost: (e: unknown) => boolean = () => false) { this.ask = ask; this.lost = lost; }

  /** One question after the other: a page that comes late never undoes a newer one. */
  private turn<T>(run: () => Promise<T>): Promise<T> {
    const mine = this.last.then(run, run);
    this.last = mine.catch(() => undefined);
    return mine;
  }
  private how(): Sorted { return isSort(this.sort.by) ? { sort: this.sort.by, ...(this.sort.down ? { down: true } : {}) } : {}; }
  private async page(rows: ReadonlyMap<number, PostRow>): Promise<Posts> {
    const got = await this.ask(rows.size ? { ...this.how(), next: this.key ?? String([...rows.keys()].at(-1)) } : this.how());
    this.key = got.next ?? null;
    if (got.gone) this.gone = got.gone;
    return got;
  }
  /** Asks again for as many rows as the window shows. */
  private async whole(count: number, again = true): Promise<void> {
    const rows = new Map<number, PostRow>();
    let more = true, v = -1;
    for (let i = 0; i < PAGES && more && (i === 0 || rows.size < count); i++) {
      let got: Posts;
      try { got = await this.page(rows); } catch (e) {
        // The first page refuses only when the conference is closed. Later, the list moved under the question: it begins again, once.
        if (i === 0 || !again || !this.lost(e)) throw e;
        return this.whole(count, false);
      }
      const had = rows.size;
      for (const row of got.rows) rows.set(row.n, row);
      if (i === 0) v = got.v;
      more = got.more && rows.size > had;
    }
    this.rows = rows; this.more = more; this.v = v;
  }

  start(sort: Sort = this.sort): Promise<void> { return this.turn(() => { this.sort = sort; return this.whole(1); }); }
  next(): Promise<void> {
    return this.turn(async () => {
      if (!this.more) return;
      let got: Posts;
      try { got = await this.page(this.rows); } catch (e) { if (!this.lost(e)) throw e; return this.whole(this.rows.size + 1); }
      const had = this.rows.size;
      for (const row of got.rows) this.rows.set(row.n, row);
      this.more = got.more && this.rows.size > had;
    });
  }
  /** Something moved. A message can take any place in this order, so what the window shows is asked for again. */
  fresh(): Promise<void> { return this.turn(() => this.whole(this.rows.size)); }
  /** What this person just decided shows at once. The next answer of the board takes its place. Gives whether the message is here. */
  decided(n: number, state: PostRow['state']): boolean {
    const row = this.rows.get(n);
    if (row) this.rows.set(n, { ...row, state });
    return row !== undefined;
  }
  list(): readonly PostRow[] { return [...this.rows.values()]; }
}
