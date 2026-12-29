// follows: need
// The practice portal reads a sample file from the address the tools supply and passes on the requested byte range.
import type { Media } from '../../bbs/src/agent/portal';

export async function sampleOf(at: string, range: string): Promise<Media | null> {
  const got = await fetch(at, { signal: AbortSignal.timeout(15_000), ...(range && { headers: { range } }) });
  if (!got.ok || !got.body) return null;
  const [, from, to, whole] = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(got.headers.get('content-range') ?? '') ?? [], size = Number(whole ?? got.headers.get('content-length') ?? 0);
  return { body: got.body as ReadableStream, type: (got.headers.get('content-type') ?? '').split(';')[0]!, ...(size && { size }), part: whole ? [Number(from), Number(to)] : null };
}
