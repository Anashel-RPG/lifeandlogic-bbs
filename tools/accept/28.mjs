// follows: proof
// 28 · A moderator of one conference has no power in another one.
// Red when: a member with a role somewhere has it everywhere (`roleOf` in workers/bbs/src/conf/rules.ts gives « moderator » where `own` is null).
import { conference, draft, asConference, role, rowOf, send, until, word } from './kit.mjs';
import { openConference, postItem } from './play.mjs';
export const line = 28, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { a: 2 }, after = [1, 2, 3], minutes = 0.2;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), confs = [];
  for (const n of ['Own ', 'Other ']) confs.push(await conference(a, word(n), { supervised: true, everyone: 'contributor' })); const [own, other] = confs;
  await role(a, own, b, 'moderator');
  const put = async (conf, start) => { const s = word(start); await send(c, draft([asConference(conf)], s, 'Wait for me.')); return until(s, () => rowOf(c, conf.id, s)); };
  const one = await put(own, 'First '), two = await put(own, 'Second '), far = await put(other, 'Far '), win = `conf-${own.id}`;
  await openConference(b, own); await b.pick(postItem(own, one), { win }); await b.press('approve');
  await until('the yes of B', async () => (await rowOf(c, own.id, one.subject)).state === 'live'); t.must(true, 'B approves in the conference of B');
  await b.pick(postItem(own, one), { win }); await b.press('remove'); await b.type('why', 'Off the subject.'); await b.key('Enter');
  await until('the removal', async () => ['removed', undefined].includes((await rowOf(c, own.id, one.subject))?.state)); t.must(true, 'B removes there'); await t.picture(b, 'moderator');
  for (const [name, sent] of [['decide', { n: far.n, yes: true }], ['decide', { n: far.n, yes: false, why: 'no' }], ['remove', { n: far.n }], ['restore', { n: far.n }]]) {
    const r = await b.refused(`POST /api/conferences/:id/${name}`, { id: other.id }, sent);
    t.must([403, 404].includes(r.status), `the same request for the other conference is refused: ${name} ${r.status}`); }
  await b.refused('PUT /api/conferences/:id/rights', { id: own.id }, { person: (await c.me()).id, role: 'moderator' }); t.must(true, 'a moderator does not give rights');
  t.same((await rowOf(c, other.id, far.subject)).state, 'pending', 'the post of the other conference did not move');
  t.same((await rowOf(c, own.id, two.subject)).state, 'pending', 'nor the one that B did not touch');
  return 'B approved and removed in one conference, and four direct requests for the other one were refused';
}
