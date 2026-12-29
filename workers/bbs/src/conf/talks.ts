// follows: owner, door, need
// The messages of a conference as discussions: the first message, its three newest answers and how many there are. And a message with what it answers.
// Everything is asked with the filter of the list, `found`, or with `read`: a reader finds here what they find there, and nothing more.
import { isRefusal, type Refusal } from '#hub-core/door/refusal';
import type { Num } from '../shapes/base';
import type { Above, Answers, Post, Proposals, Talk, Talks } from '../shapes/conf';
import { unaddressed } from '../veil';
import { bareTitle, begins, folded, titleKey } from './letters';
import { ConferencePosts } from './posts';
import { goneIn, LISTED, postOf, rowOf, seenBy, type Row } from './rows';
import type { TalkAsks } from './rules';

/** `TEXT`: the characters of one answer of `above`. The nearest message always comes, whatever its length. */
const TALKS = 30, LAST = 3, NEWEST = 50, OLDER = 20, ABOVE = 10, NAMED = 6, TEXT = 400_000;
type Count = Record<'n', number>;

export abstract class ConferenceTalks extends ConferencePosts {
  /**
   * The discussions, by the newest message that this reader finds in each one. An answer that they do not see never moves a discussion.
   * `next` is the number of the newest message of the last discussion that the page holds.
   */
  talks(id: string, who: Num | null, { down = true, next, folder }: TalkAsks, staff = false): Talks | Refusal {
    const no = this.may(id, who, 'list', staff); if (isRefusal(no)) return no;
    const can = this.can(who, staff), { v, last, top } = this.now, { where, held } = this.found(who, staff, can, folder), seen = where.join(' AND ');
    // The newest message of a discussion is the one with no later one. Left alone, SQLite sorts the whole conference for one page. In a folder, only the messages of that folder are read.
    const by = folder ? 'INDEXED BY posts_folder' : 'NOT INDEXED';
    const heads = this.sql.exec<{ thread: number; n: number }>(
      `SELECT p.thread, p.n FROM posts AS p ${by} WHERE ${seen}${next === undefined ? '' : ` AND n ${down ? '<' : '>'} ?`}
        AND NOT EXISTS (SELECT 1 FROM posts AS q INDEXED BY posts_thread WHERE q.thread = p.thread AND q.n > p.n AND ${seen}) ORDER BY p.n ${down ? 'DESC' : 'ASC'} LIMIT ?`,
      ...held, ...(next === undefined ? [] : [next]), ...held, TALKS + 1).toArray(), page = heads.slice(0, TALKS), more = heads.length > TALKS;
    const inside = `FROM posts INDEXED BY posts_thread WHERE thread = ? AND ${seen}`;
    const rows = page.map(({ thread }): Talk => {
      const [topic, ...answers] = [
        ...this.sql.exec<Row>(`SELECT ${LISTED} ${inside} ORDER BY n LIMIT 1`, thread, ...held),
        ...this.sql.exec<Row>(`SELECT ${LISTED} ${inside} ORDER BY n DESC LIMIT ?`, thread, ...held, LAST),
      ].map((row) => rowOf(row, seenBy(row, who, can)));
      const newest = this.sql.exec<Count>(`SELECT n ${inside} ORDER BY n DESC LIMIT ?`, thread, ...held, NEWEST).toArray().map(({ n }) => n);
      return {
        topic: topic!, last: answers.filter(({ n }) => n !== topic!.n), newest: newest.filter((n) => n !== topic!.n),
        answers: this.sql.exec<Count>(`SELECT COUNT(*) AS n ${inside}`, thread, ...held).one().n - 1,
      };
    });
    return { v, last, rows, more, next: more ? String(page.at(-1)!.n) : null, ...(next === undefined && { gone: goneIn(this.sql, top) }) };
  }
  /**
   * The people and the discussions that these letters name, by the beginning of a word of a name or of a title: the most recent first, each with how many messages it has here.
   * Only a live message counts, so nothing that is closed is found by trying letters. For a visitor, an address in a name or in a title is not there.
   */
  proposals(id: string, who: Num | null, letters: string, folder?: string, staff = false): Proposals | Refusal {
    const no = this.may(id, who, 'list', staff); if (isRefusal(no)) return no;
    const { where, held } = this.found(who, staff, this.can(who, staff), folder), seen = [...where, "state = 'live'"].join(' AND ');
    const fits = (text: string, fold: (text: string) => string): boolean => begins(fold(who === null ? unaddressed(text) : text), letters);
    const people = letters ? this.#newest<Num>('fold', 'who', 'name', letters, seen, held, (name) => fits(name, folded)) : [];
    const subjects = letters ? this.#newest<number>('key', 'thread', 'subject', letters, seen, held, (subject) => fits(subject, titleKey)) : [];
    // Without its name here, SQLite takes the index of the states, and reads the whole conference for each count.
    const count = (column: 'who' | 'thread', one: Num | number): number =>
      this.sql.exec<Count>(`SELECT COUNT(*) AS n FROM posts INDEXED BY posts_${column} WHERE ${column} = ? AND ${seen}`, one, ...held).one().n;
    return {
      people: people.map(([one, name]) => ({ who: { id: one, name }, count: count('who', one) })),
      subjects: subjects.map(([thread, subject]) => ({ thread, subject: bareTitle(subject), count: count('thread', thread) })),
    };
  }
  /** The people, or the discussions, that have these letters, by their newest message. One index is looked through, then only the rows of what it finds. */
  #newest<K extends Num | number>(
    column: 'fold' | 'key', one: 'who' | 'thread', text: 'name' | 'subject', letters: string, seen: string, held: readonly SqlStorageValue[], fits: (text: string) => boolean,
  ): (readonly [K, string])[] {
    const found = new Map<K, { readonly text: string; readonly top: number }>(), index = `posts INDEXED BY posts_${column}`;
    for (const { same, top } of this.sql.exec<{ same: string; top: number }>(
      `SELECT ${column} AS same, MAX(n) AS top FROM ${index} WHERE instr(${column}, ?) GROUP BY ${column} ORDER BY top DESC`, letters)) {
      // Whatever comes now is older than these.
      if ([...found.values()].filter((had) => had.top > top).length >= NAMED) break;
      for (const row of this.sql.exec<{ one: K; text: string; top: number }>(
        `SELECT ${one} AS one, ${text} AS text, MAX(n) AS top FROM ${index} WHERE ${column} = ? AND ${one} <> '' AND ${seen} GROUP BY ${one}`, same, ...held))
        if (fits(row.text) && row.top > (found.get(row.one)?.top ?? 0)) found.set(row.one, row);
    }
    return [...found].sort((a, b) => b[1].top - a[1].top).slice(0, NAMED).map(([id, had]) => [id, had.text] as const);
  }
  /** The answers of one discussion written before that one, the newest first. The message that stands at the head of the discussion is not an answer. */
  answers(id: string, who: Num | null, thread: number, before: number, folder?: string, staff = false): Answers | Refusal {
    const no = this.may(id, who, 'list', staff); if (isRefusal(no)) return no;
    const can = this.can(who, staff), { where, held } = this.found(who, staff, can, folder), inside = `FROM posts INDEXED BY posts_thread WHERE thread = ? AND ${where.join(' AND ')}`;
    const [head] = this.sql.exec<Count>(`SELECT n ${inside} ORDER BY n LIMIT 1`, thread, ...held).toArray();
    const rows = head ? this.sql.exec<Row>(`SELECT ${LISTED} ${inside} AND n < ? AND n > ? ORDER BY n DESC LIMIT ?`, thread, ...held, before, head.n, OLDER + 1).toArray() : [];
    return { rows: rows.slice(0, OLDER).map((row) => rowOf(row, seenBy(row, who, can))), more: rows.length > OLDER };
  }
  /** A message with what it answers, the nearest first. Each one is given with its own right: one that stays closed to this reader is passed over. Marks nothing as read. */
  above(id: string, who: Num | null, n: number, staff = false): Above | Refusal {
    const post = this.read(id, who, n, staff); if (isRefusal(post)) return post;
    const can = this.can(who, staff), above: Post[] = [];
    let room = TEXT;
    // An answer is always younger than what it answers, so the climb ends.
    for (const row of this.sql.exec<Row>(`WITH RECURSIVE up (at, parent) AS (SELECT n, parent FROM posts WHERE n = ? UNION ALL SELECT p.n, p.parent FROM up CROSS JOIN posts AS p ON p.n = up.parent)
      SELECT posts.* FROM up CROSS JOIN posts ON posts.n = up.at WHERE up.at <> ?`, n, n)) {
      const shows = seenBy(row, who, can);
      if (shows === 'nothing' || shows === 'title') continue;
      const one = postOf(id, row, shows, can.download);
      room -= one.body.length;
      if (above.length === ABOVE || (above.length && room < 0)) return { post, above, more: true };
      above.push(one);
    }
    return { post, above, more: false };
  }
}
