// follows: door, shape
// One JSON door. Its name, what it receives and what it gives back are those of `shapes/doors.ts`: anything else does not compile.
import type { Asked, Line, Method } from '#hub-core/door/list';
import type { DoorName, Out } from './shapes/doors';

type Env = Cloudflare.Env;
/** What a person may do. `self`: anybody who has a session, a new or a suspended person too. `join`: before the name is chosen. `member`: everybody else. */
export type Right = 'self' | 'join' | 'member';
export type Gate =
  | { readonly class: 'person'; readonly right: Right; readonly count?: string }
  | { readonly class: 'staff'; readonly right: 'operate'; readonly count?: string }
  | { readonly class: 'act'; readonly count: string }
  | { readonly class: 'open'; readonly count?: string };

/** `json('GET /api/desk', { class: 'person', right: 'member' }, async (asked) => …)`. What it gives back is written as JSON. */
export function json<K extends DoorName>(name: K, gate: Gate, run: (asked: Asked<Env>) => Promise<Out<K>>): Line<Env> {
  const [method, path] = name.split(' ') as [Method, string];
  return { method, path, release: 1, ...gate, run: async (asked: Asked<Env>) => Response.json(await run(asked), { headers: { 'cache-control': 'private, no-store' } }) } as Line<Env>;
}
