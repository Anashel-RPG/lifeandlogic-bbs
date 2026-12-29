// follows: owner, vault, queue
// The agent that a member connected: a sealed key of the portal, and the keys that are still to end over there. No page, no log, no copy and no operator ever receives one.
import type { Job } from '#hub-core/object/base';
import type { Place as Visit } from '#hub-core/object/erase';
import { refuse, type Refusal } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import type { Handler } from '#hub-core/outbox';
import { PersonFiles } from '../files/person';
import type { Back, Marked } from '../shapes/agent';
import type { At, Num } from '../shapes/base';
import type { Part } from '../inside';
import { isSilent, portal } from './portal';

/** A press on « Connect Your Agent », for the session that pressed. `code`: the page came back with it, and it ends here with the connection or with its undoing. */
interface Asked { readonly proof: string; readonly session: string; readonly at: At; readonly back: Back; readonly mark?: Marked; readonly nonce: string; readonly code?: string; readonly came?: At }
/** `code`: what the connection was made with, so that a page that lost the answer hears it again. */
export interface Agent { readonly handle: string; readonly since: At; readonly code: string; readonly session: string; readonly back: Back }
/** The vote that was pressed before the agent was there. */
export interface Pressed { readonly id: string; readonly folder: string; readonly file: string; readonly mark: Marked; readonly nonce: string; readonly at: At }
export interface Kept { readonly agent: Agent; readonly vote: Pressed | null }

const ASKED = 600_000, /** The page finishes in seconds. After a minute nobody does. */ LEFT = 60_000, /** The portal's own limit for a code. */ CODE = 120_000;
const END = 'agent:end';

export abstract class PersonAgent extends PersonFiles {
  static override readonly LEFT_OUT: readonly string[] = [...PersonFiles.LEFT_OUT, 'agent', 'agent-ask', 'agent-vote', 'agent-ending'];
  get #asked(): Asked | undefined { return this.ctx.storage.kv.get<Asked>('agent-ask'); }
  get #agent(): Agent | undefined { return this.ctx.storage.kv.get<Agent>('agent'); }
  get #vote(): Pressed | undefined { return this.ctx.storage.kv.get<Pressed>('agent-vote'); }
  get #ending(): readonly string[] { return this.ctx.storage.kv.get<readonly string[]>('agent-ending') ?? []; }

  protected override jobs(): Readonly<Record<string, Job>> { return { ...super.jobs(), 'agent-ask': { seconds: 20, run: () => this.#late() } }; }
  protected override owes(): Readonly<Record<string, Handler>> { return { ...super.owes(), [END]: async (_, signal) => { await this.#endAll(signal); } }; }
  /** The end of the account ends the connection over there too, also one whose code was on its way. A portal that is silent is visited again.
   *  A board with no portal any more has nobody to ask: the keys leave with the account, and the log says how many. */
  protected override visits(): Readonly<Record<string, Visit>> {
    return { ...super.visits(), agent: async (_who, signal) => {
      await this.#undo(true);
      this.write(() => { this.#letGo(); });
      return { gone: this.env.PORTAL ? await this.#endAll(signal) : this.#forgetAll(), more: false };
    } };
  }
  protected override parts(): Readonly<Record<string, (next: string | null) => Promise<Part>>> {
    const parts = super.parts(), agent = this.#agent;
    return { ...parts, account: async (next) => {
      const page = await parts['account']!(next);
      return agent ? { ...page, rows: [...page.rows, { kind: 'agent', value: { agent: agent.since } }] } : page;
    } };
  }
  /** The proof leaves with the session that asked. A code that is already here is undone by the job. */
  protected override ended(session: string | null): void {
    super.ended(session);
    const asked = this.#asked;
    if (asked && (session === null || asked.session === session)) this.#ask(asked.code ? { ...asked, session: '' } : null);
  }
  #ask(asked: Asked | null): void { if (asked) this.ctx.storage.kv.put('agent-ask', asked); else this.ctx.storage.kv.delete('agent-ask'); }
  /** The key goes to the list of those that are to end, in the caller's change. */
  #end(handle: string): void {
    this.ctx.storage.kv.put('agent-ending', [...new Set([...this.#ending, handle])]);
    this.owe(END, 'portal', '', true);
  }
  #letGo(): void {
    const agent = this.#agent;
    this.ctx.storage.kv.delete('agent');
    this.ctx.storage.kv.delete('agent-vote');
    if (agent) this.#end(agent.handle);
  }
  /** Asks the portal to end each one. It leaves the list only once the portal has answered. */
  async #endAll(signal: AbortSignal): Promise<number> {
    let gone = 0;
    for (const handle of this.#ending) {
      signal.throwIfAborted();
      await portal(this.env, (p) => p.unlink(handle));
      gone++;
      this.write(() => {
        const left = this.#ending.filter((one) => one !== handle);
        if (left.length) this.ctx.storage.kv.put('agent-ending', left); else this.ctx.storage.kv.delete('agent-ending');
      });
    }
    return gone;
  }
  #forgetAll(): number {
    const count = this.#ending.length;
    if (count) failed('OWED_REFUSED', new RangeError('the board has no portal to end a connection'), { job: 'erase', kind: 'agent', count });
    this.write(() => { this.ctx.storage.kv.delete('agent-ending'); });
    return count;
  }
  /** What nobody finished in ten minutes leaves: a press, and a vote that waited for its agent. */
  async #late(): Promise<number | null> {
    const due = await this.#undo(), vote = this.#vote, ends = vote ? vote.at + ASKED : null;
    if (ends !== null && ends <= Date.now()) { this.write(() => { this.ctx.storage.kv.delete('agent-vote'); }); return due; }
    return due === null || ends === null ? due ?? ends : Math.min(due, ends);
  }
  /** A press that nobody finished. With a code, the connection may stand over there with no key here: the same code gives its key once more, and that key ends. */
  async #undo(now = false): Promise<number | null> {
    const asked = this.#asked;
    if (!asked) return null;
    const due = asked.code ? asked.came! + LEFT : asked.at + ASKED;
    if (!now && due > Date.now()) return due;
    let handle = '';
    if (asked.code && Date.now() < asked.came! + CODE) {
      const { code, proof } = asked;
      try { ({ handle } = await portal(this.env, (p) => p.finish(code, proof))); } catch (e) { if (isSilent(e)) { if (now) throw e; return Date.now() + 15_000; } }
    }
    this.write(() => {
      // The page finished while the portal answered: that key is the one of the agent now.
      if (handle && this.#agent?.handle !== handle) this.#end(handle);
      if (this.#asked?.proof === asked.proof) this.#ask(null);
    });
    return null;
  }

  // ── The door ──

  /** A new press replaces the one before, on this device or on another. */
  agentAsk(num: Num, session: string, proof: string, back: Back, mark: Marked | null, nonce: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    return this.write(() => {
      this.#ask({ proof, session, at: Date.now(), back, nonce, ...(mark && { mark }) });
      this.wakeFor('agent-ask', Date.now() + ASKED);
      return true;
    });
  }
  /** The page is back with a code. The proof goes to the session that asked, and to no other. A code that was finished already gives what it made. */
  agentCame(num: Num, session: string, code: string): { readonly proof: string } | Kept | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const asked = this.#asked, agent = this.#agent;
    if (agent && agent.code === code && agent.session === session) return this.#kept(agent);
    if (!asked || asked.session !== session || asked.at + ASKED < Date.now() || (asked.code && asked.code !== code)) return refuse('CLOSED', 'late');
    return this.write(() => {
      this.#ask({ ...asked, code, came: asked.came ?? Date.now() });
      this.wakeFor('agent-ask', Date.now() + LEFT);
      return { proof: asked.proof };
    });
  }
  /** The portal gave its key. Everything is looked at again here: a sign-out, a suspension or the end of the account may have come between. */
  agentKeep(num: Num, session: string, code: string, handle: string): Kept | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const asked = this.#asked, was = this.#agent;
    if (was?.handle === handle) return this.#kept(was);
    const good = asked?.code === code && asked.session === session && this.sessions.read(session) !== null && this.facts?.standing === 'member';
    return this.write(() => {
      if (asked?.code === code) this.#ask(null);
      if (!good) { this.#end(handle); return refuse('CLOSED', 'late'); }
      this.#letGo();
      const { back, mark, nonce } = asked, agent: Agent = { handle, since: Date.now(), code, session, back };
      this.ctx.storage.kv.put('agent', agent);
      if (mark && back.file) {
        this.ctx.storage.kv.put('agent-vote', { ...back, mark, nonce, at: Date.now() } satisfies Pressed);
        this.wakeFor('agent-ask', Date.now() + ASKED);
      }
      return this.#kept(agent);
    });
  }
  #kept(agent: Agent): Kept {
    const vote = this.#vote;
    return { agent, vote: vote && vote.at + ASKED > Date.now() ? vote : null };
  }
  /** Cancelled, or the portal refused the code: the press ends, and the page goes back where it was. */
  agentStop(num: Num, session: string): Back | null | Refusal {
    const no = this.bindTo(num); if (no) return no;
    const asked = this.#asked;
    if (!asked || asked.session !== session) return null;
    return this.write(() => { this.#ask(null); return asked.back; });
  }
  agentOf(num: Num): Agent | null | Refusal { return this.bindTo(num) ?? this.#agent ?? null; }
  /** The vote that waited has its answer. */
  agentVoted(num: Num, nonce: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (this.#vote?.nonce === nonce) this.write(() => { this.ctx.storage.kv.delete('agent-vote'); });
    return true;
  }
  /** « Disconnect ». With a `gone` key, the portal said that it is over: it leaves here only if it is still the same one, and nothing is asked over there. */
  agentLeave(num: Num, gone?: string): true | Refusal {
    const no = this.bindTo(num); if (no) return no;
    if (gone === undefined) this.write(() => { this.#letGo(); });
    else if (this.#agent?.handle === gone) this.write(() => { this.ctx.storage.kv.delete('agent'); this.ctx.storage.kv.delete('agent-vote'); });
    return true;
  }
}
/** For the end of an account: what the second visit still needs. */
export const AGENT_LEFT = ['Person.agent', 'Person.agent-ask', 'Person.agent-ending'];
