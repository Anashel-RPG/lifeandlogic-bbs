// follows: rule
// What an answer is made of: who receives it, its title, and the lines of the message that it answers.
import type { Addressee, PersonRef } from '../../src/shapes/base';
import { has } from './pick';

type Names = readonly Addressee[];
interface Copies { readonly to: Names; readonly cc: Names }
/** Who receives an answer. Nobody is named twice, and the person who answers a message of somebody else is left out. */
export function audienceOf(to: 'sender' | 'conference' | 'all', { from, to: first, cc }: Copies & { readonly from: PersonRef }, mine: string): Copies {
  const author: Names = from.id?.startsWith('p_') && from.id !== mine ? [{ kind: 'person', id: from.id, name: from.name }] : [],
    once = (all: Names, had: Names = []): Names => all.reduce<Names>((out, a) => (has(out, a) || has(had, a) ? out : [...out, a]), []);
  const others = (all: Names): Names => all.filter((a) => a.id !== mine), places = [...first, ...cc].filter((a) => a.kind === 'conference');
  if (to === 'sender') return { to: author, cc: [] };
  if (to === 'conference') return { to: once(places), cc: [] };
  const whole = once([...author, ...others(first)]);
  return { to: whole, cc: once(others(cc), whole) };
}
export const forwardTitle = (subject: string): string => (/^\s*fwd?:/i.test(subject) ? subject : `Fwd: ${subject}`);
/** A quote inside a quote takes one more mark, with no blank between them. */
export const quoted = (body: string): string => body.replace(/\r\n?/g, '\n').trimEnd().split('\n').map((line) => (line.startsWith('>') ? `>${line}` : line ? `> ${line}` : '>')).join('\n');
