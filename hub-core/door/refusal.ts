// follows: quiet, door
import { failed, note, number } from '#hub-core/log';
import { Closed } from '#hub-core/vault/ring';

/** The only words that leave, each with its status. */
export const WORDS = { BAD_REQUEST: 400, SIGN_IN: 401, CLOSED: 403, NOT_FOUND: 404, CHANGED: 409, TOO_LARGE: 413, WAIT: 429, TRY_AGAIN: 503 } as const;
export type Word = keyof typeof WORDS;
const known = (word: string): word is Word => Object.hasOwn(WORDS, word);

// « why » is a key such as « title_missing ». A sentence does not pass, so the text of an exception cannot leave through it.
const KEY = /^[\w.:-]{1,40}$/;

/** How the code of a Worker refuses. `why` is one key of the route's closed list, and only a signed-in person receives it. */
export class Refused extends Error {
  override readonly name = 'Refused';
  readonly word: Word;
  readonly why: string | undefined;
  constructor(word: Word, why?: string) {
    super(word);
    this.word = known(word) ? word : 'TRY_AGAIN';
    this.why = why && KEY.test(why) ? why : undefined;
  }
}

/** How an object or another Worker refuses: a value, because the class of an error is lost between them. */
export interface Refusal { readonly refused: Word; readonly why?: string }
export const refuse = (refused: Word, why?: string): Refusal => (why ? { refused, why } : { refused });
export const isRefusal = (answer: unknown): answer is Refusal => typeof answer === 'object' && answer !== null && 'refused' in answer && typeof answer.refused === 'string';

/** Gives the answer of an object, or throws its refusal at the door. A word we do not know is « try again ». */
export function unwrap<T>(answer: T): Exclude<T, Refusal> {
  if (isRefusal(answer)) {
    if (!known(answer.refused)) failed('UNEXPECTED', null, { kind: 'unknown_word' }); // the caller cannot say which word it was, so our log says that there was one
    throw new Refused(answer.refused, answer.why);
  }
  return answer as Exclude<T, Refusal>;
}

/** All that a caller learns of a failure. */
export interface Told { readonly error: Word; readonly why?: string; readonly number?: string }

/**
 * Turns any failure into what may leave, and writes the rest in our log. exit() makes an answer of it.
 * A stream that has begun sends it as its last event, and a live line as a message.
 */
export function tell(error: unknown, signedIn = false): Told {
  if (!(error instanceof Refused)) {
    const code = error instanceof Closed ? 'SECRET_MISSING' : 'UNEXPECTED';
    note({ word: 'TRY_AGAIN', code });
    return { error: 'TRY_AGAIN', number: failed(code, error) };
  }
  const { word, why } = error;
  note({ word, why });
  if (word === 'TRY_AGAIN') return { error: word, number: number() };
  // « It is not yours » would be a reason. What is not found has none, for anybody.
  return signedIn && why && word !== 'NOT_FOUND' ? { error: word, why } : { error: word };
}

/** The one catch of a Worker. What is not a Refused is « try again », with the number that finds it in our log. */
export function exit(error: unknown, signedIn = false): Response {
  const told = tell(error, signedIn), later = told.error === 'WAIT' || told.error === 'TRY_AGAIN';
  return Response.json(told, { status: WORDS[told.error], headers: later ? { 'retry-after': '30' } : {} });
}

const ALWAYS = {
  'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000', 'x-content-type-options': 'nosniff',
};

/** The headers that every answer has. A page that set its own keeps them, and the opening of a WebSocket passes untouched. */
export function leave(answer: Response): Response {
  if (answer.status === 101 || answer.webSocket) return answer;
  const out = new Response(answer.body, answer);
  for (const [name, value] of Object.entries(ALWAYS)) if (!out.headers.has(name)) out.headers.set(name, value);
  return out;
}
