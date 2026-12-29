// follows: proof
// Who the field of the guests proposes, what it says of a name that finds nobody, and what the author reads of the answers.
import { describe, expect, it } from 'vitest';
import { answersIn, guestsOf } from '../../workers/bbs/app/dates/guests';
import type { Answer, DateRow } from '../../workers/bbs/src/shapes/dates';
import type { Suggestion } from '../../workers/bbs/src/shapes/mail';

const one = (kind: Suggestion['kind'], id: string, name: string): Suggestion => ({ kind, id, name, hint: '' }), { only, words } = guestsOf({ id: 'p_zoe', name: 'Zoé Roy' });

describe('the field of the guests', () => {
  it('proposes people, and neither a conference nor the author', () => {
    const rows = [one('person', 'p_mara', 'Mara Chen'), one('conference', 'c-mara', 'Mara at sea'), one('person', 'p_zoe', 'Zoé Roy')];
    expect(rows.filter((r) => only?.(r)).map((r) => r.id)).toEqual(['p_mara']);
  });
  it('says that nobody has a name, and tells the author that their own needs no invitation', () => {
    expect(words?.nobody?.('Petra')).toBe('Nobody is listed as “Petra”. Check the name.');
    expect(words?.nobody?.('zoe roy')).toBe('You do not need an invitation to your own event. Remove your name.');
  });
});
describe('the answers at the top of the form', () => {
  const all = (...answers: Answer[]): DateRow['guests'] => answers.map((answer, i) => ({ who: { id: `p_${i}`, name: `Guest ${i + 1}` }, answer }));
  it('are one line: each guest by name, or how many gave each answer when the list is long', () => {
    expect(answersIn(all('no', 'waiting'), (who) => who.name)).toBe('Guest 1: declined · Guest 2: no answer yet');
    expect(answersIn(all('yes', 'yes', 'no', 'waiting', 'yes', 'maybe', 'waiting'), (who) => who.name)).toBe('accepted: 3 · maybe: 1 · declined: 1 · no answer yet: 2');
  });
});
