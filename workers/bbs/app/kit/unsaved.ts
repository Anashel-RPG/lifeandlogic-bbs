// follows: rule, quiet
// Whether something was typed in a window and is not saved, and the one question before it is lost. No page here: `unsaved` in ask.ts reads the fields and asks the person.

/** The fields of a window, written to be compared. The spaces around a text count for nothing. `more`: what was chosen outside the fields. */
export const printOf = (fields: Readonly<Record<string, string | boolean>>, more = ''): string =>
  JSON.stringify([Object.entries(fields).map(([name, said]) => [name, typeof said === 'string' ? said.trim() : said]), more]);

export interface Guard {
  /** The fields do not say what they said first, and it is not saved. */
  changed(): boolean;
  /** True: the window may close. Two calls at the same moment make one question. */
  leaving(): Promise<boolean>;
  /** Nothing is left to save here. */
  done(): void;
}
export function guardOf(read: () => string, sure: () => Promise<boolean>): Guard {
  const first = read();
  let over = false, asked: Promise<boolean> | null = null;
  const changed = (): boolean => !over && read() !== first;
  return { changed, leaving: () => (changed() ? (asked ??= sure().finally(() => { asked = null; })) : Promise.resolve(true)), done() { over = true; } };
}
