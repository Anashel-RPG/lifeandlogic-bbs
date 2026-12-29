// follows: rule, need
// Names that somebody types faster than the board answers. A name leaves the field at once and waits as a label. The answer makes it somebody, or says on the label what is wrong.
// No page here: the field, the board and the words are given. What stands in the field is never touched.

/** What the board says of one name. `from`: the people or the places to choose from. `later`: nobody could look, and the same name is looked for again. */
export type Answer<T> = { readonly one: T } | { readonly wrong: 'nobody' | 'several' | 'later'; readonly say: string; readonly from?: readonly T[] };
export type Label<T> = { readonly key: number } & ({ readonly one: T } | { readonly typed: string; readonly state: 'pending' | 'nobody' | 'several' | 'later';
  readonly say: string; readonly from: readonly T[] });
export interface Naming<T> {
  look(name: string): Promise<Answer<T>>;
  same(a: T, b: T): boolean;
  /** The labels changed. `now`: the one that the board just answered, or undefined. */
  changed(now?: Label<T>): void;
  /** A fault of our own code. The label then says that nobody could look. */
  failed(error: unknown): Answer<T>;
}

/** « Mara Chen; Jon Bell » typed or pasted: the names, and what is still being typed after the last mark. */
export function cut(text: string): { readonly names: readonly string[]; readonly rest: string } {
  const parts = text.split(/[;,\n\t]/), rest = parts.pop() ?? '';
  return { names: parts.map((p) => p.trim()).filter(Boolean), rest: rest.trimStart() };
}
const AT_ONCE = 4;
/** Each reply finds its label by key so up to four lookups can finish out of order without moving the names. */
export class Labels<T> {
  private readonly of: Naming<T>;
  private all: readonly Label<T>[] = [];
  private keys = 0;
  private asking = 0;
  private readonly asked = new Set<number>();
  private waiting: (() => void)[] = [];

  constructor(of: Naming<T>) { this.of = of; }
  get list(): readonly Label<T>[] { return this.all; }
  get found(): readonly T[] { return this.all.flatMap((l) => ('one' in l ? [l.one] : [])); }
  get open(): readonly Exclude<Label<T>, { readonly one: T }>[] { return this.all.flatMap((l) => ('one' in l ? [] : [l])); }
  /** What a draft keeps of the names that are nobody yet. `cut` reads it again. */
  get typed(): string { return this.open.map((l) => `${l.typed}; `).join(''); }

  /** Typed names, each one a label that waits. The same letters are looked for once. */
  put(names: readonly string[]): void {
    const more = names.map((n) => n.trim()).filter((n, i, all) => n && all.indexOf(n) === i && !this.open.some((l) => l.typed === n));
    if (!more.length) return;
    this.all = [...this.all, ...more.map((typed) => ({ key: ++this.keys, typed, state: 'pending' as const, say: '', from: [] }))];
    this.of.changed();
    this.ask();
  }
  /** Somebody who was chosen. `key`: the label whose place they take. Gives those who were not here yet. */
  add(more: readonly T[], key?: number): readonly T[] {
    const fresh = more.filter((one, i) => !this.found.some((f) => this.of.same(f, one)) && more.findIndex((m) => this.of.same(m, one)) === i),
      made = fresh.map((one) => ({ key: ++this.keys, one })), at = this.all.findIndex((l) => l.key === key);
    this.all = at < 0 ? [...this.all, ...made] : [...this.all.slice(0, at), ...made, ...this.all.slice(at + 1)];
    if (made.length || at >= 0) this.moved();
    return fresh;
  }
  remove(key: number): Label<T> | undefined {
    const gone = this.all.find((l) => l.key === key);
    if (gone) { this.all = this.all.filter((l) => l !== gone); this.moved(); }
    return gone;
  }
  /** All of it, as a draft had it. A label with the same letters keeps its answer. */
  set(found: readonly T[], typed: readonly string[]): void {
    const { open } = this;
    this.all = [...found.map((one) => ({ key: ++this.keys, one })), ...typed.map((name) => open.find((l) => l.typed === name) ??
      { key: ++this.keys, typed: name, state: 'pending' as const, say: '', from: [] })];
    this.moved();
    this.ask();
  }
  /** Looks again for the names that nobody could look for. */
  again(): void {
    if (!this.open.some((l) => l.state === 'later')) return;
    this.all = this.all.map((l) => ('state' in l && l.state === 'later' ? { ...l, state: 'pending' as const, say: '' } : l));
    this.of.changed();
    this.ask();
  }
  /** Wait for all pending lookups. The result is true only when every remaining label identifies one recipient. */
  async settle(): Promise<boolean> {
    while (this.open.some((l) => l.state === 'pending')) await new Promise<void>((ok) => { this.waiting.push(ok); });
    return !this.open.length;
  }

  private moved(now?: Label<T>): void { this.of.changed(now); for (const go of this.waiting.splice(0)) go(); }
  private ask(): void {
    for (const label of this.open) {
      if (this.asking >= AT_ONCE) return;
      if (label.state !== 'pending' || this.asked.has(label.key)) continue;
      this.asking++; this.asked.add(label.key);
      void this.of.look(label.typed).catch((e: unknown) => this.of.failed(e)).then((answer) => { this.asking--; this.asked.delete(label.key); this.hear(label.key, answer); this.ask(); });
    }
  }
  /** A label that was taken away meanwhile hears nothing. */
  private hear(key: number, answer: Answer<T>): void {
    const was = this.all.find((l) => l.key === key);
    if (!was || 'one' in was) return;
    const twice = 'one' in answer && this.found.some((f) => this.of.same(f, answer.one)),
      now: Label<T> = 'one' in answer ? { key, one: answer.one } : { key, typed: was.typed, state: answer.wrong, say: answer.say, from: answer.from ?? [] };
    this.all = this.all.flatMap((l) => (l.key !== key ? [l] : twice ? [] : [now]));
    this.moved(now);
  }
}
