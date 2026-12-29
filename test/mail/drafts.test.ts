// follows: proof
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import { directoryAt } from '../../workers/bbs/src/ask';
import { Person } from '../../workers/bbs/src/index';
import type { Post } from '../../workers/bbs/src/shapes/conf';
import { env, member, visitor, type Member } from '../kit';
import { box, draft, drafts, file, got, inside, listed, newId, place, playFiles, playRooms, ready, room, save, sendDraft, settle, to, uploads, wireOf, write } from './kit';

let a: Member, b: Member, c: Member;
beforeEach(async () => { holdClock(); playRooms(); [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]); });
afterEach(letGo);
const seat = (conference: string, name: string, parent: string | null = null) => ({ conference, name, parent, last: 0, hidden: false, role: 'contributor' as const });
/** What the page proposes for these letters. A conference that takes over three seconds to answer is left out of that one list. On a computer that is busy, this test asks again. */
async function proposed(q: string, many: number) {
  const ask = async () => (await a.ask('GET /api/address', {}, { q })).body.rows;
  let rows = await ask();
  for (let again = 0; again < 5 && rows.length < many; again++) rows = await ask();
  return rows;
}

describe('a draft', () => {
  it('is there on another device with its text, its blanks and its files, and is marked as a draft', async () => {
    await playFiles(a);
    await ready(a, file('map'));
    uploads.open.add('film');
    const id = newId(), one = draft(id, { to: [to(b)], subject: 'Tides', body: '  High water\n\n', files: ['map', 'film'], typed: { to: 'Cy', cc: '', bcc: '' } });
    expect((await save(a, one)).body).toEqual({ rev: 1 });
    const seen = (await a.ask('GET /api/drafts/:id', { id })).body;
    expect(seen).toMatchObject({ id, rev: 1, to: [to(b)], body: '  High water\n\n', typed: { to: 'Cy' }, files: ['map', 'film'] });
    expect(seen.attached.map((f) => [f.id, f.ready, f.type, f.path])).toEqual([['map', true, 'txt', `/files/drafts/${id}/map`], ['film', false, 'mp4', `/files/drafts/${id}/film`]]);
    expect((await box(a))[0]).toMatchObject({ id, way: 'draft', who: 'Bo Finch', subject: 'Tides', unread: false, files: 2, folder: 'mailbox' });
    expect((await got(b))).toEqual([]);
  });
  it('an older save never takes the place of a newer one, and the same save twice is one', async () => {
    const id = newId(), first = draft(id);
    expect([(await save(a, first)).body.rev, (await save(a, first)).body.rev]).toEqual([1, 1]);
    expect((await save(a, { ...first, rev: 1, body: 'From the phone' })).body.rev).toBe(2);
    const old = await save(a, { ...first, rev: 1, body: 'From the laptop' });
    expect([old.status, old.body.error, old.body.why]).toEqual([409, 'CHANGED', 'changed']);
    expect((await a.ask('GET /api/drafts/:id', { id })).body.body).toBe('From the phone');
  });
  it('many live side by side, and one that is thrown away never comes back', async () => {
    const [one, two] = [newId(), newId()];
    await save(a, draft(one, { subject: 'One' })); await save(a, draft(two, { subject: 'Two' }));
    expect((await drafts(a)).map((d) => d.subject).sort()).toEqual(['One', 'Two']);
    for (let i = 0; i < 2; i++) expect((await a.ask('DELETE /api/drafts/:id', { id: one })).status).toBe(200);
    expect((await save(a, draft(one, { subject: 'One' }))).body).toMatchObject({ error: 'CHANGED', why: 'closed' });
    expect((await sendDraft(a, one)).body).toMatchObject({ error: 'CHANGED', why: 'closed' });
    expect((await drafts(a)).map((d) => d.subject)).toEqual(['Two']);
  });
  it('counts the letters that wait once, however many times the page saves, and hears each letter that comes, is read or leaves', async () => {
    const id = newId(), asked: string[] = [];
    const waits = async (): Promise<number> => (await a.ask('GET /api/desk')).body.mail.unread, before = await waits();
    await write(b, { to: [to(a)] }); await settle(b, a);
    expect(await waits()).toBe(before + 1);
    await inside(a, (object, state) => {
      const { sql } = state.storage;
      Object.defineProperty(object, 'sql', { configurable: true, value: { exec: (text: string, ...given: unknown[]) => { asked.push(text); return sql.exec(text, ...given); } } });
    });
    for (let rev = 0; rev < 5; rev++) expect((await save(a, draft(id, { rev, body: `Line ${rev}` }))).body.rev).toBe(rev + 1);
    expect(asked.filter((text) => /COUNT\(\*\).*unread = 1/.test(text)).length).toBeLessThan(2);
    expect(asked.some((text) => text.includes('INTO drafts'))).toBe(true);
    const [one] = await got(a);
    await a.ask('POST /api/mail/:id/read', { id: one!.id }, { read: true });
    expect(await waits()).toBe(before);
    await save(a, draft(id, { rev: 5, body: 'Later' }));
    await a.ask('POST /api/mail/:id/read', { id: one!.id }, { read: false });
    expect(await waits()).toBe(before + 1);
    await save(a, draft(id, { rev: 6, body: 'Later still' }));
    await write(b, { to: [to(a)] }); await settle(b, a);
    expect(await waits()).toBe(before + 2);
  });
  it('a text that is too long is refused whole', async () => {
    const answer = await save(a, draft(newId(), { body: 'x'.repeat(200_001) }));
    expect([answer.status, answer.body.error]).toEqual([413, 'TOO_LARGE']);
  });
  it('opens for nobody else', async () => {
    const id = newId();
    await save(a, draft(id));
    expect((await b.ask('GET /api/drafts/:id', { id })).status).toBe(404);
    expect((await sendDraft(b, id)).status).toBe(404);
    expect((await visitor.ask('GET /api/drafts/:id', { id })).status).toBe(401);
  });
});

describe('the names', () => {
  it('two people and two conferences with one name both come, each with what tells them apart', async () => {
    const [x, y] = await Promise.all([member('Rose Bell'), member('Rose Bell')]), shown = async (q: string) => (await proposed(q, 2)).map((r) => [r.id, r.name, r.hint]).sort();
    await listed(x);
    await directoryAt(env).list('directory', y.num, { name: y.name, location: 'Pier', chat: true, online: null });
    expect(await shown('rose be')).toEqual([[x.num, 'Rose Bell', 'Harbour'], [y.num, 'Rose Bell', 'Pier']].sort());
    const all = [seat('c-north', 'North'), seat('c-south', 'South'), seat('c-newsnorth', 'Harbour News', 'c-north'), seat('c-newssouth', 'Harbour News', 'c-south')];
    for (const { conference, name } of all) room(conference, name);
    vi.spyOn(Person.prototype, 'places').mockImplementation(() => all);
    expect(await shown('harbour ne')).toEqual([['c-newsnorth', 'Harbour News', 'North'], ['c-newssouth', 'Harbour News', 'South']]);
  });
  it('a member who is not listed is found by the people who wrote with them, and by nobody else', async () => {
    await write(a, { to: [to(b)] });
    await settle(a, b);
    const find = async (m: Member, q: string) => (await m.ask('GET /api/address', {}, { q })).body.rows.map((r) => r.id);
    expect([await find(b, 'lark'), await find(a, 'finch'), await find(c, 'lark'), await find(a, 'ada')]).toEqual([[a.num], [b.num], [], [a.num]]);
  });
  it('a name that nobody has cannot be sent to, one that two share asks which one, and the text is kept', async () => {
    const [x, y] = await Promise.all([member('Kim Stone'), member('Kim Stone')]);
    await listed(x, y, b);
    const id = newId(), one = draft(id, { typed: { to: 'Nobody Here', cc: '', bcc: '' }, body: 'Kept' });
    await save(a, one);
    expect((await sendDraft(a, id)).body).toMatchObject({ error: 'BAD_REQUEST', why: 'who' });
    await save(a, { ...one, rev: 1, typed: { to: 'kim stone', cc: '', bcc: '' } });
    expect((await sendDraft(a, id, 2)).body).toMatchObject({ error: 'BAD_REQUEST', why: 'choose' });
    expect((await a.ask('GET /api/drafts/:id', { id })).body.body).toBe('Kept');
    await save(a, { ...one, rev: 2, typed: { to: 'bo finch', cc: '', bcc: '' } });
    expect((await sendDraft(a, id, 3)).status).toBe(200);
    await settle(a, b);
    expect((await got(b))).toHaveLength(1);
  });
  it('a message to nobody, one with no text and a number that belongs to nobody do not leave', async () => {
    const why = async (more: Parameters<typeof draft>[1]) => { const id = newId(); await save(a, draft(id, more)); const { body } = await sendDraft(a, id); return [body.error, body.why]; };
    expect(await why({})).toEqual(['BAD_REQUEST', 'who']);
    expect(await why({ to: [to(b)], body: '  \n' })).toEqual(['BAD_REQUEST', 'empty']);
    expect(await why({ to: [{ kind: 'person', id: `p_${'0'.repeat(32)}`, name: 'Ghost' }] })).toEqual(['BAD_REQUEST', 'who']);
    expect(await why({ to: [{ kind: 'conference', id: 'c-nowhere', name: 'Nowhere' }] })).toEqual(['CLOSED', 'closed']);
  });
});

describe('the answers', () => {
  const answer = (m: Member, parent: Parameters<typeof draft>[1] extends infer _ ? { kind: 'letter'; id: string } | { kind: 'post'; conference: string; n: number } : never,
    way: 'sender' | 'conference' | 'all' | 'forward', quote = true) =>
    m.ask('POST /api/drafts/answer', {}, { parent, to: way, quote });
  it('to a post: its author, its conference, then both, and each one reaches those people and nobody else', async () => {
    const harbour = room('c-harbour', 'Harbour Watch'), post = { n: 7, from: { id: a.num, name: a.name }, subject: 'Tides', body: 'Noon\n\nor later', at: 1, state: 'live',
      attached: [] } as unknown as Post;
    harbour.read.set(7, post);
    const parent = { kind: 'post', conference: 'c-harbour', n: 7 } as const, send = async (way: 'sender' | 'conference' | 'all') => {
      const { body: d } = await answer(b, parent, way);
      expect(d).toMatchObject({ subject: 'Re: Tides', body: '> Noon\n>\n> or later\n\n', parent });
      expect((await sendDraft(b, d.id)).status).toBe(200);
      await settle(b, a);
      return [(await got(a)).length, harbour.posts.length, (await got(c)).length];
    };
    expect([await send('sender'), await send('conference'), await send('all')]).toEqual([[1, 0, 0], [1, 1, 0], [2, 2, 0]]);
    expect(harbour.posts.map((p) => [p.parent, p.subject])).toEqual([[7, 'Re: Tides'], [7, 'Re: Tides']]);
  });
  it('to a letter: Re, Re(2), Re(3), to the sender or to all, never to a blind copy', async () => {
    const dee = await member('Dee Gull'), sent = await write(a, { to: [to(b)], cc: [to(c)], bcc: [to(dee)] });
    await settle(a, b, c);
    const all = (await answer(b, { kind: 'letter', id: wireOf(sent.id) }, 'all', false)).body;
    expect(all).toMatchObject({ subject: 'Re: Tides', to: [to(a)], cc: [to(c)], bcc: [], body: '' });
    // The copy of its author is the only one that names the blind copy.
    const own = (await answer(a, { kind: 'letter', id: sent.id }, 'all', false)).body;
    expect([own.to, own.cc, own.bcc]).toEqual([[to(b)], [to(c)], []]);
    const reply = async (m: Member, d: typeof all) => { await save(m, { ...draft(d.id), rev: 1, to: d.to, cc: d.cc, subject: d.subject, body: 'Yes', parent: d.parent });
      expect((await sendDraft(m, d.id, 2)).status).toBe(200); };
    await reply(b, all);
    await settle(b, a, c);
    expect((await got(c)).map((r) => r.subject).sort()).toEqual(['Re: Tides', 'Tides']);
    const first = (await got(a)).find((r) => r.subject === 'Re: Tides')!, two = (await answer(a, { kind: 'letter', id: first.id }, 'sender')).body;
    expect(two).toMatchObject({ subject: 'Re(2): Tides', to: [to(b)], cc: [] });
    await reply(a, two);
    await settle(a, b);
    const second = (await got(b)).find((r) => r.subject === 'Re(2): Tides')!;
    expect((await answer(b, { kind: 'letter', id: second.id }, 'sender')).body.subject).toBe('Re(3): Tides');
  });
  it('a forward names the author, takes the files along, and answers nobody', async () => {
    await playFiles(a, b);
    await ready(a, file('map'));
    const sent = await write(a, { to: [to(b)], files: ['map'] });
    await settle(a, b);
    const { body: d } = await answer(b, { kind: 'letter', id: wireOf(sent.id) }, 'forward', false);
    expect(d).toMatchObject({ subject: 'Fwd: Tides', to: [], parent: null, files: ['map'] });
    expect(d.body).toContain('From: Ada Lark');
    expect(d.attached).toMatchObject([{ id: 'map', ready: true }]);
    await save(b, { ...draft(d.id), rev: 1, to: [to(c)], subject: d.subject, body: d.body, files: d.files });
    expect((await sendDraft(b, d.id, 2)).status).toBe(200);
    await settle(b, c);
    expect((await got(c))).toMatchObject([{ who: 'Bo Finch', subject: 'Fwd: Tides', files: 1 }]);
  });
  it('a letter and a post that are not open to this member start nothing', async () => {
    const sent = await write(a, { to: [to(b)] });
    await settle(a, b);
    expect((await answer(c, { kind: 'letter', id: wireOf(sent.id) }, 'sender')).status).toBe(404);
    expect((await answer(c, { kind: 'post', conference: 'c-hidden', n: 1 }, 'all')).status).toBe(404);
  });
  it('a conference is proposed only to who may write there', async () => {
    room('c-harbour', 'Harbour Watch'); room('c-harbour2', 'Harbour News', { post: false });
    vi.spyOn(Person.prototype, 'places').mockImplementation(() => [seat('c-harbour', 'Harbour Watch'), seat('c-harbour2', 'Harbour News')]);
    expect(await proposed('harb', 1)).toMatchObject([{ ...place('c-harbour'), hint: '' }]);
  });
});
