// follows: simple, edge
// The board prepares replies and forwards for letters and posts. Offline, the page can start a draft from a saved copy.
import type { Addressee } from '../../src/shapes/base';
import type { Audience, Parent } from '../../src/shapes/mail';
import { call, isOff } from '../kit/api';
import { conferences, me } from '../kit/store';
import { answerTitle } from '../kit/words';
import { newDraft, openDraft } from './drafts';
import { quoteOf } from './quote';
import { audienceOf, forwardTitle } from './replies';

export async function answerTo(parent: Parent, to: Audience | 'forward', quote: boolean, from?: Element | null): Promise<void> {
  try { await openDraft(await call('POST /api/drafts/answer', {}, { parent, to, quote }), from); } catch (e) {
    if (!isOff(e)) throw e;
    const made = await here(parent, to, quote).catch((no: unknown) => { if (isOff(no)) return null; throw no; });
    // Keep the original offline error if the source is unavailable or a forward needs files from the board.
    if (!made) throw e;
    await newDraft(made, from, true);
  }
}
async function here(parent: Parent, to: Audience | 'forward', quote: boolean) {
  const signal = new AbortController().signal, mine = me()?.id ?? '', forward = to === 'forward';
  const said = quote || forward ? await quoteOf(parent, signal) : '';
  if (parent.kind === 'letter') {
    const one = await call('GET /api/mail/:id', { id: parent.id });
    // Its files are on the board. A message forwarded without them would lie, so it waits for the network.
    if (forward && one.attached.length) return null;
    return { ...(forward ? { subject: forwardTitle(one.subject) } : { ...audienceOf(to, one, mine), subject: answerTitle(one.subject) }), body: said, parent };
  }
  const post = await call('GET /api/conferences/:id/posts/:n', { id: parent.conference, n: parent.n });
  if (forward && post.attached.length) return null;
  const conference: Addressee = { kind: 'conference', id: parent.conference, name: conferences().find((c) => c.id === parent.conference)?.name ?? '' };
  return { ...(forward ? { subject: forwardTitle(post.subject) } : { ...audienceOf(to, { from: post.from, to: [conference], cc: [] }, mine), subject: answerTitle(post.subject) }),
    body: said, parent };
}
