// follows: owner, shape, need
import { refuse, type Refusal } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { endRows } from '#hub-core/object/erase';
import type { Step } from '#hub-core/steps';
import { Ballots } from './portal';
import { bare, decide, headersOf, read, USUAL, type Held, type Letter, type Manner, type Said } from './rules';

const DAY = 86_400_000, KEPT = 30 * DAY;
/** The name of the object that holds the letters. */
export const OFFICE = 'mail';
export interface LetterKept extends Letter { readonly id: string; readonly at: number; readonly key: string }
export interface CallKept { readonly n: number; readonly at: number; readonly status: number; readonly key: string; readonly letter: string | null }
export interface Env { POST_OFFICE: DurableObjectNamespace<PostOffice>; CF_VERSION_METADATA: WorkerVersionMetadata; SEED?: string }
type Row = { id: string; at: number; key: string; content: string };

/** The mail object keeps the letters it accepts and all calls that reach it, including failed attempts. */
export class PostOffice extends Ballots {
  static override readonly STEPS: readonly Step[] = [
    { name: 'letters', sql: 'CREATE TABLE letters (id TEXT PRIMARY KEY, at INTEGER NOT NULL, key TEXT NOT NULL, print TEXT NOT NULL, content TEXT NOT NULL, ends INTEGER NOT NULL)' },
    { name: 'letters-by-date', sql: 'CREATE INDEX letters_at ON letters (at); CREATE INDEX letters_key ON letters (key); CREATE INDEX letters_ends ON letters (ends)' },
    { name: 'calls', sql: 'CREATE TABLE calls (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, status INTEGER NOT NULL, key TEXT NOT NULL, letter TEXT, ends INTEGER NOT NULL)' },
    { name: 'calls-by-end', sql: 'CREATE INDEX calls_ends ON calls (ends)' },
  ];
  protected override jobs(): Record<string, Job> { return { sweep: endRows(this.ctx.storage.sql, ['letters', 'calls']) }; }

  /** The office checks the key and records the letter without pausing so simultaneous retries share one letter. It looks back 24 hours for a matching key. */
  arrive(office: string, body: string, key: string, print: string): { said: Said; wait: number; headers: Record<string, string> } | Refusal {
    const no = this.bindTo(office); if (no) return no;
    const { sql, kv } = this.ctx.storage, now = Date.now(), manner = kv.get<Manner>('manner') ?? USUAL, left = kv.get<number>('left') ?? 0, given = read(body);
    this.wakeFor('sweep', now + KEPT);
    let said: Said, wait = 0, letter: string | null = null;
    if ('said' in given) said = given.said;
    else {
      const [held] = key ? sql.exec<Held & Record<string, SqlStorageValue>>('SELECT id, print FROM letters WHERE key = ? AND at > ?', key, now - DAY) : [];
      const id = crypto.randomUUID(), to = [...given.letter.to, ...given.letter.cc, ...given.letter.bcc], what = decide({ manner, left, to, held, print, id });
      ({ said, wait } = what);
      if (what.keep) sql.exec('INSERT INTO letters (id, at, key, print, content, ends) VALUES (?, ?, ?, ?, ?, ?)', id, now, key, print, JSON.stringify(given.letter), now + KEPT);
      if (what.used && manner.times) { kv.put('left', left - 1); if (left <= 1) kv.delete('manner'); }
      letter = what.keep ? id : held?.id ?? null;
    }
    sql.exec('INSERT INTO calls (at, status, key, letter, ends) VALUES (?, ?, ?, ?, ?)', now, said.status, key, letter, now + KEPT);
    const today = sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM letters WHERE at > ?', now - DAY).one().n;
    return { said, wait, headers: headersOf(said, manner, today) };
  }

  /** The letters to one address, or all of them, the oldest first. */
  letters(office: string, address: string, since: number): LetterKept[] | Refusal {
    const no = this.bindTo(office); if (no) return no;
    return this.ctx.storage.sql.exec<Row>('SELECT id, at, key, content FROM letters WHERE at >= ? ORDER BY at, rowid', since).toArray()
      .map(({ content, ...row }) => ({ ...row, ...(JSON.parse(content) as Letter) }))
      .filter((l) => !address || [...l.to, ...l.cc, ...l.bcc].some((a) => bare(a) === bare(address)));
  }
  calls(office: string, since: number): CallKept[] | Refusal {
    return this.bindTo(office) ?? this.ctx.storage.sql.exec<CallKept & Record<string, SqlStorageValue>>('SELECT n, at, status, key, letter FROM calls WHERE at >= ? ORDER BY n', since).toArray();
  }
  behave(office: string, manner: Manner): Manner | Refusal {
    const no = this.bindTo(office); if (no) return no;
    const { kv } = this.ctx.storage;
    kv.put('manner', manner);
    kv.put('left', manner.times);
    return manner;
  }
}
