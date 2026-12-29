// follows: quiet, rule
// What a drawing asks for and what it leaves in its place, with no page: the next part of a long list, and a line whose words change one by one.

/** A part that did not come is asked for again when the person scrolls, this long after its answer. */
const SOON = 3_000;
/** The longest time that a read may take, its second try included. It counts when the list gives no promise. */
const SLOW = 25_000;
export interface End {
  /** The list was drawn: its length, and the name of its last row. */
  drawn(rows: number, last: string): void;
  /** Its end is in sight, or comes in sight. */
  near(): void;
}
/** What is drawn asks once for what comes after it. A list that became shorter, or that ends with another row, is another list: it asks anew. */
export function endOf(ask: () => unknown, now: () => number = () => performance.now()): End {
  let length = 0, shown = '', asked = '', free = 0;
  return {
    drawn(rows, last) { if (rows < length) asked = ''; length = rows; shown = rows ? `${rows} ${last}` : ''; },
    near() {
      if (!shown || (shown === asked && now() < free)) return;
      asked = shown;
      free = now() + SLOW;
      const answer = ask();
      if (answer instanceof Promise) void answer.finally(() => { free = now() + SOON; });
    },
  };
}

/** The parts of a line that is written again: the old one where nothing changed, so that the focus on it stays, and the new one elsewhere. */
export const stays = <T>(had: readonly T[], now: readonly T[], same: (a: T, b: T) => boolean): readonly T[] => now.map((one, i) => (i < had.length && same(had[i]!, one) ? had[i]! : one));
