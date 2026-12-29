// follows: proof
// A report of the picture in the welcome of a BBS. Its case is about that one picture: the next one in the same BBS is another thing.
import { expect, it, vi } from 'vitest';
import { conferenceAt, deskAt } from '../../workers/bbs/src/ask';
import type { Target } from '../../workers/bbs/src/shapes/base';
import { env, ring, type Member } from '../kit';
import { fileOf, png } from '../files/play';
import { caseOf, joined, judge, operator, report, reported, settle, word } from './help';

vi.setConfig({ testTimeout: 60_000 });
const at = (conference: string, file: string): Target => ({ kind: 'file', file, in: { conference, n: 0 } });
async function build(by: Member): Promise<{ readonly id: string; readonly name: string; hang(): Promise<string>; seen(who: Member): Promise<string | null> }> {
  const name = `Nest ${word()}`, { body: { id } } = await by.ask('POST /api/homes', {}, { name, about: `Welcome ${word()}`, entry: 'open', theme: 'forest', art: 'icon' });
  await ring(conferenceAt(env, id));
  return { id, name,
    async hang() {
      const file = await fileOf(by, `${word()}.png`, png(word()));
      expect((await by.ask('PUT /api/homes/:id/dress', { id }, { theme: 'forest', art: 'icon', picture: file.id })).status).toBe(200);
      return file.id;
    },
    seen: async (who) => (await who.ask('GET /api/homes/:id', { id })).body.home?.picture?.id ?? null };
}

it('shows the picture alone to the operator, and one that is removed leaves its BBS', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], nest = await build(c), file = await nest.hang();
  const found = await caseOf(a, await reported(b, at(nest.id, file))), { item, about } = (await a.ask('GET /api/ops/cases/:id', { id: found.id })).body;
  expect([about, item?.files.map((one) => one.path.split('/').at(-1)), JSON.stringify(item).includes('Welcome')]).toEqual([{ id: c.num, name: c.name }, [file], false]);
  expect((await report(b, at(nest.id, 'file-of-nobody'))).status).toBe(404);
  await judge(a, found.id, { verdict: 'remove', why: 'Not here' });
  await settle(c);
  expect(await nest.seen(b)).toBeNull();
  // Another picture is another thing: it stands, and a report of it opens a case of its own.
  const next = await nest.hang();
  expect(await nest.seen(b)).toBe(next);
  expect((await caseOf(a, await reported(b, at(nest.id, next)))).id).not.toBe(found.id);
  expect(await deskAt(env).closedIn('desk', nest.id)).toMatchObject([{ n: 0, how: 'remove', file }]);
});
it('one that shows a child leaves at once, for everybody, and cannot be opened again', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], nest = await build(c), file = await nest.hang();
  const found = await caseOf(a, await reported(b, at(nest.id, file), 'child'));
  await settle(c);
  expect([found.state, await nest.seen(b), await nest.seen(c)]).toEqual(['sealed', null, null]);
  expect((await c.fetch(`/files/c/${nest.id}/0/${file}`)).status).toBe(404);
});
it('a picture that takes the place of one that was sealed is another thing, and its own report decides about it', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], nest = await build(c), first = await nest.hang();
  const sealed = await caseOf(a, await reported(b, at(nest.id, first), 'child'));
  await settle(c);
  const second = await nest.hang();
  expect((await report(b, at(nest.id, first))).status).toBe(404);
  const other = await caseOf(a, await reported(b, at(nest.id, second)));
  await settle(c);
  expect([other.id === sealed.id, other.state, other.target, await nest.seen(b)]).toEqual([false, 'open', at(nest.id, second), second]);
});
