// follows: proof
import { describe, expect, it } from 'vitest';
import { take, type Level } from '../../workers/bbs/src/bucket';

describe('the bucket', () => {
  it('lets a burst leave at once, then makes each one wait its turn, and forgets nothing', () => {
    let level: Level | null = null;
    const waits = Array.from({ length: 5 }, () => { const one = take(level, { burst: 3, seconds: 10 }, 1000); level = one.level; return one.wait; });
    expect(waits).toEqual([0, 0, 0, 10_000, 20_000]);
    expect(take(level, { burst: 3, seconds: 10 }, 1000 + 3_600_000).wait).toBe(0);
  });
});
