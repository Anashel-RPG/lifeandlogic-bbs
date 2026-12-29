// follows: vault, binding, need
import './outside';
import type { Callers } from '#hub-core/door/caller';
import { Fields } from '#hub-core/door/input';
import { closed } from '#hub-core/door/private';
import { Refused } from '#hub-core/door/refusal';
import { addressOf } from '#hub-core/session/link';
import { sealDoor, type Kind, type SealAsks, type Sealing } from '#hub-core/vault/person';
import { Closed, secretRing } from '#hub-core/vault/ring';
import { sendMail, type Letter, type Mail } from './vendor/mail';

interface Env extends Mail { NAMES_SECRET_1?: string }
const email: Kind = { normal: addressOf, mask: (value) => `${value.slice(0, 1)}•••${value.slice(value.lastIndexOf('@'))}` };

/** A letter of the board, already written in one language. A part that is missing or too long refuses it whole: half a letter never leaves. */
function letterOf(given: unknown): Letter {
  const f = new Fields(given), letter = {
    subject: f.match('subject', /[^\r\n]{1,300}/), text: f.match('text', /[^]{1,100000}/), html: f.given('html') ? f.match('html', /[^]{1,300000}/) : '', key: f.match('key', /[\w.:/-]{8,200}/),
  };
  if (!letter.subject.trim() || !letter.text.trim()) throw new Refused('BAD_REQUEST', 'text');
  return letter;
}
/** Without the secret of the names, or without the binding of the key, nothing opens here: the board then says « sent » to nobody.
 *  When the vault does not give the key, the binding is there. That stops the letter alone, and the letter waits. */
function ready(env: Env): void { if (!env.NAMES_SECRET_1 || !env.RESEND_KEY) throw new Closed('a secret of the seal is missing'); }
const HOW: Sealing<Env> = {
  // Each seal operation checks the names secret and the mail binding here. Only sending a letter needs the vault to return the mail key.
  seals: (env) => { ready(env); return secretRing('ll-bbs-seal', { 1: env.NAMES_SECRET_1 }, 1); },
  names: (env) => secretRing('ll-bbs-seal-names', { 1: env.NAMES_SECRET_1 }, 1),
  kinds: { email },
  letters: { board: (env, to, fields) => sendMail(env, to, letterOf(fields)) },
};
export const CALLERS = { 'll-bbs': { may: ['prints', 'seal', 'same', 'mask', 'again', 'send'] } } as const satisfies Callers<SealAsks>;
/** The board can ask Seal to send a letter to a sealed address without receiving the open address in reply. */
export class Seal extends sealDoor(HOW, CALLERS) {}
export default closed;
