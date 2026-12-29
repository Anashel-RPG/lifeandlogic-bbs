// follows: proof, vault, intake
// A report for the law that was a mistake: until the police know, the operator gives the item back, and everything is again as it was.
import { describe, expect, it, vi } from 'vitest';
import { conferenceAt, deskAt, personAt, roomAt } from '../../workers/bbs/src/ask';
import { hold } from '../../workers/bbs/src/files/holds';
import { isShut } from '../../workers/bbs/src/files/shut';
import { Conference } from '../../workers/bbs/src/index';
import type { Stored } from '../../workers/bbs/src/inside';
import type { Target } from '../../workers/bbs/src/shapes/base';
import { env, letters, ring, type Member } from '../kit';
import { caseOf, conference, id, inDesk, joined, judge, letter, logOf, mailbox, operator, post, reported, sent, postIn, settle, whole, word } from './help';

const free = (a: Member, one: string, why = 'They pressed the wrong line') => judge(a, one, { verdict: 'free', why });
const read = async (a: Member, one: string) => (await a.ask('GET /api/ops/cases/:id', { id: one })).body;
const seen = async (who: Member, { conference: where, n }: { conference: string; n: number }) => {
  const { status, body } = await who.ask('GET /api/conferences/:id/posts/:n', { id: where, n: String(n) });
  return status === 200 ? body.body : status;
};
const three = async () => [await operator(), await joined('Basil'), await joined('Cleo')] as const;

describe('a report for the law that was a mistake', { timeout: 120_000 }, () => {
  it('gives the post back to everybody, with its file, and waits for a decision like any report', async () => {
    const [a, b, c] = await three(), where = await conference(a), text = word(), note = word(), file: Stored = { id: `file-${word()}`, key: `files/${id()}`, name: `${word()}.png`, size: 3, type: 'png', print: word() };
    await env.FILES.put(file.key, new Uint8Array(3));
    await hold(env.FILES, [file], 'the.post');
    const it = await post(b, where, `T ${text}`, text), real = Conference.prototype.postFor;
    const spy = vi.spyOn(Conference.prototype, 'postFor').mockImplementation(function (this: Conference, ...all) {
      const item = real.apply(this, all);
      return 'refused' in item ? item : { ...item, files: [file] };
    });
    try {
      const slip = await reported(c, it, 'child', note), { id: one } = await caseOf(a, slip);
      await settle(b, c);
      expect([await seen(a, it), await seen(b, it), await seen(c, it)]).toEqual([404, 404, 404]);
      expect((await read(a, one)).sealed).toMatchObject({ held: true, noticed: null });
      expect((await free(c, one)).status).toBe(401);
      expect((await free(a, one, '')).status).toBe(400);
      const back = (await free(a, one)).body;
      expect(back).toMatchObject({ state: 'open', item: null }); // the answer to a decision never holds the words
      expect(back.sealed).toBeUndefined();
      expect(await read(a, one)).toMatchObject({ state: 'open', reason: 'child', note, item: { title: `T ${text}`, text, files: [{ name: file.name }] } });
      await settle(b, c);
      expect([await seen(a, it), await seen(b, it), await seen(c, it)]).toEqual([text, text, text]);
      expect((await mailbox(b)).length + (await whole(personAt(env, b.num))).split(text).length).toBeGreaterThan(1); // the copy of its author too
      expect([await isShut(env.FILES, file.print), await env.FILES.head(file.key) !== null]).toEqual([false, true]);
      expect((await logOf(a)).find((row) => row.on === slip.number && row.act.startsWith('gave the item back'))).toMatchObject({ who: a.name, why: 'They pressed the wrong line' });
      expect((await c.ask('GET /api/reports')).body.rows.find((row) => row.id === slip.id)).toMatchObject({ state: 'open', answer: null });
      expect((await free(a, one)).body).toMatchObject({ error: 'BAD_REQUEST', why: 'verdict' });
      expect((await judge(a, one, { verdict: 'nothing', why: 'Fine' })).body.state).toBe('closed');
      expect(await seen(c, it)).toBe(text);
    } finally { spy.mockRestore(); }
  });
  it('is over once the police know: nothing gives the item back, and its words have left', async () => {
    const [a, b, c] = await three(), text = word(), it = await post(b, await conference(a), `T ${text}`, text), { id: one } = await caseOf(a, await reported(c, it, 'child'));
    await judge(a, one, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
    expect((await free(a, one)).body).toMatchObject({ error: 'CHANGED', why: 'sealed' });
    await settle(b, c);
    expect([await seen(b, it), (await whole(conferenceAt(env, it.conference))).includes(text), (await read(a, one)).sealed?.held]).toEqual([404, false, undefined]);
  });
  it('is not offered for an item that the operator sealed by hand', async () => {
    const [a, b, c] = await three(), it = await post(b, await conference(a), 'By hand', word()), { id: one } = await caseOf(a, await reported(c, it, 'illegal'));
    expect((await free(a, one)).body).toMatchObject({ error: 'BAD_REQUEST', why: 'verdict' });
    await judge(a, one, { verdict: 'seal', why: 'The law asks it' });
    expect((await free(a, one)).body).toMatchObject({ error: 'CHANGED', why: 'sealed' });
    expect(await seen(b, it)).toBe(404);
  });
  it('gives back a letter in every MailBox, a line of chat and a profile', async () => {
    const [a, b, c] = await three(), words = [word(), word(), word()] as const, mail = await letter(b, c, words[0], words[0]);
    const room = (await a.ask('POST /api/rooms', {}, { name: 'Open', about: '', hidden: false, invite: [] })).body.id;
    const { n } = (await b.ask('POST /api/rooms/:id/lines', { id: room }, { id: id(), text: words[1] })).body as { n: number };
    await b.ask('PUT /api/people/me', {}, { name: b.name, location: '', about: words[2], picture: null });
    const look = async () => [(await c.ask('GET /api/mail/:id', { id: mail.id })).body.body === words[0], JSON.stringify((await c.ask('GET /api/rooms/:id', { id: room })).body.lines).includes(words[1]),
      (await c.ask('GET /api/people/:id', { id: b.num })).body.about === words[2]];
    expect(await look()).toEqual([true, true, true]);
    const all: Target[] = [mail, { kind: 'line', room, n }, { kind: 'profile', person: b.num }], cases: string[] = [];
    for (const target of all) cases.push((await caseOf(a, await reported(c, target, 'child'))).id);
    await settle(b, c);
    expect(await look()).toEqual([false, false, false]);
    for (const one of cases) expect((await free(a, one)).status).toBe(200);
    await settle(b, c);
    expect(await look()).toEqual([true, true, true]);
  });
  it('gives back every copy of one message, in two conferences and a MailBox', async () => {
    const [a, b, c] = await three(), text = word(), wheres = [await conference(a), await conference(a)];
    await sent(b, [{ kind: 'person', id: c.num, name: c.name }, ...wheres.map((where) => ({ kind: 'conference' as const, id: where, name: 'Talk' }))], text, text);
    await settle(b, c);
    const posts = [await postIn(c, wheres[0]!, text), await postIn(c, wheres[1]!, text)], { id: one } = await caseOf(a, await reported(c, posts[0]!, 'child'));
    await settle(b, c, b);
    expect([await seen(c, posts[0]!), await seen(c, posts[1]!)]).toEqual([404, 404]);
    await free(a, one); await settle(b, c, b);
    expect([await seen(c, posts[0]!), await seen(c, posts[1]!), (await mailbox(c)).some((row) => row.subject === text)]).toEqual([text, text, true]);
  });
  it('gives an older case its words back, and an item that was removed before stays removed', async () => {
    const [a, b, c] = await three(), d = await joined('Dana'), text = word(), it = await post(b, await conference(a), `T ${text}`, text);
    const old = (await caseOf(a, await reported(d, it, 'spam'))).id;
    await judge(a, old, { verdict: 'remove', why: 'Rude words' });
    const slip = await deskAt(env).report('desk', { id: c.num, name: c.name }, { id: id(), target: it, reason: 'child', note: '' },
      { about: { id: b.num, name: b.name }, at: Date.now(), title: `T ${text}`, text, around: [], files: [] }, 0) as unknown as { number: string };
    const one = (await caseOf(a, slip as never)).id;
    expect(await read(a, old)).toMatchObject({ item: null, withheld: true });
    await settle(b);
    expect(await seen(b, it)).toBe(404); // a removed post shows to its author, and a held one does not
    await free(a, one); await settle(b);
    const again = await read(a, old);
    expect([again.item?.text, again.removed, again.withheld]).toEqual([text, true, undefined]);
    expect([await seen(b, it), await seen(c, it)]).toEqual([text, 404]);
    await judge(a, old, { verdict: 'restore', why: 'A second look' }); await settle(b);
    expect(await seen(c, it)).toBe(text);
  });
  it('stays closed while another member reported the same item for the same reason', async () => {
    const [a, b, c] = await three(), d = await joined('Dana'), text = word(), it = await post(b, await conference(a), `T ${text}`, text);
    const item = { about: { id: b.num, name: b.name }, at: Date.now(), title: `T ${text}`, text, around: [], files: [] }, target = { kind: 'file' as const, file: 'file-1', in: { conference: it.conference, n: it.n } };
    const first = (await caseOf(a, await reported(c, it, 'child'))).id;
    const second = (await caseOf(a, await deskAt(env).report('desk', { id: d.num, name: d.name }, { id: id(), target, reason: 'child', note: '' }, item, 0) as never)).id;
    expect(second).not.toBe(first);
    expect((await free(a, first)).body).toMatchObject({ state: 'open', withheld: true });
    await settle(b, c);
    expect([await seen(a, it), await seen(b, it), (await read(a, first)).item]).toEqual([404, 404, null]);
    await free(a, second); await settle(b, c);
    expect([await seen(b, it), (await read(a, first)).withheld]).toEqual([text, undefined]);
  });
  it('keeps the other copy of one message closed when another report closes that copy', async () => {
    const [a, b, c] = await three(), d = await joined('Dana'), text = word(), wheres = [await conference(a), await conference(a)];
    await sent(b, wheres.map((where) => ({ kind: 'conference' as const, id: where, name: 'Talk' })), text, text);
    await settle(b);
    const [one, two] = [await postIn(c, wheres[0]!, text), await postIn(c, wheres[1]!, text)], item = { about: { id: b.num, name: b.name }, at: Date.now(), title: text, text, around: [], files: [] };
    const first = (await caseOf(a, await reported(c, one, 'child'))).id;
    await deskAt(env).report('desk', { id: d.num, name: d.name }, { id: id(), target: two, reason: 'child', note: '' }, item, 0);
    await settle(b, c);
    await free(a, first);
    await settle(b, c, b); await ring(conferenceAt(env, wheres[0]!), conferenceAt(env, wheres[1]!));
    expect([await seen(b, two), await seen(c, two)]).toEqual([404, 404]);
  });
  it('gives nothing back of somebody who left', async () => {
    const [a, b, c] = await three(), text = word(), it = await post(b, await conference(a), `T ${text}`, text), { id: one } = await caseOf(a, await reported(c, it, 'child'));
    await deskAt(env).forget('desk', b.num);
    expect((await free(a, one)).body.state).toBe('open');
    expect((await read(a, one)).item).toBeNull();
    expect(await inDesk((_, { storage }) => JSON.stringify(storage.sql.exec('SELECT * FROM cases WHERE id = ?', one).toArray()).includes(text))).toBe(false);
  });
  it('is held again by a new report after it came back', async () => {
    const [a, b, c] = await three(), text = word(), it = await post(b, await conference(a), `T ${text}`, text), slip = await reported(c, it, 'child');
    await free(a, (await caseOf(a, slip)).id);
    // What closed it may still be on its way when it opens. The last word is « open », whatever the order.
    await settle(b, c); await ring(conferenceAt(env, it.conference));
    expect(await seen(c, it)).toBe(text);
    const next = await reported(c, it, 'child');
    expect(next.number).toBe(slip.number); // it meets the first report in its case
    await settle(b, c);
    expect([await seen(b, it), await seen(c, it), (await caseOf(a, next)).state]).toEqual([404, 404, 'sealed']);
    expect((await letters()).filter((one) => one.subject.includes(slip.number)).length).toBeGreaterThan(0);
  });
});

it('a held line of chat opens by « free » alone, and a sealed one by nothing', async () => {
  const [a, b] = await three(), room = (await a.ask('POST /api/rooms', {}, { name: 'Open', about: '', hidden: false, invite: [] })).body.id, at = roomAt(env, room), text = word();
  const { n } = (await b.ask('POST /api/rooms/:id/lines', { id: room }, { id: id(), text })).body as { n: number };
  const shows = async () => JSON.stringify((await b.ask('GET /api/rooms/:id', { id: room })).body.lines).includes(text);
  expect([await at.shut(room, n, 'free'), await shows(), await at.shut(room, n, 'hold'), await shows()]).toEqual([true, true, true, false]);
  for (const how of ['open', 'fold', 'remove'] as const) expect(await at.shut(room, n, how)).toMatchObject({ refused: 'CHANGED' });
  expect([await shows(), await at.shut(room, n, 'free'), await shows()]).toEqual([false, true, true]);
  await at.shut(room, n, 'seal');
  expect([await at.shut(room, n, 'free'), await shows()]).toMatchObject([{ refused: 'CHANGED' }, false]);
});
