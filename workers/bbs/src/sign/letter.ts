// follows: vault, queue, binding
// One letter of the board to one member. The seal alone opens the address, and the text comes from src/words.
import { inHtml } from '#hub-core/door/input';
import { ask } from '#hub-core/door/private';
import { Refused } from '#hub-core/door/refusal';
import { failed, number } from '#hub-core/log';
import { Closed } from '#hub-core/vault/ring';
import { BOARD, patient } from '../ask';
import type { Lang, Num } from '../shapes/base';
import { letterIn, type LetterName } from '../words/letters';
import type { ReadBlock, Values } from '../words/say';
import { takeLetter } from './counts';
import { dressed } from './dressed';

type Env = Cloudflare.Env;
const blockIn = (b: ReadBlock): string =>
  b.kind === 'text' ? `<p>${inHtml(b.says.join(' '))}</p>`
    : b.kind === 'list' ? `<ul>${b.items.map((one) => `<li>${inHtml(one)}</li>`).join('')}</ul>`
      : `<p><a href="${inHtml(b.to)}">${inHtml(b.say)}</a></p>`;
export const htmlOf = (blocks: readonly ReadBlock[], lang: Lang): string =>
  `<!doctype html><html lang="${lang}"><body style="font:16px/1.5 sans-serif;max-width:34em">${blocks.map(blockIn).join('')}</body></html>`;

/** What every letter says of the board. A setting that is missing stops the letter: none leaves with a hole. */
function ours(env: Env): { readonly board: string; readonly operator: string; readonly contact: string; readonly home: string } {
  if (!env.BOARD || !env.RUN_BY || !env.CONTACT || !URL.canParse(env.PAGE)) throw new Closed('the board has no name, no operator, no contact page or no address in its settings');
  return { board: env.BOARD, operator: env.RUN_BY, contact: env.CONTACT, home: `${new URL(env.PAGE).origin}/` };
}

/** `operator`: a link for an operator, who has a count of their own. */
export interface ToSend {
  readonly num: Num; readonly box: string; readonly newcomer: boolean; readonly operator?: boolean; readonly lang: Lang;
  readonly name: LetterName; readonly values: Values; readonly key: string;
}
/**
 * « sent »: the mail service has it. « never »: it says that no try will pass, and our log has why. « later »: the day is full, or somebody is silent.
 * The same key is the same letter for the mail service, however many times it is tried.
 */
export async function send(env: Env, { num, box, newcomer, operator = false, lang, name, values, key }: ToSend): Promise<'sent' | 'never' | 'later'> {
  const its = ours(env), { subject, blocks, plain } = letterIn(name, lang, { ...values, ...its });
  // The letter that a person waits for, with the screen in front of them, is the one that is dressed.
  const html = name === 'signIn' ? dressed(blocks, lang, { board: its.board, picture: `${its.home}letter.jpg` }) : htmlOf(blocks, lang), place = await takeLetter(env, newcomer, operator ? num : null);
  if (!place.ok) return 'later';
  try {
    await ask(async () => env.SEAL.send({ client: BOARD, person: num, kind: 'email', box, letter: 'board', fields: { subject, text: plain, html, key } }, number()),
      patient(15), 'seal');
    return 'sent';
  } catch (e) {
    await place.back().catch(() => undefined);
    const never = e instanceof Refused && (e.word === 'BAD_REQUEST' || e.word === 'NOT_FOUND');
    failed(never ? 'OWED_REFUSED' : 'VENDOR_REFUSED', e, { kind: 'letter', why: e instanceof Refused ? e.why ?? e.word : undefined });
    return never ? 'never' : 'later';
  }
}
