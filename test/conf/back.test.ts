// follows: proof
// A conference that was deleted comes back from an older copy, by the whole way of a copy. Its posts are there again, and they hold their files again.
import { afterEach, expect, it, vi } from 'vitest';
import type { Refusal } from '#hub-core/door/refusal';
import { wayBack, type CopyState } from '#hub-core/object/copy';
import { conferenceAt } from '../../workers/bbs/src/ask';
import { hold } from '../../workers/bbs/src/files/holds';
import { env, member, ring } from '../kit';
import { file, inConf, make, newPost, play, send, settle } from './kit';

afterEach(() => { vi.restoreAllMocks(); });
type Copied = ReturnType<Parameters<typeof wayBack>[0]> & DurableObjectStub & { copyNow(): Promise<unknown>; reopen(after: object): Promise<unknown> };
/** The copy at `path` takes the place of what is here, and the conference opens with it. */
async function back(id: string, path: string): Promise<void> {
  const at = () => conferenceAt(env, id) as unknown as Copied;
  let now = await wayBack(at, (o) => o.loadCopy(path, `REPLACE Conference ${id} BY ${path}`) as Promise<Refusal>);
  for (let i = 0; i < 40 && 'state' in now && now.state !== 'loaded'; i++) { await ring(at()); now = await at().copyState(); }
  expect(now).toMatchObject({ state: 'loaded' });
  expect(await at().reopen({ sent: (now as CopyState).owed.map(({ kind, target }) => ({ kind, target })), erased: [], highest: 1 })).toBeNull();
  await settle(id);
}

it('the posts of a conference that was deleted hold their files again when it comes back, and let them go when it is deleted again', async () => {
  play();
  const a = await member('Ada Lark'), { id } = await make(a, 'Charts');
  const chart = file('chart.txt'), what = newPost(a, 'The chart', { files: [chart] }), alone = [`${a.num}.uploads`], both = [`${id}.${what.id}`, ...alone].sort();
  const marks = async () => (await env.FILES.list({ prefix: `holds/${chart.key}/` })).objects.map((o) => o.key.split('/').at(-1)).sort();
  // Who sent the file still has it, as in the week that follows an upload, and the mail marked it for the conference before the post left.
  await env.FILES.put(chart.key, 'high at noon'); await hold(env.FILES, [chart], alone[0]!); await hold(env.FILES, [chart], `${id}.${what.id}`);
  expect(await send(id, what)).toMatchObject({ n: 1 });
  const path = await conferenceAt(env, id).copyNow() as string;
  const end = async () => { expect((await a.ask('DELETE /api/conferences/:id', { id }, { sure: true })).body).toMatchObject({ done: true }); await settle(id); };
  await end();
  expect(await marks()).toEqual(alone);

  await back(id, path);
  expect((await a.ask('GET /api/conferences/:id/posts/:n', { id, n: '1' })).body.attached).toHaveLength(1);
  expect(await marks()).toEqual(both);
  await end();
  expect(await marks()).toEqual(alone);
});

it('a post whose file cannot be marked holds back no other post', async () => {
  play();
  const a = await member('Ada Lark'), { id } = await make(a, 'Charts');
  // The mark of the first file has a longer name than the store takes, so its turn fails each time.
  const files = [{ ...file('first.txt'), key: `files/${'x'.repeat(1020)}` }, file('second.txt'), file('third.txt')], posts = files.map((one) => newPost(a, one.name, { files: [one] }));
  for (const what of posts) await send(id, what);
  await settle(id);
  await back(id, await conferenceAt(env, id).copyNow() as string);
  const marks = async (key: string) => (await env.FILES.list({ prefix: `holds/${key}/` })).objects.map((o) => o.key.split('/').at(-1));
  expect([await marks(files[1]!.key), await marks(files[2]!.key)]).toEqual([[`${id}.${posts[1]!.id}`], [`${id}.${posts[2]!.id}`]]);
  const owed = await inConf(id, (_, { storage }) => storage.sql.exec("SELECT target FROM owed WHERE kind IN ('conf:hold', 'conf:mark')").toArray());
  expect(owed).toEqual([{ target: '1' }]);
});
