// follows: simple, ceiling
// One page of the copy of an account ends by its size as well as by its number: a hundred long letters at once would pass the memory of an object.

/** The characters of one page. A character takes two bytes, and the maker of the copy writes each page twice. */
export const TEXT = 1_000_000;
/** Reads rows until the page is full. The rows are given as a cursor, so those that do not fit are never in memory. A row that is longer than a page is one page. */
export function pageOf<T>(rows: Iterable<T>, most: number, weigh: (row: T) => number): { readonly rows: T[]; readonly more: boolean } {
  const page: T[] = [];
  let size = 0;
  for (const row of rows) {
    size += weigh(row);
    if (page.length === most || (page.length && size > TEXT)) return { rows: page, more: true };
    page.push(row);
  }
  return { rows: page, more: false };
}
