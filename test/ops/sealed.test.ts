// follows: proof, vault, intake
import { describe, expect, it, vi } from 'vitest';
import { conferenceAt, deskAt, personAt } from '../../workers/bbs/src/ask';
import { hold, letGo } from '../../workers/bbs/src/files/holds';
import { isShut } from '../../workers/bbs/src/files/shut';
import { Conference, Person } from '../../workers/bbs/src/index';
import type { Item, Stored } from '../../workers/bbs/src/inside';
import type { ReportSlip } from '../../workers/bbs/src/shapes/ops';
import { DAY, env, letters, ring, type Member } from '../kit';
import {
  caseOf, conference, id, inDesk, joined, judge, letter, logOf, mailbox, operator, post, postIn, report, reported, sent, settle, whole, word,
} from './help';

const PICTURE = new Uint8Array(1500).map((_, i) => i % 251);
/** A picture that hangs on whatever is reported, in the bucket and held by its post. */
async function picture(): Promise<Stored> {
  const one: Stored = { id: `file-${word()}`, key: `files/${id()}`, name: `${word()}.png`, size: PICTURE.length, type: 'png', print: word() };
  await env.FILES.put(one.key, PICTURE);
  await hold(env.FILES, [one], 'the.post');
  return one;
}
async function begin() {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], where = await conference(a), text = word(), note = word(), file = await picture();
  const it = await post(b, where, `Title ${text}`, `Words ${text}`), real = Conference.prototype.postFor;
  const seen = vi.spyOn(Conference.prototype, 'postFor').mockImplementation(function (this: Conference, ...all) {
    const item = real.apply(this, all);
    return 'refused' in item ? item : { ...item, files: [file] };
  });
  return { a, b, c, where, text, note, file, it, seen, at: { id: where, n: String(it.n) } };
}
const copy = (who: Awaited<ReturnType<typeof operator>>, one: string, why = 'For the police') =>
  who.fetch(`/api/ops/cases/${one}/copy`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ why }) });

describe('« a child is in danger »', { timeout: 120_000 }, () => {
  it('closes the item at once for everybody, the operator included, and nothing of it is in clear at the desk', async () => {
    const { a, b, c, text, note, file, it, at, seen } = await begin();
    try {
      const slip = await reported(c, it, 'child', note), found = await caseOf(a, slip);
      expect(slip).toMatchObject({ state: 'closed', answer: expect.stringContaining('closed for everybody') as string });
      for (const who of [a, b, c]) expect((await who.ask('GET /api/conferences/:id/posts/:n', at)).status).toBe(404);
      const opened = (await a.ask('GET /api/ops/cases/:id', { id: found.id })).body;
      expect(opened).toMatchObject({ state: 'sealed', item: null, note: '', reason: 'child',
        sealed: { noticed: null, ends: null, given: null, files: [{ type: 'png', size: file.size, print: file.print }] } });
      // Another report of the same post had read it just before the seal, and arrives after.
      const d = await joined('Dana'), late = word(), item: Item = { about: { id: b.num, name: b.name }, at: Date.now(), title: text, text, around: [], files: [file] };
      const joins = await deskAt(env).report('desk', { id: d.num, name: d.name }, { id: id(), target: it, reason: 'harass', note: late }, item, 0);
      expect(joins).toMatchObject({ number: slip.number, state: 'closed' });
      const kept = await whole(deskAt(env));
      for (const secret of [text, note, late, file.name]) expect([secret, kept.includes(secret)]).toEqual([secret, false]);
      for (const verdict of ['restore', 'nothing', 'remove', 'fold'] as const)
        expect((await judge(a, found.id, { verdict, why: 'I want to see' })).body).toMatchObject({ error: 'CHANGED', why: 'sealed' });
      expect((await a.fetch(`/files/cases/${found.id}/${file.id}`)).status).toBe(404);
      expect((await a.ask('POST /api/conferences/:id/restore', { id: at.id }, { n: it.n })).status).toBe(404);
      expect(await isShut(env.FILES, file.print)).toBe(true); // the same bytes open nowhere else
      expect((await logOf(a)).find((row) => row.on === slip.number)).toMatchObject({ who: env.BOARD, act: 'sealed' });
    } finally { seen.mockRestore(); }
  });
  it('closes a letter in every MailBox, empties it once the police know, and the same report sent again gets the same receipt', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], text = word(), it = await letter(b, c, text, text), same = id();
    const first = (await report(c, it, 'child', '', same)).body;
    expect((await report(c, it, 'child', '', same)).body).toEqual(first);
    await settle(b, c);
    for (const who of [b, c]) {
      expect((await mailbox(who)).some((row) => row.subject === text)).toBe(false);
      expect((await who.ask('GET /api/mail/:id', { id: it.id })).status).toBe(404);
    }
    const { id: found } = await caseOf(a, first);
    expect((await a.ask('GET /api/ops/cases/:id', { id: found })).body.item).toBeNull();
    await judge(a, found, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
    await settle(b, c);
    for (const who of [b, c]) expect((await whole(personAt(env, who.num))).includes(text)).toBe(false);
  });
  it('seals a case that another report had opened, with its words and its notes', async () => {
    const { a, c, text, note, it, seen } = await begin();
    try {
      const first = await reported(a, it, 'spam', note);
      expect(await whole(deskAt(env))).toContain(text);
      const second = await reported(c, it, 'child');
      expect(second.number).toBe(first.number);
      const kept = await whole(deskAt(env));
      expect([kept.includes(text), kept.includes(note)]).toEqual([false, false]);
      expect((await a.ask('GET /api/reports')).body.rows.find((one) => one.id === first.id)?.state).toBe('closed');
    } finally { seen.mockRestore(); }
  });
  it('empties the letter that its author sent, in their own object too, once the police know', async () => {
    const { a, b, c, it, text, seen } = await begin();
    try {
      expect(await whole(personAt(env, b.num))).toContain(text);
      const slip = await reported(c, it, 'child');
      await settle(b, c);
      expect((await mailbox(b)).some((row) => row.subject.includes(text))).toBe(false);
      await judge(a, (await caseOf(a, slip)).id, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
      await settle(b, c);
      for (const at of [personAt(env, b.num), personAt(env, c.num), conferenceAt(env, it.conference)]) expect((await whole(at)).includes(text)).toBe(false);
    } finally { seen.mockRestore(); }
  });
  it('calls the operators with the number, the guide and nothing of the item, even when many reports came before', async () => {
    const { b, c, text, it, seen } = await begin();
    try {
      await inDesk((_, { storage }) => { storage.kv.put('calls', Array.from({ length: 9 }, () => Date.now() - 1000)); });
      const slip = await reported(c, it, 'child');
      await settle();
      const mine = (await letters()).filter((one) => one.subject.includes(slip.number));
      expect(mine.length).toBe(1);
      expect(mine[0]!.text).toContain('guide');
      for (const secret of [text, b.name, c.name]) expect(JSON.stringify(mine)).not.toContain(secret);
    } finally { seen.mockRestore(); }
  });
  it('stays after the deletion of its author, whole, and its box alone says who they were', async () => {
    const { a, b, c, file, it, seen } = await begin();
    try {
      const slip = await reported(c, it, 'child'), found = await caseOf(a, slip);
      await deskAt(env).forget('desk', b.num);
      await deskAt(env).forget('desk', c.num);
      const kept = await inDesk((_, { storage }) => JSON.stringify(['cases', 'reports', 'owed'].map((name) => storage.sql.exec(`SELECT * FROM ${name}`).toArray())));
      for (const gone of [b.num, c.num, b.name, c.name]) expect([gone, kept.includes(gone)]).toEqual([gone, false]);
      expect(await caseOf(a, slip)).toMatchObject({ state: 'sealed', about: { id: null }, by: { id: null }, sealed: { files: [{ print: file.print }] } });
      expect(await inDesk((_, { storage }) => storage.sql.exec<{ box: string }>('SELECT box FROM cases WHERE id = ?', found.id).one().box)).toMatch(/^k1\./);
      expect(await env.FILES.head(file.key)).not.toBeNull();
    } finally { seen.mockRestore(); }
  });
});

describe('what is sealed, in every other case', { timeout: 120_000 }, () => {
  const read = async (a: Member, one: string) => (await a.ask('GET /api/ops/cases/:id', { id: one })).body;
  const readable = async (who: Member, { conference: where, n }: { conference: string; n: number }) => (await who.ask('GET /api/conferences/:id/posts/:n', { id: where, n: String(n) })).status === 200;
  it('leaves the older cases about the same post, in the same write, and they can only close', async () => {
    const { a, b, c, text, file, it, seen } = await begin(), d = await joined('Dana');
    try {
      const old = await caseOf(a, await reported(d, it, 'spam')), part = await caseOf(a, await reported(d, { kind: 'file', file: file.id, in: { conference: it.conference, n: it.n } }, 'spam'));
      const done = await caseOf(a, await reported(c, { kind: 'file', file: file.id, in: { conference: it.conference, n: it.n } }, 'other'));
      expect([(await read(a, old.id)).item?.text, done.id]).toEqual([`Words ${text}`, part.id]);
      await judge(a, part.id, { verdict: 'nothing', why: 'Fine' });
      const sealed = await caseOf(a, await reported(c, { kind: 'file', file: file.id, in: { conference: it.conference, n: it.n } }, 'child'));
      expect([old.id, part.id].includes(sealed.id)).toBe(false); // a report of the post itself would seal the first case
      const kept = await whole(deskAt(env));
      for (const secret of [text, file.name]) expect([secret, kept.includes(secret)]).toEqual([secret, false]);
      for (const one of [old, part]) {
        expect(await read(a, one.id)).toMatchObject({ item: null, withheld: true });
        expect((await a.fetch(`/files/cases/${one.id}/${file.id}`)).status).toBe(404);
        expect((await logOf(a)).find((row) => row.on === one.number)).toMatchObject({
          who: env.BOARD, act: 'sealed with another case', why: `Its item was sealed for the law with case ${sealed.number}.`,
        });
      }
      for (const verdict of ['remove', 'restore', 'fold', 'seal'] as const) expect((await judge(a, old.id, { verdict, why: 'I try' })).body).toMatchObject({ error: 'CHANGED', why: 'sealed' });
      expect((await judge(a, old.id, { verdict: 'nothing', why: 'See the other case' })).body).toMatchObject({ state: 'closed', withheld: true });
      await settle();
      expect(await readable(b, it)).toBe(false);
      await judge(a, sealed.id, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
      const tar = new TextDecoder().decode(await (await copy(a, sealed.id)).arrayBuffer());
      for (const part of [text, old.number]) expect([part, tar.includes(part)]).toEqual([part, true]);
    } finally { seen.mockRestore(); }
  });
  const keepsAll = async (kind: 'letter' | 'post') => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], text = word(), files = [await picture(), await picture()];
    const where = await conference(a), it = kind === 'letter' ? await letter(b, c, `T ${text}`, text) : await post(b, where, `T ${text}`, text);
    const proto = (kind === 'letter' ? Person.prototype : Conference.prototype) as unknown as Record<string, (...all: unknown[]) => object>, name = kind === 'letter' ? 'letterFor' : 'postFor';
    const real = proto[name]!, seen = vi.spyOn(proto, name).mockImplementation(function (this: unknown, ...all) {
      const item = real.apply(this, all);
      return 'refused' in item ? item : { ...item, files };
    });
    try {
      const old = await caseOf(a, await reported(c, it, 'harass')), place = it.kind === 'letter' ? { letter: it.id } : { conference: it.conference, n: it.n };
      const sealed = await caseOf(a, await reported(c, { kind: 'file', file: files[0]!.id, in: place }, 'child'));
      expect(await read(a, old.id)).toMatchObject({ item: null, withheld: true });
      expect((await whole(deskAt(env))).includes(text)).toBe(false);
      await settle(b, c);
      expect([await isShut(env.FILES, files[0]!.print), await isShut(env.FILES, files[1]!.print)]).toEqual([true, false]); // only what was reported closes everywhere else
      for (const one of files) await letGo(env.FILES, [one], 'the.post'); // the author takes everything away
      for (const one of files) expect((await env.FILES.head(one.key))?.size).toBe(PICTURE.length);
      await judge(a, sealed.id, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
      const tar = await (await copy(a, sealed.id)).text(), said = JSON.parse(tar.slice(512, tar.indexOf('\n}\n') + 2)) as Record<string, unknown>;
      expect(said).toMatchObject({
        case: sealed.number, about: { id: b.num, name: b.name }, at: expect.any(Number) as number, item: { title: `T ${text}`, text },
        to: [kind === 'letter' ? { kind: 'person', id: c.num, name: c.name } : { kind: 'conference', id: where }],
      });
      expect(said['files']).toHaveLength(2);
      expect(said['files']).toEqual(expect.arrayContaining(files.map((one, i) => expect.objectContaining({ original: one.name, sha256: one.print, reported: i === 0, here: true }) as object)));
    } finally { seen.mockRestore(); }
  };
  it('keeps the whole letter for the police when one of its files is reported, and marks that file', () => keepsAll('letter'));
  it('keeps the whole post for the police when one of its files is reported, and marks that file', () => keepsAll('post'));
  it('is not there either for a report that arrives after the seal', async () => {
    const { a, c, text, file, it, seen } = await begin(), d = await joined('Dana');
    try {
      const item = await conferenceAt(env, it.conference).postFor(it.conference, it.n) as unknown as Item;
      await reported(c, it, 'child');
      const target = { kind: 'file' as const, file: file.id, in: { conference: it.conference, n: it.n } };
      const late = await deskAt(env).report('desk', { id: d.num, name: d.name }, { id: id(), target, reason: 'spam', note: 'Late' }, item, 1) as unknown as ReportSlip;
      expect(await read(a, (await caseOf(a, late)).id)).toMatchObject({ state: 'open', item: null, withheld: true });
      const kept = await whole(deskAt(env));
      for (const secret of [text, file.name]) expect([secret, kept.includes(secret)]).toEqual([secret, false]);
    } finally { seen.mockRestore(); }
  });
  it('opens a case with its words when a member writes another profile after the seal', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], words = [word(), word()], target = { kind: 'profile' as const, person: b.num };
    const write = async (about: string) => expect((await b.ask('PUT /api/people/me', {}, { name: b.name, location: '', about, picture: null })).status).toBe(200);
    await write(words[0]!);
    const old = await caseOf(a, await reported(c, target, 'spam')), sealed = await caseOf(a, await reported(c, target, 'child'));
    expect([(await read(a, old.id)).withheld ?? sealed.id === old.id, (await whole(deskAt(env))).includes(words[0]!)]).toEqual([true, false]);
    await settle(b);
    await write(words[1]!);
    const next = await read(a, (await caseOf(a, await reported(c, target, 'spam'))).id);
    expect(next.withheld).toBeUndefined();
    expect(next.item?.text).toContain(words[1]!);
  });
  it('closes the same message in another conference where it was reported, and leaves the other posts of its author', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], [one, two] = [await conference(a), await conference(a)], text = word();
    const first = await post(b, one, text, text), second = await post(b, two, text, text), other = await post(b, two, 'Another', word());
    const [old, fair] = [await caseOf(a, await reported(c, second, 'spam')), await caseOf(a, await reported(c, other, 'spam'))];
    await reported(c, first, 'child');
    await settle(b, c);
    expect([await readable(c, first), await readable(c, second), await readable(c, other)]).toEqual([false, false, true]);
    expect([(await read(a, old.id)).withheld, (await read(a, fair.id)).item === null]).toEqual([true, false]);
  });
  it('closes every post of one message that went to a member and to two conferences', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], text = word(), wheres = [await conference(a), await conference(a)];
    await sent(b, [{ kind: 'person', id: c.num, name: c.name }, ...wheres.map((where) => ({ kind: 'conference' as const, id: where, name: 'Talk' }))], text, text);
    for (const where of wheres) await ring(conferenceAt(env, where));
    const posts = [await postIn(c, wheres[0]!, text), await postIn(c, wheres[1]!, text)], mine = (await mailbox(c)).find((row) => row.subject === text)!;
    await reported(c, { kind: 'letter', id: mine.id }, 'child');
    await settle(b, c, b);
    expect([await readable(a, posts[0]!), await readable(a, posts[1]!)]).toEqual([false, false]);
  });
});

describe('the police', { timeout: 120_000 }, () => {
  it('first: the copy waits for the date of the notice, and the legal time starts there', async () => {
    const { a, c, it, seen } = await begin();
    try {
      const found = await caseOf(a, await reported(c, it, 'child'));
      const early = await copy(a, found.id);
      expect([early.status, await early.json()]).toMatchObject([409, { why: 'police-first' }]);
      const noticed = Date.now() - 1000;
      for (const wrong of [Date.now() + DAY, Date.now() - 40 * DAY])
        expect((await judge(a, found.id, { verdict: 'seal', why: 'Police told', noticed: wrong })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'noticed' });
      const told = (await judge(a, found.id, { verdict: 'seal', why: 'Police told', noticed })).body;
      expect(told.sealed).toMatchObject({ noticed, ends: noticed + 22 * DAY }); // the last of the 21 days is whole
      expect((await a.ask('GET /api/ops/cases', {}, { state: 'open' })).body.rows.some((one) => one.id === found.id)).toBe(false);
      expect((await logOf(a)).find((row) => row.on === found.number)).toMatchObject({ act: 'police notified', why: 'Police told', who: a.name });
    } finally { seen.mockRestore(); }
  });
  it('gets one copy, once, with its words, its file and its SHA-256, and the log has the line', async () => {
    const { a, c, b, text, note, it, seen } = await begin();
    try {
      const found = await caseOf(a, await reported(c, it, 'child', note));
      await judge(a, found.id, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
      expect((await copy(c, found.id)).status).toBe(401);
      expect((await copy(a, found.id, '')).status).toBe(400);
      const given = await copy(a, found.id), bytes = new Uint8Array(await given.arrayBuffer());
      const print = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((n) => n.toString(16).padStart(2, '0')).join('');
      expect([given.status, given.headers.get('x-sha256'), given.headers.get('content-disposition')]).toEqual([200, print, `attachment; filename="${found.number}.tar"`]);
      const read = new TextDecoder('latin1').decode(bytes);
      for (const part of [text, note, b.num, `${found.number}/file-1.png`]) expect([part, read.includes(part)]).toEqual([part, true]);
      expect([bytes.length % 512, read.includes(String.fromCharCode(...PICTURE.slice(0, 120)))]).toEqual([0, true]);
      // The download broke: the same operator has an hour to take the same bytes, with one more line. Nobody else, and nobody later.
      const again = await copy(a, found.id, 'The download broke');
      expect([again.status, new Uint8Array(await again.arrayBuffer())]).toEqual([200, bytes]);
      expect((await logOf(a)).filter((row) => row.act === 'gave the sealed copy' && row.on === found.number).map((row) => row.why))
        .toEqual([`The download broke SHA-256 ${print}`, `For the police SHA-256 ${print}`]);
      expect(await deskAt(env).unseal('desk', c.num, found.id)).toMatchObject({ refused: 'CHANGED', why: 'given' });
      await inDesk((_, { storage }) => { storage.sql.exec('UPDATE cases SET given = given - 3600001 WHERE id = ?', found.id); });
      const late = await copy(a, found.id);
      expect([late.status, await late.json()]).toMatchObject([409, { why: 'given' }]);
      expect((await caseOf(a, { number: found.number } as never)).sealed?.given?.print).toBe(print);
    } finally { seen.mockRestore(); }
  });
  it('once the legal time is over, the box, the names and the file leave, and the number stays', async () => {
    const { a, b, c, file, it, seen } = await begin();
    try {
      const found = await caseOf(a, await reported(c, it, 'child'));
      await judge(a, found.id, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
      await env.FILES.delete(`holds/${file.key}/the.post`);
      await settle();
      expect(await env.FILES.head(file.key)).not.toBeNull();
      await inDesk((desk, { storage }) => { storage.sql.exec('UPDATE cases SET ends = 1 WHERE id = ?', found.id); (desk as unknown as { wakeFor(job: string): void }).wakeFor('sealed'); });
      await settle();
      const kept = await inDesk((_, { storage }) => JSON.stringify(storage.sql.exec('SELECT * FROM cases WHERE id = ?', found.id).toArray()));
      expect([kept.includes(found.number), kept.includes(b.num), kept.includes(b.name), kept.includes('"box":null')]).toEqual([true, false, false, true]);
      expect(await env.FILES.head(file.key)).toBeNull();
      expect((await copy(a, found.id)).status).toBe(409);
      expect((await logOf(a)).find((row) => row.on === found.number)).toMatchObject({ act: 'destroyed the sealed item', who: env.BOARD });
    } finally { seen.mockRestore(); }
  });
  it('the operator can seal a case by hand, and nobody opens it after', async () => {
    const { a, c, it, text, seen } = await begin();
    try {
      const found = await caseOf(a, await reported(c, it, 'illegal'));
      expect((await judge(a, found.id, { verdict: 'seal', why: 'The law asks it' })).body).toMatchObject({ state: 'sealed', item: null });
      expect((await whole(deskAt(env))).includes(text)).toBe(false);
      expect((await c.ask('GET /api/conferences/:id/posts/:n', { id: it.conference, n: String(it.n) })).status).toBe(404);
    } finally { seen.mockRestore(); }
  });
});
