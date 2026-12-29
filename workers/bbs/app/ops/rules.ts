// follows: rule, simple
// What decides, with no page: what a report is about, which decisions a case still takes, and when the same act is sent again under the same name.
import type { Num, Target } from '../../src/shapes/base';
import type { Case, SealedFacts, Verdict, Waiting } from '../../src/shapes/ops';

/** As in the kit, whose shapes know the page: this file knows none. */
type Given = Readonly<Record<string, string>>;
interface Where { readonly kind: string; readonly given: Given; readonly chosen: readonly string[] }
const NUMBER = /^[1-9]\d{0,8}$/;
const post = (conference = '', n = ''): Given | null => (conference && NUMBER.test(n) ? { kind: 'post', conference, post: n } : null);

/** The message, letter or profile that a window shows. */
function shown({ kind, given }: Where): Given | null {
  const id = given['id'] ?? '';
  if (kind === 'post') return post(id, given['n']);
  if (!id) return null;
  return kind === 'read' ? { kind: 'letter', letter: id } : kind === 'person' ? { kind: 'profile', person: id } : null;
}
/** What Report is about, from where the person is: the one row that is chosen, then what the window shows. Null: there is nothing here to report. */
export function pointed(at: Where, mine: string): Given | null {
  if (at.chosen.length > 1) return null;
  const [kind, id = '', n = ''] = (at.chosen[0] ?? '').split(':'), window = shown(at);
  let found: Given | null;
  if (!kind || !id) found = window;
  else if (kind === 'post') found = post(id, n);
  else if (kind === 'letter') found = { kind: 'letter', letter: id };
  else if (kind === 'line') found = NUMBER.test(n) ? { kind: 'line', room: id, line: n } : null;
  else if (kind === 'person') found = { kind: 'profile', person: id };
  // A file is reported in the message where it hangs.
  else if (kind === 'file') found = window && window['kind'] !== 'profile' ? { ...window, kind: 'file', file: id } : null;
  else found = null;
  return found?.['kind'] === 'profile' && found['person'] === mine ? null : found;
}
/** The same thing as the board wants it. What a window keeps is text only, and an address can be written by anybody. */
export function targetOf(given: Given): Target | null {
  const { kind, conference = '', post: n = '', letter = '', room = '', line = '', person = '', file = '' } = given;
  const inPost = conference !== '' && NUMBER.test(n) ? { conference, n: Number(n) } : null;
  if (kind === 'post') return inPost && { kind, ...inPost };
  if (kind === 'letter') return letter ? { kind, id: letter } : null;
  if (kind === 'line') return room && NUMBER.test(line) ? { kind, room, n: Number(line) } : null;
  if (kind === 'profile') return person ? { kind, person } : null;
  if (kind !== 'file' || !file) return null;
  // The welcome of a BBS has the number 0, before its first message.
  if (conference && n === '0') return { kind, file, in: { conference, n: 0 } };
  return inPost ? { kind, file, in: inPost } : letter ? { kind, file, in: { letter } } : null;
}

/** The person that an act of the operator is about: the one that is chosen, then the one that the window shows. Never the operator. */
export function personAt({ kind, given, chosen }: Where, mine: string): string | null {
  const [what, id = ''] = (chosen.length === 1 ? chosen[0]! : '').split(':'), found = what === 'person' ? id : chosen.length === 0 && kind === 'person' ? given['id'] ?? '' : '';
  return found && found !== mine ? found : null;
}

type Shut = Pick<Case, 'folded' | 'removed' | 'withheld' | 'left'>;
/** The decisions that a case takes, a decided one too, for an appeal. Only what stands in public can be folded. A sealed case takes none: the law decides from there. */
export function verdictsFor({ state, target, about, folded, removed, withheld, left }: Shut & Pick<Case, 'state' | 'target' | 'about'>): readonly Verdict[] {
  if (state === 'sealed') return [];
  // Once the words have left the board, there is nothing to show, to fold or to remove.
  const item: Verdict[] = left ? [] : [...(folded || removed ? ['restore'] as const : []), ...(!folded && (target.kind === 'post' || target.kind === 'line') ? ['fold'] as const : []),
    ...(removed ? [] : ['remove'] as const)];
  // Somebody who left has no account to suspend.
  const member: Verdict[] = ['nothing', ...(about.id === null ? [] : ['suspend', 'ban'] as const)];
  // The item is sealed with another case: what is left to decide is about the member.
  if (withheld) return member;
  return ['nothing', ...item, ...member.slice(1), 'seal'];
}
/** An item that readers do not see now, by the operator or by the reports of three members. « Close the report » shows it again, as the board does, while its words are there. */
const isShut = ({ folded, removed, withheld, left }: Shut): boolean => !withheld && !left && Boolean(folded || removed);
/** Which words a decision has in front of the operator, where the usual ones would be false for this item: `shows` closes the report and shows the item again,
 * `whole` takes away the message that holds the file, and `line` leaves nothing of a line of chat. */
export function wordsOf(c: Shut & Pick<Case, 'target'>, verdict: Verdict): Verdict | 'shows' | 'whole' | 'line' {
  if (verdict === 'nothing' && isShut(c)) return 'shows';
  if (verdict === 'remove' && c.target.kind === 'file') return 'whole';
  return verdict === 'fold' && c.target.kind === 'line' ? 'line' : verdict;
}
/** Who receives the words of the reason, before the operator writes them. With no choice made yet, the most people that a decision can reach.
 * The author of an item hears of a decision only when the item changes. */
export function readsWhy(c: Shut & Pick<Case, 'about'>, verdict: Verdict | undefined): 'both' | 'reporter' | 'nobody' {
  if (verdict === 'seal') return 'nobody';
  return c.about.id === null || (verdict === 'nothing' && !isShut(c)) ? 'reporter' : 'both';
}
/** What the window shows after a decision. The answer never holds the words of an item, so those on the screen stay, except once the item is sealed, here or with another case. */
export const itemAfter = (got: Pick<Case, 'state' | 'item' | 'withheld'>, was: Case['item']): Case['item'] => (got.state === 'sealed' || got.withheld ? null : got.item ?? was);
/** Why a case has no item to show, and null for one that has it, or whose seal says it already. */
export function lost({ item, state, withheld, aged }: Pick<Case, 'item' | 'state' | 'withheld' | 'aged'>): 'withheld' | 'aged' | 'gone' | null {
  if (withheld) return 'withheld';
  if (aged) return 'aged';
  return item || state === 'sealed' ? null : 'gone';
}
/** What waits in a conference, in words. One that nobody runs says so, and says no « 0 messages ». */
export const waitsFor = ({ pending, unled }: Pick<Waiting, 'pending' | 'unled'>, messages: (n: number) => string, nobody: string): string =>
  [unled ? nobody : '', pending || !unled ? messages(pending) : ''].filter(Boolean).join(', ');
/** The board reads the address for good. Here only what cannot be one is stopped. */
export const looksLikeAddress = (text: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
/** What a sealed case waits for. A download can break, so the copy can be taken again until `again`. */
export function sealStep(facts: SealedFacts | undefined, now: number): 'notice' | 'copy' | 'again' | 'done' {
  if (!facts || facts.noticed === null) return 'notice';
  return facts.given === null ? 'copy' : now < facts.given.again ? 'again' : 'done';
}
/** What is wrong with a reason. The board refuses one of one or two letters. */
export const faultOf = (why: string, none: string, short: string): string => (!why ? none : why.length < 3 ? short : '');
/** Undefined: no end date. */
export const daysOf = (text: string): number | undefined => (/^[1-9]\d{0,3}$/.test(text) ? Number(text) : undefined);

/** The first moment of what a person typed in their own zone, when it is not in the future. */
export function noticed(day: string, time: string, now: number): number | null {
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !/^\d\d:\d\d/.test(time)) return null;
  const at = new Date(`${day}T${time.slice(0, 5)}`).getTime();
  return Number.isFinite(at) && at <= now ? at : null;
}

/** The same words sent again keep their name, so the board does the act once. Other words are another act. */
export function sameAct(newName: () => string): (what: unknown) => string {
  let was = '', name = '';
  return (what) => { const now = JSON.stringify(what); if (now !== was) { was = now; name = newName(); } return name; };
}
interface Known { readonly id: Num; readonly name: string }
/** The person that an act is about, as the board names them. An address can be written by anybody, so no name comes from it. The board shows no profile of an account
 * that was never used or that ends, and then the line of the members' list, which the board gave too, says the name. */
export function whose(id: string, profile: Known | null, row: Known | undefined): Known | null {
  const found = [profile, row].find((one) => one?.id === id && one.name);
  return found ? { id: found.id, name: found.name } : null;
}
/** The words of a line of chat, as a title. */
export const cut = (text: string, most = 80): string => { const all = [...text.replace(/\s+/g, ' ').trim()]; return all.length > most ? `${all.slice(0, most - 1).join('')}…` : all.join(''); };

/** The rows of a page added to those that are there. One that came twice stays once, in its first place, with its last content. */
export function joined<T>(had: readonly T[], more: readonly T[], key: (row: T) => string): readonly T[] {
  const all = new Map(had.map((row) => [key(row), row] as const));
  for (const row of more) all.set(key(row), row);
  return [...all.values()];
}
/** The first page asked again, in front of the older rows that the person loaded. A row that was in this first part and is no longer in the answer has left the list,
 * and so has one that `gone` names. */
export function refreshed<T>(had: readonly T[], fresh: readonly T[], key: (row: T) => string, gone: (row: T) => boolean = () => false): readonly T[] {
  const now = new Set(fresh.map(key)), end = had.reduce((last, row, i) => (now.has(key(row)) ? i : last), -1);
  return [...fresh, ...had.slice(end + 1).filter((row) => !gone(row))];
}
/** The first row that a new page brought: the focus goes there, because the button that asked for it is gone. */
export const firstNew = <T>(had: readonly T[], rows: readonly T[], key: (row: T) => string): string | null => {
  const known = new Set(had.map(key)), one = rows.find((row) => !known.has(key(row)));
  return one === undefined ? null : key(one);
};
