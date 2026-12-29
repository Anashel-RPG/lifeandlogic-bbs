// follows: shared, quiet
// The words of a line between a page and an object, and the codes that close it. Both sides read this one file, and it knows neither a browser nor Cloudflare.

/** « notAllowed »: the right has ended, or the session. « elsewhere »: the same person opened the line somewhere else. « ended »: the thing itself is over. */
export const CLOSED = { notAllowed: 4401, elsewhere: 4409, ended: 4410 } as const;
export type Closing = keyof typeof CLOSED;
/** The reason behind a code, or null for a line that only fell: every other code, 1006 included. */
export const closingOf = (code: unknown): Closing | null => (Object.keys(CLOSED) as Closing[]).find((why) => CLOSED[why] === code) ?? null;

/** The page's sign of life, and the answer that the platform gives while the object sleeps. */
export const HERE = 'here', OK = 'ok';

/** What the object says after a change: « ask 42 ». A page of an earlier release knows only the bare word « ask ». */
export const askFor = (number: number | null): string => (number === null ? 'ask' : `ask ${number}`);
/** Reads it. Null: the message is something else. A null number: the bare word. */
export function askOf(text: unknown): { readonly number: number | null } | null {
  const said = typeof text === 'string' ? /^ask(?: (\d{1,15}))?$/.exec(text) : null;
  return said && { number: said[1] === undefined ? null : Number(said[1]) };
}
