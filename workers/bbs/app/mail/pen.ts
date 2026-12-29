// follows: owner, rule, need
// The editor tries to save each change on the device immediately and sends the draft to the board after a pause.
// Offline edits wait here. If another device saves different text, the editor can preserve that version in a separate draft.
// No page here: the network, the shelf and the clock are given.
import type { Addressee, FileRef } from '../../src/shapes/base';
import type { Draft, DraftView, Parent, Priority } from '../../src/shapes/mail';

export type Field = 'to' | 'cc' | 'bcc';
export const FIELDS: readonly Field[] = ['to', 'cc', 'bcc'];
export type FileOf = FileRef & { readonly ready: boolean };
/** What the person writes. `typed`: letters in To, Cc or Bcc that are not a name yet. */
export interface Content { readonly to: readonly Addressee[]; readonly cc: readonly Addressee[]; readonly bcc: readonly Addressee[]; readonly typed: Readonly<Record<Field,
  string>>; readonly subject: string; readonly body: string; readonly files: readonly string[]; readonly parent: Parent | null; readonly priority: Priority }
export const BLANK: Content = { to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: '', body: '', files: [], parent: null, priority: 'normal' };
/** One draft as this device keeps it. `dirty`: the board does not have these words yet. `attached`: the files, to draw them without the network. */
export interface Held { readonly id: string; readonly rev: number; readonly at: number; readonly dirty: boolean; readonly content: Content; readonly attached: readonly FileOf[];
  readonly returned?: string; /** Discarded here, and the board has not heard it yet. */ readonly discarded?: boolean;
  /** The marks of the last texts that left from here, also when no answer came. The board can hold any of them. */ readonly left?: readonly string[] }

const people = (all: readonly Addressee[]): string[] => all.map((a) => `${a.kind}:${a.id}:${a.name}`);
/** The same words, whatever the end of the lines and the blanks at the end. */
const said = (c: Content): string => JSON.stringify([people(c.to), people(c.cc), people(c.bcc), c.typed.to.trim(), c.typed.cc.trim(), c.typed.bcc.trim(), c.subject.trim(),
  c.body.replace(/\r\n?/g, '\n').trimEnd(), c.files, c.priority]);
export const same = (a: Content, b: Content): boolean => said(a) === said(b);
/** A short mark of a text, for « is it mine? ». */
function markOf(c: Content): string {
  let a = 5381, b = 52711;
  for (const letter of said(c)) { const n = letter.codePointAt(0)!; a = Math.imul(a, 33) ^ n; b = Math.imul(b, 31) + n | 0; }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}
export const isEmpty = (c: Content): boolean => ![...FIELDS.map((f) => c.typed[f]), c.subject, c.body].some((t) => t.trim()) && !c.files.length && !FIELDS.some((f) => c[f].length);
export const contentOf = ({ to, cc, bcc, typed, subject, body, files, parent, priority }: Draft): Content => ({ to, cc, bcc, typed, subject, body, files, parent, priority });
export const draftOf = ({ id, rev, at, content }: Pick<Held, 'id' | 'rev' | 'at' | 'content'>): Draft => ({ id, rev, at, ...content });
export const heldOf = (v: DraftView): Held => ({ id: v.id, rev: v.rev, at: v.at, dirty: false, content: contentOf(v), attached: v.attached, ...(v.returned ? { returned: v.returned } : {}) });

/** What a failure asks. « wait »: nothing arrived, try again later. « changed »: another device wrote.
    « gone »: sent or discarded elsewhere. « refused »: these words cannot be kept as they are. */
export type Failure = 'wait' | 'changed' | 'gone' | 'refused';
export function failureOf({ kind, code }: { readonly kind: string; readonly code: string }): Failure {
  if (kind !== 'refused' || code === 'WAIT' || code === 'SIGN_IN') return 'wait';
  return code === 'CHANGED' ? 'changed' : code === 'NOT_FOUND' ? 'gone' : 'refused';
}
/** `new`: nothing is written. `device`: kept here, and not on the board yet. `twice`: the text of another device was put beside this one. */
export type State = 'new' | 'saving' | 'saved' | 'device' | 'refused' | 'gone';
export interface Told { readonly state: State; readonly error?: unknown; readonly twice?: boolean }

export interface World {
  save(draft: Draft, once: string): Promise<{ readonly rev: number }>;
  load(id: string): Promise<DraftView>;
  /** Puts the text of the other device in a draft of its own. */
  beside(content: Content): Promise<void>;
  /** False: this browser keeps nothing. */
  keep(held: Held): boolean;
  drop(id: string): void;
  failure(error: unknown): Failure | null;
  newId(): string;
  now(): number;
  later(ms: number, fn: () => void): () => void;
  told(what: Told): void;
}
export const PAUSE = 900, LONGEST = 5_000, WAITS = [4_000, 8_000, 15_000, 30_000, 60_000];
/** Pen schedules a save after a pause of 900 milliseconds and limits the delay to five seconds so continuous typing cannot postpone it indefinitely. */
export class Pen {
  held: Held;
  state: State;
  /** False when this browser refused to keep the text. The page then says so, and a reload would lose what the board does not have. */
  kept = true;
  private readonly world: World;
  /** What the board has, as far as this device knows. */
  private there: Content | null;
  private trying: { content: Content; once: string } | null = null;
  private running: Promise<void> | null = null;
  private stop: (() => void) | null = null;
  private since = 0;
  private tries = 0;
  private closed = false;
  private done = false;

  constructor(world: World, held: Held) {
    this.world = world;
    this.held = held;
    this.there = held.rev > 0 && !held.dirty ? held.content : null;
    this.state = held.dirty ? 'device' : held.rev > 0 ? 'saved' : 'new';
    this.keep();
    if (held.dirty) this.plan(0);
  }
  get draft(): Draft { return draftOf(this.held); }
  private keep(): void { this.kept = this.world.keep(this.held); }
  private tell(state: State, more: Omit<Told, 'state'> = {}): void { this.state = state; this.world.told({ state, ...more }); }

  /** The person changed something. Kept before anything else happens. False: these are the same words. */
  write(content: Content, attached: readonly FileOf[] = this.held.attached): boolean {
    // The message has left: a word that comes after it would make a second draft of it.
    if (this.done) return false;
    if (same(content, this.held.content) && content.body === this.held.content.body && content.subject === this.held.content.subject) { this.held = { ...this.held, attached }; return false; }
    this.held = { ...this.held, content, attached, dirty: true, at: this.world.now() };
    this.keep();
    if (this.closed) return true;
    this.since ||= this.world.now();
    this.plan(Math.max(0, Math.min(PAUSE, this.since + LONGEST - this.world.now())));
    return true;
  }
  private plan(ms: number): void {
    this.stop?.();
    this.stop = this.world.later(ms, () => { this.stop = null; void this.save(); });
  }

  /** Everything that is written goes to the board now. True when the board has it. */
  async flush(): Promise<boolean> {
    this.stop?.();
    this.stop = null;
    await this.save();
    return !this.held.dirty;
  }
  /** One request at a time. What was typed during it leaves in the next one. */
  save(): Promise<void> { return (this.running ??= this.run().finally(() => { this.running = null; })); }
  private async run(): Promise<void> {
    for (let turns = 0; this.held.dirty && !this.closed && turns < 12; turns++) {
      if (this.held.rev === 0 && isEmpty(this.held.content)) { this.held = { ...this.held, dirty: false }; this.keep(); this.tell('new'); return; }
      this.since = 0;
      const { content } = this.held;
      // The same words sent again keep their id: when the first answer was lost, the board gives it again.
      if (!this.trying || !same(this.trying.content, content)) this.trying = { content, once: this.world.newId() };
      // Kept before it leaves: a page that is closed now still knows its own text.
      this.held = { ...this.held, left: [...(this.held.left ?? []).filter((m) => m !== markOf(content)), markOf(content)].slice(-6) };
      this.keep();
      this.tell('saving');
      try {
        const { rev } = await this.world.save(this.draft, this.trying.once);
        this.has(content, rev);
      } catch (error) {
        const why = this.world.failure(error);
        if (why === null) { this.tell('device', { error }); throw error; }
        if (why === 'changed') { try { if (await this.twoTexts()) continue; } catch (e) { if (this.world.failure(e) === 'gone') { this.tell('gone', { error: e }); return; } } }
        if (why === 'gone' && this.held.rev > 0) { this.tell('gone', { error }); return; }
        if (why === 'refused' || why === 'gone') { this.trying = null; this.tell('refused', { error }); return; }
        this.tell('device', { error });
        this.plan(WAITS[Math.min(this.tries++, WAITS.length - 1)]!);
        return;
      }
    }
    if (!this.held.dirty && this.state === 'saving') this.tell('saved');
  }
  private has(content: Content, rev: number): void {
    this.tries = 0; this.trying = null; this.there = content;
    this.held = { ...this.held, rev, dirty: !same(this.held.content, content) };
    this.keep();
  }
  /** The board holds a newer number. Its text is our own when an answer was lost. Otherwise it was written elsewhere: it becomes a draft of its own, then ours goes on. */
  private async twoTexts(): Promise<boolean> {
    const other = await this.world.load(this.held.id), theirs = contentOf(other);
    // An old copy of this device is no answer.
    if (other.rev <= this.held.rev) return false;
    const ours = this.held.left?.includes(markOf(theirs)) || [this.there, this.held.content].some((c) => c && same(c, theirs));
    if (!ours && !isEmpty(theirs)) { await this.world.beside(theirs); this.world.told({ state: this.state, twice: true }); }
    this.held = { ...this.held, rev: other.rev };
    this.trying = null;
    this.there = theirs;
    this.keep();
    return true;
  }

  /** The board said that something changed. Gives the new text when the person has written nothing since. */
  async look(): Promise<Held | null> {
    if (this.held.dirty || this.running || this.closed || this.held.rev === 0) return null;
    let other: DraftView;
    try { other = await this.world.load(this.held.id); } catch (e) { if (this.world.failure(e) === 'gone' && !this.closed) this.tell('gone', { error: e }); return null; }
    if (other.rev <= this.held.rev || this.held.dirty || this.running || this.closed) return null;
    const next = heldOf(other), changed = !same(next.content, this.held.content);
    this.held = next;
    this.there = next.content;
    this.keep();
    return changed ? next : null;
  }
  /** The network is back. */
  wake(): void { if (this.held.dirty && !this.closed) { this.tries = 0; this.plan(0); } }

  /** Before the message leaves or the window closes: what is on its way arrives, and nothing more is sent. */
  async rest(): Promise<void> {
    this.closed = true;
    this.stop?.();
    this.stop = null;
    await this.running?.catch(() => undefined);
  }
  /** The message did not leave. The person goes on writing. */
  goOn(returned?: string): void {
    this.closed = false;
    this.held = { ...this.held, dirty: true, at: this.world.now(), ...(returned ? { returned } : {}) };
    this.keep();
    this.plan(PAUSE);
  }
  /** Sent, or discarded. */
  over(): void { this.done = true; this.closed = true; this.stop?.(); this.stop = null; this.world.drop(this.held.id); }
}

// ── Undo and redo ──
/** What undo brings back: the words and the names. The files keep their own controls. */
export type Step = Pick<Content, 'to' | 'cc' | 'bcc' | 'subject' | 'body'>;
const stepOf = ({ to, cc, bcc, subject, body }: Step): Step => ({ to, cc, bcc, subject, body });
const equal = (a: Step, b: Step): boolean => a.subject === b.subject && a.body === b.body && FIELDS.every((f) => people(a[f]).join('\n') === people(b[f]).join('\n'));
/** Letters typed one after the other in the same field are one step. A name, another field or a pause begins a new one. */
export class Steps {
  private readonly past: Step[] = [];
  private readonly future: Step[] = [];
  private now: Step;
  private at = -Infinity;
  private kind = '';
  constructor(first: Step) { this.now = stepOf(first); }
  note(next: Step, at: number): void {
    if (equal(next, this.now)) return;
    const kind = next.body !== this.now.body ? 'body' : next.subject !== this.now.subject ? 'subject' : 'names',
      grown = Math.abs(next.body.length + next.subject.length - this.now.body.length - this.now.subject.length);
    if (kind === 'names' || kind !== this.kind || at - this.at > 1_000 || grown > 1) { this.past.push(this.now); if (this.past.length > 200) this.past.shift(); }
    this.now = stepOf(next); this.kind = kind; this.at = at;
    this.future.length = 0;
  }
  get can(): { readonly undo: boolean; readonly redo: boolean } { return { undo: this.past.length > 0, redo: this.future.length > 0 }; }
  undo(): Step | null { return this.go(this.past, this.future); }
  redo(): Step | null { return this.go(this.future, this.past); }
  private go(from: Step[], to: Step[]): Step | null {
    const step = from.pop();
    if (!step) return null;
    to.push(this.now);
    this.now = step; this.kind = '';
    return step;
  }
}
