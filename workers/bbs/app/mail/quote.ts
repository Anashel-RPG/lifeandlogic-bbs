// follows: simple
// The text of the message that is answered, with « > » before each line. The page draws it as a quote.
import type { At, PersonRef } from '../../src/shapes/base';
import type { Parent } from '../../src/shapes/mail';
import { call } from '../kit/api';
import { full, nameOf } from '../kit/words';
import { quoted } from './replies';
import { COMPOSE as W } from './words';

export async function quoteOf(parent: Parent, signal: AbortSignal): Promise<string> {
  const said = (from: PersonRef, at: At, body: string): string => `${W.wrote(nameOf(from), full(at))}\n${quoted(body)}\n\n`;
  if (parent.kind === 'letter') { const { from, at, body } = await call('GET /api/mail/:id', { id: parent.id }, undefined, { signal }); return said(from, at, body); }
  const post = await call('GET /api/conferences/:id/posts/:n', { id: parent.conference, n: parent.n }, undefined, { signal });
  return said(post.from, post.at, post.body);
}
