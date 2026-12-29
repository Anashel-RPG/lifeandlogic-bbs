// follows: rule, undo, proof
// Reads a release's settings and says which classes of objects it changes, and what is missing before it may ship. The gate brings the facts, and no Worker imports this file.

/** The part of a Worker's settings that is read here, as the deploy tool's own reader gives it for one place. */
export interface Settings {
  name?: string | undefined;
  exports?: Record<string, { type: string; state?: string; storage?: string; renamed_to?: string; transferred_to?: string; transfer_from?: string }>;
  /** The older list, with tags. */
  migrations?: readonly unknown[];
  durable_objects?: { bindings?: readonly { name: string; class_name: string; script_name?: string }[]; code_update_strategy?: { max_delay?: number } };
}
/** `names`: what the built bundle exports. */
export interface Release { settings: Settings; names: readonly string[] }
/** What the vendor holds for this Worker now. `objects`: how many hold data, asked before a removal. */
export type Provisioned = Record<string, { storage: 'sqlite' | 'legacy-kv'; objects?: number }>;

export type Kind = 'created' | 'deleted' | 'renamed' | 'transferred' | 'expecting-transfer';
/** `to`: the new name of a rename, or the other Worker of a move. */
export interface Change { class: string; kind: Kind; to?: string }
/** One line of classes.json: one change of one class, in one place, once. */
export interface Line extends Change {
  place: string; worker: string; why: string;
  /** The class's own files that change with it. */
  files: readonly string[];
  /** The owner's yes: its date and words. Asked for « deleted », « renamed » and « transferred ». */
  yes?: string;
  /** Before « deleted ». `quiet`: when the release that silenced the class was live. `taken`: when the first copy was read. */
  copies?: { at: string; count: number; quiet: string; taken: string };
  /** The version that made the change. A line serves once. */
  used?: string;
}
export interface Question {
  place: string;
  now: Release;
  /** `release` is null when this Worker was never live here. */
  live: { release: Release | null; classes: Provisioned };
  /** What differs from the live commit, and the entry file, by their paths from the Worker's folder. */
  files: readonly string[]; entry: string;
  lines: readonly Line[];
}
/** `closes`: no rollback crosses this deploy. It may ship when `problems` is empty. */
export interface Answer { changes: Change[]; closes: boolean; problems: string[] }

const SETTINGS = /^(wrangler\.(jsonc?|toml)|classes\.json)$/;
const FOR_GOOD: readonly string[] = ['deleted', 'renamed', 'transferred'];
/** A date, then the owner's words between « ». */
const YES = /^\d{4}-\d{2}-\d{2}, «\s*[^\s»][^»]*»/;
const classesIn = (s: Settings) => Object.entries(s.exports ?? {}).filter(([, e]) => e.type === 'durable-object');
const lives = (e: { state?: string } | undefined) => e !== undefined && (e.state ?? 'created') === 'created';
const fits = (l: Line, c: Change, place: string, worker: string) =>
  !l.used && l.place === place && l.worker === worker && l.class === c.class && l.kind === c.kind && l.to === c.to;

/** The vendor's list of namespaces, for one Worker. An answer with no list throws: silence is never « no class ». */
export function provisioned(worker: string, list: readonly { class?: string; script?: string; use_sqlite?: boolean }[]): Provisioned {
  return Object.fromEntries(list.flatMap((n) => (n.script === worker && n.class ? [[n.class, { storage: n.use_sqlite ? 'sqlite' as const : 'legacy-kv' as const }]] : [])));
}

/** What this release does to the classes. What is already live and still written in the settings is no change. */
function changesOf(now: Settings, before: Settings | undefined, live: Provisioned): Change[] {
  const today = classesIn(now), renamed = new Set(today.flatMap(([name, e]) => (e.state === 'renamed' && live[name] ? [e.renamed_to] : [])));
  return today.flatMap(([name, e]): Change[] => {
    const here = Boolean(live[name]);
    switch (e.state ?? 'created') {
      case 'created': return here || renamed.has(name) ? [] : [{ class: name, kind: 'created' }];
      case 'deleted': return here ? [{ class: name, kind: 'deleted' }] : [];
      case 'renamed': return here ? [{ class: name, kind: 'renamed', to: e.renamed_to ?? '' }] : [];
      case 'transferred': return here ? [{ class: name, kind: 'transferred', to: e.transferred_to ?? '' }] : [];
      case 'expecting-transfer': {
        const was = before?.exports?.[name];
        return here || (was?.state === e.state && was?.transfer_from === e.transfer_from) ? [] : [{ class: name, kind: 'expecting-transfer', to: e.transfer_from ?? '' }];
      }
      default: throw new Error(`« ${e.state} » is no state of a class: teach it to classes.ts first`);
    }
  });
}

export function classChanges({ place, now, live, files, entry, lines }: Question): Answer {
  const problems: string[] = [], say = (text: string) => void problems.push(text);
  const s = now.settings, before = live.release?.settings, worker = s.name ?? '', today = new Map(classesIn(s));
  const old = s.migrations ?? [], oldBefore = before?.migrations ?? [];
  if (!before && Object.keys(live.classes).length) say('this Worker holds classes and its live release is not known');

  if (old.length) {
    if (today.size || !oldBefore.length) say('declare the classes with « exports » alone');
    else if (JSON.stringify(old) !== JSON.stringify(oldBefore)) say('the list « migrations » is closed: go over to « exports » in a deploy of its own, then make the change');
    return { changes: [], closes: false, problems };
  }

  const changes = changesOf(s, before, live.classes), over = oldBefore.length > 0;
  for (const name of Object.keys(live.classes)) if (!today.has(name)) say(`${name} is live and has no entry in « exports »`);
  for (const [name, e] of classesIn(before ?? {})) if (lives(e) && !live.classes[name]) say(`${name} lives in the last release and not in the vendor's list: read every page of it`);
  for (const [name, e] of today) {
    if (FOR_GOOD.includes(e.state ?? '')) continue;
    const here = live.classes[name], from = changes.find((c) => c.kind === 'renamed' && c.to === name);
    if (from) { if (e.storage !== live.classes[from.class]?.storage) say(`${name} takes the objects of ${from.class}: its storage is « ${live.classes[from.class]?.storage} »`); continue; }
    if (!here && e.state !== 'expecting-transfer' && e.storage !== 'sqlite') say(`${name} is new here: its storage is « sqlite »`);
    if (here && e.storage !== here.storage) say(`${name} is live on « ${here.storage} », and that never changes`);
  }
  for (const b of s.durable_objects?.bindings ?? [])
    if ((!b.script_name || b.script_name === worker) && !lives(today.get(b.class_name))) say(`the binding ${b.name} names ${b.class_name}, which does not live here`);

  if (over && changes.length) say('going over to « exports » has a deploy of its own, with no change of class');
  if (changes.length > 1 && changes.some((c) => c.kind !== 'created')) say('one change of class in a deploy');

  // The gate can stop between the deploy and its mark. A yes left open would serve again when the class comes back.
  for (const [name, e] of today) {
    const to = e.renamed_to ?? e.transferred_to ?? e.transfer_from;
    if (before?.exports?.[name]?.state !== e.state || changes.some((c) => c.class === name)) continue;
    if (lines.some((l) => l.kind === e.state && fits(l, { class: name, kind: l.kind, ...(to ? { to } : {}) }, place, worker))) say(`${name} · ${e.state}: this change has landed and its line is still open, mark it used`);
  }

  const own: string[] = [];
  for (const c of before ? changes : changes.filter((x) => x.kind !== 'created')) {
    const what = `${c.class} · ${c.kind}${c.to ? ` · ${c.to}` : ''}`, line = lines.find((l) => fits(l, c, place, worker));
    if (!line) { say(`${what}: classes.json has no open line for ${worker} in ${place}`); continue; }
    own.push(...line.files);
    if (FOR_GOOD.includes(c.kind) && !YES.test(line.yes ?? '')) say(`${what}: the owner's yes is missing, with its date and words`);
    if (c.kind === 'renamed' && ![live.release?.names, now.names].every((names) => names?.includes(c.class) && names.includes(c.to ?? ''))) say(`${what}: the live code and this one must both export the two names`);
    if (c.kind === 'transferred' && !now.names.includes(c.class)) say(`${what}: the class stays in this code until the move has landed`);
    if (c.kind === 'deleted') {
      const objects = live.classes[c.class]?.objects, wait = Math.max(300, before?.durable_objects?.code_update_strategy?.max_delay ?? 0);
      if (objects === undefined || (line.copies?.count ?? 0) !== objects) say(`${what}: ${objects ?? 'an unknown number of'} objects hold data, and ${line.copies?.count ?? 0} copies were read back`);
      if (line.copies && !(Date.parse(line.copies.taken) - Date.parse(line.copies.quiet) >= wait * 1000)) say(`${what}: the copies start ${wait} seconds after the class went quiet`);
    }
  }
  const closes = over || changes.length > 0;
  if (before && closes && !files.some((f) => SETTINGS.test(f))) say('the settings changed and the list of files does not say so: read what differs from the live commit');
  if (before && closes) for (const f of files) if (!SETTINGS.test(f) && (over || (f !== entry && !own.includes(f)))) say(`${f} changes too: a change of class ships alone`);
  return { changes, closes, problems };
}

/** After the deploy has landed: the lines it used, each with the version that used it. */
export function markUsed(lines: readonly Line[], changes: readonly Change[], place: string, worker: string, version: string): Line[] {
  return lines.map((l) => (changes.some((c) => fits(l, c, place, worker)) ? { ...l, used: version } : l));
}
