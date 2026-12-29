// follows: vault, queue, binding
// A letter to the operators, whose addresses are in the secret `OPERATORS`. The seal alone sends it, and the same key is the same letter however many times it is tried.
import { ask } from '#hub-core/door/private';
import { isRefusal } from '#hub-core/door/refusal';
import { number } from '#hub-core/log';
import { addressOf } from '#hub-core/session/link';
import { Closed, sha256 } from '#hub-core/vault/ring';
import { BOARD, patient } from '../ask';
import type { Reason } from '../shapes/ops';
import { letterIn } from '../words/letters';
import type { Values } from '../words/say';
import { htmlOf } from '../sign/letter';
import { reasonIn } from './words';

type Env = Cloudflare.Env;
export interface ToOperators { readonly subject: string; readonly text: string; readonly html: string; readonly key: string }

/** The number that stands for « an operator » in a sealed box. No member ever has it. */
const DESK = `p_${'9'.repeat(32)}`;
export const operatorsOf = (env: Env): string[] => [...new Set((env.OPERATORS ?? '').split(',').map((one) => addressOf(one)).filter((one): one is string => one !== null))];

/** Each address gets its own letter. It throws when one of them did not leave, and the next try sends the missing one: the service knows the others by their key. */
export async function callOperators(env: Env, { subject, text, html, key }: ToOperators): Promise<void> {
  const all = operatorsOf(env);
  if (!all.length) throw new Closed('no operator is named');
  const sent = await Promise.allSettled(all.map(async (value) => {
    const box = await ask(async () => env.SEAL.seal({ client: BOARD, person: DESK, kind: 'email', value }, number()), patient(5), 'seal');
    if (isRefusal(box)) throw new Closed('the seal is closed');
    const mine = `${key}/${(await sha256(value)).slice(0, 16)}`;
    await ask(async () => env.SEAL.send({ client: BOARD, person: DESK, kind: 'email', box, letter: 'board', fields: { subject, text, html, key: mine } }, number()), patient(15), 'seal');
  }));
  const wrong = sent.find((one) => one.status === 'rejected');
  if (wrong) throw wrong.reason;
}

/** What every text says of the board. A setting that is missing stops the letter. */
export function oursOf(env: Env): Values & { readonly home: string } {
  if (!env.BOARD || !env.RUN_BY || !env.CONTACT || !URL.canParse(env.PAGE)) throw new Closed('the board has no name, no operator, no contact page or no address in its settings');
  return { board: env.BOARD, operator: env.RUN_BY, contact: env.CONTACT, home: `${new URL(env.PAGE).origin}/` };
}
/** A number and a reason. Nothing of what was reported goes in a letter. */
export function aboutCase(env: Env, kind: 'report' | 'sealed', of: { readonly number: string; readonly reason: Reason }): ToOperators {
  const ours = oursOf(env), values = { ...ours, console: ours.home, number: of.number, reason: reasonIn(of.reason, 'en') };
  const { subject, blocks, plain } = letterIn(kind === 'sealed' ? 'alertSealed' : 'alertReport', 'en', values);
  return { subject, text: plain, html: htmlOf(blocks, 'en'), key: `case/${of.number}/${kind}` };
}
