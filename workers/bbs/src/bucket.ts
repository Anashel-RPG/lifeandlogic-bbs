// follows: rule, ceiling
// The bucket refills over time. It calculates a delay for the caller, which decides when to send or retry.
import type { Bucket } from './limits';

/** What is left in the bucket, and when that was counted. */
export interface Level { readonly left: number; readonly at: number }
/** Save the new balance even if it is negative so later requests wait their turn. The delay is in milliseconds. Zero means send now. */
export function take(level: Level | null, { burst, seconds }: Bucket, now: number): { readonly level: Level; readonly wait: number } {
  const one = seconds * 1000, full = level ? Math.min(burst, level.left + Math.max(0, now - level.at) / one) : burst, left = full - 1;
  return { level: { left, at: now }, wait: left >= 0 ? 0 : Math.ceil(-left * one) };
}
