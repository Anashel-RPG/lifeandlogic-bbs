// follows: proof, quiet, rule
import { describe, expect, it } from 'vitest';
import { endOf, stays } from '../../workers/bbs/app/kit/drawn';

/** A list with a clock that the test moves. `asked`: how many times it asked for its next part. */
function list(answer?: () => Promise<void>) {
  let now = 0, asked = 0;
  return { end: endOf(() => { asked++; return answer?.(); }, () => now), later: (ms: number) => { now += ms; }, asked: () => asked };
}

describe('the next part of a long list', () => {
  it('is asked for once by what is drawn, however often its end is seen', () => {
    const { end, asked } = list(), counts: number[] = [];
    end.near(); counts.push(asked()); // nothing is drawn yet
    end.drawn(20, 'a'); end.near(); end.near(); counts.push(asked());
    end.drawn(20, 'a'); end.near(); counts.push(asked()); // drawn again, and it is the same list
    end.drawn(40, 'b'); end.near(); counts.push(asked());
    expect(counts).toEqual([0, 1, 1, 2]);
  });
  it('is asked for again by a list that went back to its first page, or that was sorted', () => {
    const { end, asked } = list(), counts: number[] = [];
    end.drawn(20, 'a'); end.near(); counts.push(asked());
    end.drawn(40, 'b'); end.drawn(20, 'a'); end.near(); counts.push(asked());
    end.drawn(20, 'z'); end.near(); counts.push(asked());
    expect(counts).toEqual([1, 2, 3]);
  });
  it('that did not come is asked for again when the person scrolls, three seconds after its answer', async () => {
    let answered = () => {};
    const { end, later, asked } = list(() => new Promise<void>((done) => { answered = done; })), counts: number[] = [];
    end.drawn(20, 'a'); end.near(); later(20_000); end.near(); counts.push(asked()); // the first one is still on its way
    answered(); await new Promise((done) => setTimeout(done));
    later(2_999); end.near(); counts.push(asked());
    later(1); end.near(); counts.push(asked());
    expect(counts).toEqual([1, 1, 2]);
  });
  it('of a list that gives no promise is asked for again after the longest time of a read', () => {
    const { end, later, asked } = list(), counts: number[] = [];
    end.drawn(20, 'a'); end.near(); later(24_999); end.near(); counts.push(asked());
    later(1); end.near(); counts.push(asked());
    expect(counts).toEqual([1, 2]);
  });
});

describe('a line that is written again', () => {
  it('keeps the parts that did not change, so that the focus stays on them', () => {
    const part = (text: string) => ({ text }), had = [part('Anna Wells'), part('12 here')], now = [part('Anna Wells'), part('13 here'), part('2 unread')];
    const kept = stays(had, now, (a, b) => a.text === b.text);
    expect([kept[0] === had[0], kept[1] === now[1], kept[2] === now[2], kept.length]).toEqual([true, true, true, 3]);
  });
});
