// follows: edge, owner, ceiling
// The half of a Board that holds the open lines of the Desktops, and nothing else. It sleeps between two messages.
import { exit, Refused, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { Gauge, nightAfter } from '#hub-core/object/ceiling';
import { Lines } from '#hub-core/object/lines';
import { CLOSED } from '#hub-core/page/closing';
import { Kept } from '../kept';
import type { Num } from '../shapes/base';
import type { LobbySays, Moves } from '../shapes/lines';
import { lobbies, tagOf, tagsOf } from './lobby';

/** What the board tells its lobbies in one call. `closed`: each one is named only to the lines that have a place in it.
 *  `again`: this lobby missed some news, so each line hears of all that is its own. */
export interface News { readonly v: number; readonly moved: boolean; readonly closed: readonly string[]; readonly notices: readonly string[]; readonly release: number | null; readonly again?: true;
  readonly moves?: Moves }

const ROUND = 100;

export abstract class Hall extends Kept {
  readonly #lines = new Lines(this.ctx, (at) => this.wakeFor('lines', at));
  protected readonly gauge = new Gauge(this.ctx, 'Board', this.env.CEILINGS);

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.wakeFor('ceiling', nightAfter());
  }
  protected override jobs(): Readonly<Record<string, Job>> { return { ...super.jobs(), lines: this.#lines.job, ceiling: this.gauge.job }; }

  /** A Desktop opens its line. Only a lobby has some: the object `board` answers that nothing is there. */
  override fetch(request: Request): Response {
    this.gauge.call();
    const seat = this.#lines.seatIn(request);
    return seat && seat.account.startsWith('lobby-') ? this.#lines.take(request, tagsOf(seat)) : exit(new Refused('NOT_FOUND'));
  }
  /** Nobody writes on this line. « here » is answered by the platform while the object sleeps. */
  override webSocketMessage(line: WebSocket): void { this.#lines.of(line); }
  override webSocketClose(line: WebSocket, code: number): void { this.#lines.closed(line, code); }

  /**
   * The news of the board, for the lines of this lobby. Gives how many lines are open. Each page hears about how many others hear it, and waits its turn to ask.
   * The figure is in whole hundreds: a member who does not show when they are online arrives, and nobody sees it move.
   */
  hear(lobby: string, news: News): number | Refusal {
    const no = this.bindTo(lobby); if (no) return no;
    this.gauge.call();
    const lines = this.ctx.getWebSockets('line'), here = Math.ceil((lines.length * lobbies(this.env).length) / ROUND) * ROUND, all = new Set(news.closed);
    const text = (words: LobbySays): string => JSON.stringify(words), moved = text({ say: 'board', v: news.v, here, ...(news.moves && { moves: news.moves }) });
    const always = [...news.notices.map((id) => text({ say: 'notice', id, here })), ...(news.release === null ? [] : [text({ say: 'release', release: news.release, here })])];
    let open = 0;
    for (const line of lines) {
      const seat = this.#lines.of(line);
      if (!seat) continue;
      open++;
      const mine = seat.rights.filter((r) => (news.again ? r.startsWith('c-') : all.has(r)));
      const words = [...(news.moved && (news.moves || !mine.length) ? [moved] : []), ...mine.map((closed) => text({ say: 'board', v: news.v, closed, here })), ...always];
      try { for (const one of words) line.send(one); } catch { /* it closed at this moment: its page will ask when it is back */ }
    }
    return open;
  }
  /** Closes the lines of one member, or of one of their sessions. */
  quit(lobby: string, num: Num, session: string | null): true | Refusal {
    const no = this.bindTo(lobby); if (no) return no;
    this.gauge.call();
    if (session === null) this.#lines.closeOf(num, 'notAllowed');
    else for (const line of this.ctx.getWebSockets(tagOf(session))) if (this.#lines.of(line)?.person === num) line.close(CLOSED.notAllowed, 'notAllowed');
    return true;
  }
}
