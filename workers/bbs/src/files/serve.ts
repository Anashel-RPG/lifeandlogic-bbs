// follows: door, edge, vault
// A stored file on its way to a member. The right was asked just before. It never runs as our page.
import { Refused } from '#hub-core/door/refusal';
import { dress } from '#hub-core/page/headers';
import { serveFile } from '#hub-core/record/heavy';
import type { Stored } from '../inside';
import type { FileRef } from '../shapes/base';
import { MIME, SHOWN } from './kinds';
import { isShut } from './shut';

/** What the page sees of a file. The place in the bucket stays here. */
export const refOf = ({ id, name, size, type, print, about }: Stored, path: string): FileRef => ({ id, name, size, type, print, path, ...(about && { about }) });

const wantsShow = (request: Request): boolean => new URL(request.url).searchParams.get('show') === '1';
/** Whether this request takes the file: a preview does not, nor a question about it, nor the rest of a download that was cut. */
export const isDownload = (request: Request): boolean =>
  request.method === 'GET' && !wantsShow(request) && !request.headers.has('if-none-match') && /^(bytes=0-.*)?$/.test(request.headers.get('range') ?? '');

/** The headers are those of the library for a file that a person sent: a closed box, a type of ours, the exact name. */
export async function serve(request: Request, bucket: R2Bucket, file: Stored): Promise<Response> {
  const [closed, answer] = await Promise.all([isShut(bucket, file.print), serveFile(request, bucket, file.key)]), path = new URL(request.url).pathname;
  if (closed || answer.status === 404) { await answer.body?.cancel(); throw new Refused('NOT_FOUND'); }
  // Only what a window asks to show has its own type. The rest is « a file », so it is saved, a picture too.
  answer.headers.set('content-type', wantsShow(request) && SHOWN.includes(file.type) ? MIME[file.type] : 'application/octet-stream');
  return dress(answer, [{ path, kind: 'upload' }], path, { name: file.name });
}
