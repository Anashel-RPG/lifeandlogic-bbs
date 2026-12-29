// follows: rule, simple
// What the mail service answers, decided with no store and no clock. The shapes are those of its public reference.

/** In lost mode the office accepts the letter but answers with a delayed 504. Silent mode gives the same status without accepting the letter. */
export const MODES = ['ok', 'down', 'busy', 'full', 'refused', 'slow', 'silent', 'lost'] as const;
export type Mode = (typeof MODES)[number];
export interface Manner {
  readonly mode: Mode;
  /** How long « slow », « silent » and « lost » keep the caller waiting. */
  readonly seconds: number;
  /** For how many calls. 0: until another manner is given. */
  readonly times: number;
  /** For the letters to this address alone. Empty: for every letter. */
  readonly address: string;
  /** Whether each answer has the header `x-resend-daily-quota`, which only the free plan has. */
  readonly quota: boolean;
}
export const USUAL: Manner = { mode: 'ok', seconds: 0, times: 0, address: '', quota: false };

export interface Letter { readonly from: string; readonly to: readonly string[]; readonly cc: readonly string[]; readonly bcc: readonly string[]; readonly subject: string; readonly html: string;
  readonly text: string; readonly headers: Readonly<Record<string, string>>; readonly replyTo: readonly string[] }
export interface Said { readonly status: number; readonly body: Readonly<Record<string, string | number>> }

const list = (x: unknown): string[] => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]).map(String);
const text = (x: unknown): string => (typeof x === 'string' ? x : '');
/** Both « Alex <alex@example.test> » and « alex@example.test » identify the same recipient. */
export const bare = (address: string): string => (/<([^<>]+)>\s*$/.exec(address)?.[1] ?? address).trim().toLowerCase();
const no = (status: number, name: string, message: string): Said => ({ status, body: { statusCode: status, name, message } });

/** Reads the body of a call. What the mail service would refuse is refused here in its own form. */
export function read(body: string): { letter: Letter } | { said: Said } {
  let given: Record<string, unknown>;
  try { given = JSON.parse(body) as Record<string, unknown>; } catch { return { said: no(400, 'validation_error', 'The body is not JSON.') }; }
  if (typeof given !== 'object' || given === null || Array.isArray(given)) return { said: no(400, 'validation_error', 'The body is not an object.') };
  const letter: Letter = {
    from: text(given.from), to: list(given.to), cc: list(given.cc), bcc: list(given.bcc), subject: text(given.subject), html: text(given.html), text: text(given.text),
    replyTo: list(given.reply_to), headers: Object.fromEntries(Object.entries(typeof given.headers === 'object' && given.headers !== null ? given.headers : {}).map(([k, v]) => [k, String(v)])),
  };
  const missing = !letter.from ? 'from' : !letter.to.length ? 'to' : !letter.subject ? 'subject' : !letter.html && !letter.text ? 'html' : '';
  if (missing) return { said: no(422, 'missing_required_field', `Missing \`${missing}\` field.`) };
  const wrong = [letter.from, ...letter.to, ...letter.cc, ...letter.bcc].find((a) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bare(a)));
  if (wrong !== undefined || letter.to.length > 50) return { said: no(422, 'validation_error', 'Invalid address, or more than 50 recipients.') };
  return { letter };
}

export interface Held { readonly id: string; readonly print: string }
export interface Asked { readonly manner: Manner; readonly left: number; readonly to: readonly string[]; readonly held: Held | undefined; readonly print: string; readonly id: string }
/** `keep`: the letter leaves. `wait`: the seconds before the answer. `used`: this call spent one turn of the manner. */
export interface Decided { readonly keep: boolean; readonly wait: number; readonly said: Said; readonly used: boolean }

/** One call, with what the test asked for and what the same key sent before. */
export function decide({ manner, left, to, held, print, id }: Asked): Decided {
  const mine = manner.mode !== 'ok' && (!manner.times || left > 0) && (!manner.address || to.some((a) => bare(a) === bare(manner.address)));
  const mode = mine ? manner.mode : 'ok', wait = mode === 'slow' || mode === 'silent' || mode === 'lost' ? manner.seconds : 0;
  const stop = (status: number, name: string, message: string): Decided => ({ keep: false, wait, used: mine, said: no(status, name, message) });
  if (mode === 'down') return stop(503, 'service_unavailable', 'The mail service is down.');
  if (mode === 'busy') return stop(429, 'rate_limit_exceeded', 'Too many requests.');
  if (mode === 'full') return stop(429, 'daily_quota_exceeded', 'You have reached your daily email sending quota.');
  if (mode === 'refused') return stop(422, 'validation_error', 'The address is refused.');
  if (mode === 'silent') return stop(504, 'no_answer', 'No answer.');
  // The same key gives the same letter once. The same key with another letter is a fault of the caller.
  if (held && held.print !== print) return stop(409, 'invalid_idempotent_request', 'This idempotency key was used with another payload.');
  const said: Said = mode === 'lost' ? no(504, 'no_answer', 'No answer.') : { status: 200, body: { id: held?.id ?? id } };
  return { keep: !held, wait, said, used: mine };
}

/** The optional quota header counts letters from the last 24 hours. */
export const headersOf = (said: Said, manner: Manner, sent: number): Record<string, string> => ({
  'content-type': 'application/json', 'ratelimit-limit': '10', 'ratelimit-remaining': '9', 'ratelimit-reset': '1',
  ...(manner.quota ? { 'x-resend-daily-quota': String(sent) } : {}), ...(said.status === 429 ? { 'retry-after': '1' } : {}),
});
