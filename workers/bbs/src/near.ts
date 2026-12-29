// follows: edge, view
// What everybody reads, made once for each version and kept near the reader. Never a word of one person, and never a closed conference.
import { env } from 'cloudflare:workers';

/** The copies of this machine, before those of the city. A few seconds here spare a call to the store of the edge. */
const here = new Map<string, { at: number; text: string }>();
/** When this machine began to make each thing. */
const making = new Map<string, number>();
const MOST = 200, PATIENCE = 2_000;

/**
 * One caller of this machine makes the thing, and the others wait until it is there. Nobody holds the promise of another request, which the platform would cut, so they look every few
 * milliseconds. When the one who makes it is cut or refused, the next one takes its turn.
 */
export async function once(name: string, done: () => boolean, make: () => Promise<void>): Promise<void> {
  for (const came = Date.now(); !done(); await scheduler.wait(25)) {
    const now = Date.now(), since = making.get(name);
    if (since !== undefined && now - since < PATIENCE && now - came < PATIENCE) continue;
    making.set(name, now);
    try { return await make(); } finally { making.delete(name); }
  }
}
/** The name of a copy. The practice place shares the edge of the live one, so each name says whose it is. */
export const keyOf = (name: string): string => `https://near.invalid/${encodeURIComponent(env.HOSTS)}/${name}`;

/**
 * Gives the copy of `name` at this version, or makes it. `name` and `version` come from our own objects, never from the request alone: a version that a page asks for and that
 * does not exist yet must not become the name of a copy. `seconds` is how long the edge keeps it.
 */
export async function near(ctx: ExecutionContext, name: string, version: number | string, seconds: number, make: () => Promise<unknown>): Promise<Response> {
  const key = keyOf(`${encodeURIComponent(name)}/${version}`);
  const headers = { 'content-type': 'application/json', 'cache-control': `public, max-age=${seconds}` };
  const held = (): string | undefined => { const copy = here.get(key); return copy && Date.now() - copy.at < seconds * 1000 ? copy.text : undefined; };
  let text: string | undefined;
  await once(key, () => (text = held()) !== undefined, async () => {
    const found = await caches.default.match(key).catch(() => undefined);
    text = found ? await found.text() : JSON.stringify(await make());
    if (!found) ctx.waitUntil(caches.default.put(key, new Response(text, { headers })).catch(() => undefined));
    if (here.size >= MOST) here.delete(here.keys().next().value!);
    here.set(key, { at: Date.now(), text });
  });
  return new Response(text, { headers });
}
