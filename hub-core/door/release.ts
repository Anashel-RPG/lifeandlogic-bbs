// follows: release, door, rule
import type { Asked } from '#hub-core/door/list';
import { readRaw } from '#hub-core/door/input';
import { Refused } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import type { Fields } from '#hub-core/record/shapes';

/** The one header where an installed client says its release. */
export const RELEASE = 'x-client-release';

const WHOLE = /^[1-9]\d{0,2}$/;
const numberIn = (word: string | number | null | undefined): number => (WHOLE.test(String(word)) ? Number(word) : 1);

/**
 * The release this caller is served: what it says, up to the highest one that the setting opens. No word, or a word that is no number, is 1,
 * for the caller and for the setting. It never throws. A product whose clients already send another header names it.
 */
export const releaseOf = (request: Request, open: string | number | undefined, header: string = RELEASE): number =>
  Math.min(numberIn(request.headers.get(header)), numberIn(open));

/** What one release said on one action, turned into the shape that came just after it, and back. It names each field, and bears any value. */
export interface Old {
  readonly ask?: (sent: Fields) => Fields;
  /** An old release may have answered a bare list. */
  readonly answer?: (given: Fields) => object;
  /** The reasons of a refusal whose name has changed: the next name, then the one of this release. */
  readonly why?: Readonly<Record<string, string>>;
}

/** The old shapes of one action. The key is the last release that spoke the shape, so 2 also serves a client of 1 when nothing changed between them. */
export type Olds = Readonly<Record<number, Old>>;

const from = (olds: Olds, release: number): number[] => Object.keys(olds).map(Number).filter((n) => n >= release).sort((a, b) => a - b);

/** What a client of this release sent, in the newest shape. A field that it left out stays absent, even when a file on the way names it. */
export function toNewest(olds: Olds, release: number, sent: unknown): Fields {
  if (typeof sent !== 'object' || sent === null || Array.isArray(sent)) throw new Refused('BAD_REQUEST');
  try {
    const newest = from(olds, release).reduce((body, n) => olds[n]!.ask?.(body) ?? body, sent as Fields);
    return Object.fromEntries(Object.entries(newest).filter(([, value]) => value !== undefined));
  } catch (e) {
    failed('UNEXPECTED', e, { release });
    throw new Refused('BAD_REQUEST');
  }
}

/** The newest answer, in the shape of this release. */
export const toOld = (olds: Olds, release: number, given: object): object =>
  from(olds, release).reduceRight<object>((body, n) => olds[n]!.answer?.(body as Fields) ?? body, given);

export interface Action<Env> {
  readonly olds: Olds;
  /** The most bytes of JSON that this line reads. A line that only answers has none. */
  readonly most?: number;
  /** The one function of this action. It receives and gives the newest shape, whoever calls. */
  readonly run: (body: Fields, asked: Asked<Env>) => Promise<object>;
}

/** The `run` of a line whose shape has changed since a release that is still served. */
export function across<Env>({ olds, most, run }: Action<Env>): (asked: Asked<Env>) => Promise<Response> {
  const wrong = Object.keys(olds).find((n) => !WHOLE.test(n));
  if (wrong !== undefined) throw new Error(`« ${wrong} » is not a release`);
  return async (asked) => {
    const sent = most === undefined ? {} : await readRaw(asked.request, most);
    try {
      return Response.json(toOld(olds, asked.release, await run(toNewest(olds, asked.release, sent), asked)));
    } catch (e) {
      if (!(e instanceof Refused) || !e.why) throw e;
      throw new Refused(e.word, from(olds, asked.release).reduceRight((why, n) => olds[n]!.why?.[why] ?? why, e.why));
    }
  };
}
