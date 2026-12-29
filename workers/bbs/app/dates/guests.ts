// follows: rule
// The guests of an event. Their field is the one of To and Cc: a name leaves it at Enter and waits as a label, and a part of a name invites nobody.
import type { PersonRef } from '../../src/shapes/base';
import type { DateRow } from '../../src/shapes/dates';
import type { Own } from '../mail/names';
import { meant } from '../mail/pick';
import { ANSWERED, W } from './words';

/** What the guests answered, on one line at the top of the author's form. A long list gives how many gave each answer, so that the form stays in sight. */
export function answersIn(guests: DateRow['guests'], nameOf: (who: PersonRef) => string, pair: (label: string, value: string | number) => string = (label, value) => `${label}: ${value}`): string {
  if (guests.length <= 6) return guests.map((g) => pair(nameOf(g.who), ANSWERED[g.answer])).join(' · ');
  return (['yes', 'maybe', 'no', 'waiting'] as const).map((answer) => [ANSWERED[answer], guests.filter((g) => g.answer === answer).length] as const)
    .filter(([, n]) => n).map(([words, n]) => pair(words, n)).join(' · ');
}
/** What that field has of its own here. A guest is a person, and never the author, who has the event already. */
export function guestsOf(author: PersonRef): Own {
  const mine = { kind: 'person', id: author.id ?? '', name: author.name } as const;
  return {
    only: ({ kind, id }) => kind === 'person' && id !== author.id,
    hint: W.guestsHint,
    words: { found: () => W.people, several: W.several, nobody: (typed) => ('one' in meant(typed, [mine]) ? W.yourself : W.nobody(typed)) },
  };
}
