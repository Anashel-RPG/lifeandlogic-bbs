// follows: quiet, rule
// The sentence of each refusal. The service gives a word and sometimes a reason, and never a sentence.
import { Trouble } from '#hub-core/page/request';
import { REASONS, WORDS } from './sayings';

const dataOf = (t: Trouble): { why?: unknown; error?: unknown } => (typeof t.data === 'object' && t.data !== null ? t.data : {});
export function whyOf(error: unknown): string {
  const why = error instanceof Trouble ? dataOf(error).why : '';
  return typeof why === 'string' ? why : '';
}

/** A 403 that does not hold our word was written by somebody in front of us, such as the zone's firewall: nothing arrived. */
export function read(t: Trouble): Trouble {
  if (t.status !== 403 || typeof dataOf(t).error === 'string') return t;
  return new Trouble('refused', 'NOT_SENT', { status: 403 });
}

export function wordsFor(error: unknown, own: Readonly<Partial<Record<string, string>>> = {}): string {
  const last = WORDS.TRY_AGAIN!;
  if (!(error instanceof Trouble)) return own.TRY_AGAIN ?? last;
  const why = whyOf(error), has = (table: Readonly<Partial<Record<string, string>>>, key: string) => (Object.hasOwn(table, key) ? table[key] : undefined);
  return has(own, why) ?? has(own, error.code) ?? has(REASONS, why) ?? has(WORDS, error.code) ?? own.TRY_AGAIN ?? last;
}
