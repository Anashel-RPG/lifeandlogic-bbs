// follows: proof, vault, need
// One picture that went everywhere, and one report « A child is in danger ». From that moment its bytes open nowhere, whoever asks, and they are not taken again.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runInDurableObject } from 'cloudflare:test';
import { holdClock, letGo } from '#hub-core/check/cut';
import { boardAt } from '../../workers/bbs/src/ask';
import { env } from '../kit';
import { quiet, textOf, unzip } from '../leave/play';
import { bytes, fileOf, png } from './play';
import { citizen, draft, good, newId, pass, personRef, send, upload, type Citizen } from '../leave/town';

vi.setConfig({ testTimeout: 600_000, hookTimeout: 60_000 });
/** The board lives on from one test to the next, so its clock never goes back: what an object asks for would wait for the hour of its last alarm. */
let last = 0;
beforeEach(async () => {
  holdClock(); quiet();
  if (Date.now() < last) vi.setSystemTime(last);
  Object.assign(env, { OPENING: 'open' });
  await runInDurableObject(boardAt(env), (object) => { (object as unknown as { env: object }).env = { ...env, OPENING: 'open' }; });
});
afterEach(() => { last = Date.now(); letGo(); });
const settle = (ms = 60_000): Promise<void> => pass(ms, (at) => { vi.setSystemTime(at); });

/** The letter with this subject, as this person has it, with the paths of its files. */
const letterOf = async (who: Citizen, subject: string) => {
  const row = (await good(who.ask('GET /api/mail', {}, {}))).rows.find((r) => r.subject.includes(subject) && r.way === 'in')!, { attached } = await good(who.ask('GET /api/mail/:id', { id: row.id }));
  return { id: row.id, paths: attached.map((f) => f.path) };
};
async function forward(from: Citizen, letter: string, to: Citizen): Promise<void> {
  const { attached: _, ...it } = await good(from.ask('POST /api/drafts/answer', {}, { parent: { kind: 'letter', id: letter }, to: 'forward', quote: true }));
  await send(from, { ...it, to: [personRef(to)] }); await settle();
}

it('a sealed picture opens nowhere again: another conference, a letter, a letter that was forwarded, the library, a profile, an upload, an older case, the copy of an account', async () => {
  const boss = await citizen('Olga Quay', 'operator@example.com', settle), a = await citizen('Alba North', 'alba@example.com', settle), b = await citizen('Bruno Tide', 'bruno@example.com', settle),
    c = await citizen('Cleo Reed', 'cleo@example.com', settle), d = await citizen('Dario Pool', 'dario@example.com', settle);
  const there = async (name: string) => good(boss.ask('POST /api/conferences', {}, { name, about: 'Boats', parent: null, hidden: false, supervised: false }));
  const one = await there('Harbour'), two = await there('Lighthouse');
  for (const { id } of [one, two]) await good(boss.ask('PUT /api/conferences/:id/rights', { id }, { person: a.num, role: 'controller' }));
  await settle();
  const first = await upload(a, 'beach.png'), again = await upload(a, 'the same bytes.png'), other = await upload(b, 'of somebody else.png');
  await send(a, draft([{ kind: 'conference', id: one.id, name: one.name }], 'Our beach', 'Look', { files: [first.up] }));
  await send(a, draft([{ kind: 'conference', id: two.id, name: two.name }], 'Our beach', 'Look', { files: [again.up] }));
  await send(a, draft([personRef(b)], 'For you', 'Look', { files: [first.up] }));
  await good(a.ask('PUT /api/people/me', {}, { name: a.name, location: '', about: '', picture: first.up }));
  await settle();

  const rows = async (who: Citizen, id: string) => (await good(who.ask('GET /api/conferences/:id/posts', { id }, {}))).rows, n = (await rows(b, one.id))[0]!.n, m = (await rows(b, two.id))[0]!.n;
  const fileOf = async (id: string, of: number): Promise<string> => (await good(b.ask('GET /api/conferences/:id/posts/:n', { id, n: String(of) }, {}))).attached[0]!.path;
  // Forwarded twice: from Bruno to Cleo, and from Cleo to Dario.
  const letter = await letterOf(b, 'For you'); await forward(b, letter.id, c); await forward(c, (await letterOf(c, 'For you')).id, d);
  const library = (await good(c.ask('GET /api/conferences/:id/library', { id: two.id }))).rows[0]!.file.path;
  const places: Readonly<Record<string, readonly [Citizen, string]>> = {
    'the reported post': [b, await fileOf(one.id, n)], 'the other conference': [b, await fileOf(two.id, m)], 'the letter': [b, `/files/mail/${letter.id}/${first.id}`],
    'the letter that was forwarded': [c, (await letterOf(c, 'For you')).paths[0]!], 'the one that was forwarded again': [d, (await letterOf(d, 'For you')).paths[0]!], 'the library': [c, library],
    'the profile': [b, (await good(b.ask('GET /api/people/:id', { id: a.num }))).picture!.path],
    'the upload of its author': [a, `/files/drafts/mine/${first.id}`], 'the upload of somebody else': [b, `/files/drafts/mine/${other.id}`],
  };
  // An older case about the same post, for another reason: the operator could see the picture there.
  await good(b.ask('POST /api/reports', {}, { id: newId(), target: { kind: 'post', conference: one.id, n }, reason: 'spam', note: 'Old' }));
  const old = (await good(boss.ask('GET /api/ops/cases', {}, {}))).rows[0]!, shown = await good(boss.ask('GET /api/ops/cases/:id', { id: old.id }));
  const all = { ...places, 'the older case': [boss, shown.item!.files[0]!.path] as const };
  await good(a.ask('POST /api/export')); await settle(10 * 60_000);
  const copy = await good(a.ask('GET /api/export'));
  // The browser of each one has the picture now, with its mark. It asks with that mark, and hears « not changed ».
  const marks: Record<string, string> = {}, withMark = async (where: string, who: Citizen, path: string) => (await who.fetch(`${path}?show=1`, { headers: { 'if-none-match': marks[where]! } })).status;
  for (const [where, [who, path]] of Object.entries(all)) {
    const opened = await who.fetch(path);
    marks[where] = opened.headers.get('etag') ?? '';
    expect([where, opened.status, await withMark(where, who, path)]).toEqual([where, 200, 304]);
  }

  await good(b.ask('POST /api/reports', {}, { id: newId(), target: { kind: 'file', file: first.id, in: { conference: one.id, n } }, reason: 'child', note: 'Close it' }));
  for (const [where, [who, path]] of Object.entries(all)) expect((await who.fetch(path)).status, where).toBe(404);
  await settle();
  for (const [where, [who, path]] of Object.entries(all)) expect(await withMark(where, who, path), where).toBe(404);

  // The copy that was made before ends. The new one names the file and does not hold it.
  expect((await a.fetch(copy.path!)).status).toBe(404);
  expect((await good(a.ask('GET /api/export'))).state).toBe('none');
  await good(a.ask('POST /api/export')); await settle(10 * 60_000);
  const zip = unzip(new Uint8Array(await (await a.fetch((await good(a.ask('GET /api/export'))).path!)).arrayBuffer()));
  expect([...zip.keys()].filter((name) => name.startsWith('files/'))).toEqual([]);
  expect(textOf(zip, 'index.html')).toContain('beach.png');

  // The same bytes under another name are refused, like a kind that the board does not take.
  await expect(upload(b, 'holiday.png')).rejects.toThrow(/refused/);
});

it('closes the bytes that were reported, and nothing else of the same person: the file beside it opens everywhere but in the message that was sealed', async () => {
  const boss = await citizen('Olga Quay', 'operator@example.com', settle), a = await citizen('Alba North', 'alba@example.com', settle), b = await citizen('Bruno Tide', 'bruno@example.com', settle);
  const one = await good(boss.ask('POST /api/conferences', {}, { name: 'Harbour', about: 'Boats', parent: null, hidden: false, supervised: false }));
  const to = [{ kind: 'conference', id: one.id, name: one.name }] as const;
  await good(boss.ask('PUT /api/conferences/:id/rights', { id: one.id }, { person: a.num, role: 'controller' })); await settle();
  // Two files in one letter. The second one differs by its bytes alone.
  const marks = async () => (await env.FILES.list({ prefix: 'shut/' })).objects.map((o) => o.key), before = await marks();
  const bad = await fileOf(a, 'beach.png', png('the reported picture')), fine = await fileOf(a, 'beach.png', png('another picture')), words = await fileOf(a, 'plan.txt', bytes('We meet at six.'));
  await send(a, draft([personRef(b)], 'Two pictures', 'Look', { files: [bad.id, fine.id] }));
  await send(a, draft(to, 'The plan', 'Read', { files: [words.id, fine.id] }));
  await good(a.ask('PUT /api/people/me', {}, { name: a.name, location: '', about: '', picture: fine.id })); await settle();
  const letter = await letterOf(b, 'Two pictures'), [reported, beside] = letter.paths;
  const [post, second] = (await good(b.ask('GET /api/conferences/:id/library', { id: one.id }))).rows.map((r) => r.file.path);
  const face = (await good(b.ask('GET /api/people/:id', { id: a.num }))).picture!.path, status = async (who: Citizen, path: string) => (await who.fetch(path)).status;
  expect([await status(b, reported!), await status(b, beside!)]).toEqual([200, 200]);
  await good(b.ask('POST /api/reports', {}, { id: newId(), target: { kind: 'file', file: bad.id, in: { letter: letter.id } }, reason: 'child', note: 'A mistake' })); await settle();
  expect([await status(b, reported!), await status(a, `/files/drafts/mine/${bad.id}`)]).toEqual([404, 404]);
  const rest = { post: [b, post!], 'the same picture in the post': [b, second!], face: [b, face], own: [a, `/files/drafts/mine/${fine.id}`], words: [a, `/files/drafts/mine/${words.id}`] } as const;
  for (const [where, [who, path]] of Object.entries(rest)) expect(await status(who, path), where).toBe(200);
  expect((await marks()).filter((key) => !before.includes(key))).toEqual([`shut/${bad.print}`]);
  // The person goes on: a new file is taken.
  expect((await fileOf(a, 'after.png', png('after'))).type).toBe('png');
});
