// follows: rule, simple
// The words of somebody who left, found in the quotes of those who answered. No store, no clock, no network.

/**
 * An entry `quotes:<member>:<post>`, kept while an erase goes through one discussion: what the person who left wrote there, and the last post that was looked at.
 * It leaves with the last page of the discussion.
 */
export interface Quoted { readonly thread: number; readonly after: number; readonly said: readonly { readonly n: number; readonly lines: readonly string[] }[] }
/** What the page draws as a quote: the marks at the head of a line, at any depth. */
const MARKS = /^(?:>\s?)+/, CUT = /^(?:…|\.{3}) ?| ?(?:…|\.{3})$/g, LETTER = /[\p{L}\p{N}]/u;
/** What takes the place of the words that left. */
export const LEFT = '> …';
/** From this length, a piece of a line is somebody's words wherever it is cut. A shorter one has to be whole words. */
const LONG = 12;

/** One form for a line, whatever its spaces and wherever a quote was cut. */
const plain = (line: string): string => line.replace(/\s+/g, ' ').trim().replace(CUT, '');
/** What the author of a post wrote. The lines that they quote are somebody else's. */
export const ownLines = (body: string): readonly string[] => body.split('\n').filter((line) => !MARKS.test(line)).map(plain).filter(Boolean);
export const quotes = (body: string): boolean => /^>/m.test(body);

/** How close a quoted line is to what somebody wrote. 3: one of their lines. 2: a part of them, or several that were joined. 1: one of them with something added to it. 0: not theirs. */
export type Holds = (line: string) => number;
/** The closest one wins: a whole line of one person can be a part of a longer line of somebody else. */
export function holding(lines: readonly string[]): Holds {
  const whole = new Set(lines), text = lines.join(' '), long = [...whole].filter((l) => l.length >= LONG);
  return (line) => {
    if (whole.has(line)) return 3;
    if (line.length >= LONG) return text.includes(line) ? 2 : Number(long.some((l) => l.length < line.length && line.includes(l)));
    for (let at = text.indexOf(line); at >= 0; at = text.indexOf(line, at + 1)) {
      if (!LETTER.test(text[at - 1] ?? ' ') && !LETTER.test(text[at + line.length] ?? ' ')) return 2;
    }
    return 0;
  };
}

/** The post without the quoted lines that `gone` finds: one « > … » for each run of them. Every other line stays as it was written. Null: nothing to change. */
export function unquoted(body: string, gone: (line: string) => boolean): string | null {
  const out: string[] = [], known = new Map<string, boolean>();
  // `held`: the empty lines of a quote, which leave when the words on both sides of them leave.
  let run = false, held: string[] = [], changed = false;
  for (const line of body.split('\n')) {
    const marks = MARKS.exec(line)?.[0], text = marks === undefined ? '' : plain(line.slice(marks.length));
    if (marks !== undefined && !text) { (run ? held : out).push(line); continue; }
    let leaves = false;
    if (text) { leaves = known.get(text) ?? gone(text); known.set(text, leaves); }
    if (leaves) { if (!run && out.at(-1) !== LEFT) out.push(LEFT); changed = true; } else out.push(...held, line);
    held = []; run = leaves;
  }
  return changed ? [...out, ...held].join('\n') : null;
}
