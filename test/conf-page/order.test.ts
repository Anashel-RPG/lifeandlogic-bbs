// follows: rule, proof
// The way through a discussion, and who may do what to a message.
import { describe, expect, it } from 'vitest';
import type { PostRow, RightRow } from '../../workers/bbs/src/shapes/conf';
import { ROLES, type Role } from '../../workers/bbs/src/shapes/base';
import { canOf as canOfBoard } from '../../workers/bbs/src/conf/rules';
import { answers, approves, canOf, opens, pause, removes, restores, runsAlone, staysClosed, stepIn, undoes, whyClosed } from '../../workers/bbs/app/conf/order';
import { LIST, POST } from '../../workers/bbs/app/conf/words';

const ANNA = 'p_anna', MARA = 'p_mara';
const row = (n: number, more: Partial<PostRow> = {}): PostRow => ({ n, from: { id: MARA, name: 'Mara' }, subject: `Message ${n}`, at: n, size: 100, files: 0, state: 'live', thread: n,
  parent: null, depth: 0, ...more });
const who = (role: (typeof ROLES)[number], id: string | null = ANNA) => ({ id, can: canOf(role) });
/** Two discussions: 1 has the answers 2 and 4, and 5 answers 2. 3 stands alone, with the same title. */
const rows = [row(1, { subject: 'Tide' }), row(2, { thread: 1, parent: 1, depth: 1 }), row(3, { subject: 'Tide' }), row(4, { thread: 1, parent: 1, depth: 1 }),
  row(5, { thread: 1, parent: 2, depth: 2 })];

describe('Next and Previous in Thread', () => {
  it('goes through the discussion as it was written', () => {
    const way = [1]; for (let n = stepIn(rows, 1, 1, who('reader')); n !== null; n = stepIn([...rows].reverse(), n, 1, who('reader'))) way.push(n);
    expect(way).toEqual([1, 2, 4, 5]);
    expect(stepIn(rows, 5, -1, who('reader'))).toBe(4); expect(stepIn(rows, 9, 1, who('reader'))).toBeNull();
  });
  it('never enters another discussion, even with the same title', () => { expect(stepIn(rows, 5, 1, who('reader'))).toBeNull(); expect(stepIn(rows, 3, -1, who('reader'))).toBeNull();
    expect(stepIn(rows, 3, 1, who('reader'))).toBeNull(); });
  it('passes what does not open', () => {
    const some = rows.map((r) => (r.n === 2 ? { ...r, state: 'pending' as const, size: 0 } : r));
    expect(stepIn(some, 1, 1, who('reader'))).toBe(4);
    expect(stepIn(some, 1, 1, who('approver'))).toBe(2);
  });
});

describe('who may do what', () => {
  it('gives each role what the board gives it', () => { for (const role of ROLES) expect(canOf(role)).toEqual(canOfBoard(role)); });
  it('opens what waits for its author and for who approves', () => {
    const waits = row(1, { state: 'pending' });
    expect([opens(waits, who('contributor')), opens(waits, who('contributor', MARA)), opens(waits, who('approver')), opens(waits, who('reader', null))]).toEqual([false, true, true, false]);
  });
  it('opens a removed or a folded message only when the board gave its text', () => {
    for (const state of ['removed', 'folded'] as const) { expect(opens(row(1, { state, size: 0 }), who('controller'))).toBe(false); expect(opens(row(1, { state }), who('moderator'))).toBe(true); }
  });
  it('says why a message stays closed, and sends nobody who may read to a controller', () => {
    const shut = (state: PostRow['state'], role: (typeof ROLES)[number]) => whyClosed(row(1, { state, size: 0 }), who(role));
    expect([shut('folded', 'reader'), shut('folded', 'controller'), shut('folded', 'browser'), shut('live', 'browser')]).toEqual([POST.reported, POST.reported, LIST.closed, LIST.closed]);
    expect([shut('pending', 'reader'), shut('removed', 'reader'), shut('live', 'reader'), whyClosed(row(1, { state: 'folded' }), who('moderator'))]).toEqual([LIST.waits, LIST.gone, null, null]);
  });
  it('puts back only what still has its text, and only for a moderator', () => {
    expect([restores(row(1, { state: 'removed' }), who('moderator')), restores(row(1, { state: 'removed', size: 0 }), who('moderator')), restores(row(1, { state: 'removed' }), who('approver')),
      restores(row(1), who('moderator'))]).toEqual([true, false, false, false]);
    expect([restores(row(1, { state: 'removed' }), who('contributor', MARA)), restores(row(1, { state: 'removed' }), who('reader', MARA))]).toEqual([true, false]);
  });
  it('lets an author take their own message away, and nobody approve what does not wait', () => {
    expect([removes(row(1), who('contributor')), removes(row(1), who('contributor', MARA)), removes(row(1), who('moderator')),
      removes(row(1, { state: 'removed' }), who('moderator'))]).toEqual([false, true, true, false]);
    expect([approves(row(1), who('controller')), approves(row(1, { state: 'pending' }), who('approver')), approves(row(1, { state: 'pending' }), who('contributor', MARA))]).toEqual([false, true,
      false]);
  });
  it('answers the conference with the right to post, and the author while they are here', () => {
    expect([answers(row(1), who('reader'), 'conference'), answers(row(1), who('reader'), 'sender'), answers(row(1), who('reader'), 'all'),
      answers(row(1), who('contributor'), 'all')]).toEqual([false, true, false, true]);
    expect(answers(row(1, { from: { id: null, name: '' } }), who('controller'), 'sender')).toBe(false);
  });
  it('lets the one who removed a message put it back', () => {
    const his = row(1, { state: 'removed' }), own = row(1, { state: 'removed', from: { id: ANNA, name: 'Anna' } });
    expect([undoes({ ...his, why: 'Said twice.' }, who('moderator')), undoes(his, who('moderator')), undoes({ ...his, why: 'Said twice.' }, who('contributor'))]).toEqual([true, false, false]);
    expect([undoes(own, who('contributor')), undoes({ ...own, why: 'Said twice.' }, who('contributor')), undoes({ ...own, size: 0 }, who('contributor'))]).toEqual([true, false, false]);
  });
  it('waits a short moment after a word that everybody hears, and none after an act of this person', () => {
    expect([pause(-Infinity, 5_000, 0), pause(-Infinity, 5_000, 0.5), pause(-Infinity, 5_000, 1)]).toEqual([0, 250, 500]);
    expect([pause(4_500, 5_000, 1), pause(3_000, 5_000, 1)]).toEqual([0, 500]);
  });
  it('waits longer when more people hear the word, and never more than 20 seconds', () => {
    expect([pause(-Infinity, 5_000, 1, 100), pause(-Infinity, 5_000, 1, 10_000), pause(-Infinity, 5_000, 0.5, 10_000), pause(-Infinity, 5_000, 1, 900_000)]).toEqual([500, 2_000, 1_000, 20_000]);
    expect(pause(4_500, 5_000, 1, 900_000)).toBe(0);
  });
  it('keeps the last controller, and lets one of two leave', () => {
    const by = (id: string, role: Role): RightRow => ({ who: { id, name: '' }, role, at: 0 });
    expect(runsAlone([by(ANNA, 'controller'), by(MARA, 'moderator')], ANNA)).toBe(true);
    expect([runsAlone([by(ANNA, 'controller'), by(MARA, 'controller')], ANNA), runsAlone([by(MARA, 'controller'), by(ANNA, 'reader')], ANNA), runsAlone([], ANNA),
      runsAlone([by(ANNA, 'controller')], null)]).toEqual([false, false, false, false]);
  });
  it('answers nothing for a visitor, nor on what is not live', () => {
    for (const to of ['sender', 'conference', 'all', 'forward'] as const) { expect(answers(row(1), who('controller', null), to)).toBe(false);
      expect(answers(row(1, { state: 'pending' }), who('controller'), to)).toBe(false); }
  });
  it('says that a conference inside a private one stays private, and only then', () => {
    const [shut, open] = [{ hidden: true }, { hidden: false }];
    expect([staysClosed(open, shut), staysClosed(open, open), staysClosed({ name: 'Pier' }, shut), staysClosed(shut, shut)]).toEqual([true, false, false, false]);
  });
});
