// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import { personAt } from '../../workers/bbs/src/ask';
import type { Incoming, Part } from '../../workers/bbs/src/inside';
import type { SortBy } from '../../workers/bbs/src/shapes/base';
import { DAY, env, HOUR, member, visitor, type Member } from '../kit';
import { vi } from 'vitest';
import { box, draft, drafts, file, got, history, inside, marks, newId, place, playFiles, playRooms, ready, room, save, settle, to, wireOf, write } from './kit';

let a: Member, b: Member, c: Member;
beforeEach(async () => { holdClock(); playRooms(); [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]); });
afterEach(letGo);
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const letter = (n: number, more: Partial<Incoming> = {}): Incoming => ({ id: `l-${crypto.randomUUID()}`, from: { id: a.num, name: a.name }, to: [to(b)], cc: [], subject: `Letter ${n}`, body: 'Text',
  files: [], parent: null, priority: 'normal', at: 1e12 + n, ...more });
const receive = (m: Member, one: Incoming) => personAt(env, m.num).receive(m.num, one);
const folder = async (m: Member, name: string, parent: string | null = null) => (await m.ask('POST /api/mail/folders', {}, { name, parent })).body.id;
const folders = async (m: Member) => (await m.ask('GET /api/mail/folders')).body.rows;
const unread = (m: Member) => inside(m, (object) => (object.glance!() as { unread: number }).unread);
const tables = (m: Member) => inside(m, (_, { storage }) => JSON.stringify(['letters', 'copies', 'drafts', 'mail_history', 'named',
  'correspondents'].map((t) => storage.sql.exec(`SELECT * FROM ${t}`).toArray())));
/** How many pages of the index of this member hold a word. A word that was taken out stays there until its page is written again. */
const pages = (m: Member, word: string) => inside(m, (_, { storage }) => storage.sql.exec<{ block: ArrayBuffer }>('SELECT block FROM letter_words_data').toArray()
  .filter((r) => new TextDecoder('latin1').decode(r.block).includes(word)).length);
const ring = async (m: Member) => { await runInDurableObject(personAt(env, m.num), (object) => object.alarm()); };

describe('the orders of the list', () => {
  it('sorts the whole list by each heading and turns it over, beyond the first page, while letters arrive', async () => {
    const names = ['Élan', 'bo', 'Zoe', 'ada'];
    const seventy = Array.from({ length: 70 }, (_, i) => letter(i,
      { from: { id: a.num, name: names[i % 4]! }, subject: `S${String((i * 37) % 70).padStart(2, '0')}`, body: 'x'.repeat((i * 13) % 70) }));
    await inside(b, (object, { storage }) => storage.transactionSync(() => { for (const one of seventy) object.receive!(b.num, one); }));
    const all = async (sort?: SortBy, down?: boolean, between?: () => Promise<unknown>) => {
      const first = (await b.ask('GET /api/mail', {}, { sort, down })).body;
      expect(first.rows).toHaveLength(50);
      await between?.();
      return [...first.rows, ...(await b.ask('GET /api/mail', {}, { sort, down, next: first.next! })).body.rows];
    };
    const subjects = (await all('subject')).map((r) => r.subject);
    expect(subjects).toEqual([...subjects].sort());
    expect((await all('subject', true)).map((r) => r.subject)).toEqual([...subjects].reverse());
    const sizes = (await all('size')).map((r) => r.size);
    expect(sizes).toEqual([...sizes].sort((x, y) => x - y));
    expect([...new Set((await all('who')).map((r) => r.who))]).toEqual(['ada', 'bo', 'Élan', 'Zoe']);
    const dates = (await all()).map((r) => r.at);
    expect(dates).toEqual([...dates].sort((x, y) => y - x));
    expect((await all('at')).map((r) => r.at)).toEqual([...dates].reverse());
    // A new letter goes to its place, and the second page neither skips nor repeats a row.
    const kept = await all('at', true, () => receive(b, letter(999)));
    expect(new Set(kept.map((r) => r.id)).size).toBe(70);
    expect((await b.ask('GET /api/mail', {}, { sort: 'who', next: '["x"]' })).status).toBe(400);
  });
  it('each order is served by its own index', async () => {
    // The question that the list really asks of the store: each heading, both ways, the first page and the one after a row.
    const row = { at: [5, 'x'], who: ['a', 5, 'x'], subject: ['a', 5, 'x'], size: [1, 5, 'x'] } as const;
    const plans = await inside(b, (object, { storage }) => {
      const proto = Object.getPrototypeOf(storage.sql) as SqlStorage, real = proto.exec, asked: [string, SqlStorageValue[]][] = [];
      const heard = vi.spyOn(proto, 'exec').mockImplementation(function (this: SqlStorage, sql: string, ...given: SqlStorageValue[]) {
        asked.push([sql, given]);
        return real.call(this, sql, ...given);
      } as never);
      const plan = (sort: SortBy, down: boolean, next?: string): [SortBy, string] => {
        asked.length = 0;
        object.mail!(b.num, { sort, down, next });
        const [sql, given] = asked.find(([one]) => one.includes('FROM letters WHERE box = ?'))!;
        return [sort, real.call(storage.sql, `EXPLAIN QUERY PLAN ${sql}`, ...given).toArray().map((r) => String(r['detail'])).join(' ')];
      };
      try {
        return (['at', 'who', 'subject', 'size'] as const).flatMap((sort) => [false, true].flatMap((down) => [plan(sort, down), plan(sort, down, JSON.stringify(row[sort]))]));
      } finally { heard.mockRestore(); }
    });
    expect(plans).toHaveLength(16);
    for (const [sort, plan] of plans) { expect(plan).toContain(`USING INDEX letters_${sort} `); expect(plan).not.toContain('TEMP B-TREE'); }
  });
  it('shows nothing to a visitor, and another member finds no letter by its number', async () => {
    const one = letter(1);
    await receive(b, one);
    expect((await visitor.ask('GET /api/mail')).status).toBe(401);
    expect((await c.ask('GET /api/mail/:id', { id: one.id })).status).toBe(404);
    expect(await personAt(env, b.num).mail(c.num, {})).toMatchObject({ refused: 'NOT_FOUND' });
  });
});

describe('what arrives', () => {
  it('is kept once for each number, and the unread count follows', async () => {
    const one = letter(1);
    expect([await receive(b, one), await receive(b, one), await receive(b, { ...one, body: 'Other' })]).toEqual(['kept', 'kept', 'kept']);
    expect([(await got(b)).length, await unread(b)]).toEqual([1, 1]);
    await b.ask('POST /api/mail/:id/read', { id: one.id }, { read: true });
    expect(await unread(b)).toBe(0);
    await b.ask('POST /api/mail/:id/read', { id: one.id }, { read: false });
    expect(await unread(b)).toBe(1);
  });
  it('from somebody that this member blocked, it is said to be kept and is nowhere, but the board always passes', async () => {
    await personAt(env, b.num).block(b.num, a.num, a.name);
    const sent = await write(a, { to: [to(b)] });
    await settle(a, b);
    expect((await got(b))).toEqual([]);
    expect(await history(a, sent.id)).toContain('delivered Bo Finch');
    await receive(b, letter(1, { from: { id: 'board', name: 'The board' }, board: true }));
    expect((await got(b))).toMatchObject([{ who: 'The board' }]);
  });
  it('to somebody who has no name yet, it is not found', async () => {
    expect(await receive(await member('', { standing: 'new' }), letter(1))).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('a new member finds the welcome of the board, in their language', async () => {
    const d = await member('Dee Gull', { lang: 'fr' });
    await inside(d, (object, { storage }) => storage.transactionSync(() => object.joined!()));
    const { body } = await d.ask('GET /api/mail/:id', { id: 'welcome' });
    expect(body).toMatchObject({ from: { id: 'board', name: env.BOARD }, unread: true, bcc: [], way: 'in' });
    expect(body.subject).toContain('Bienvenue');
    expect(body.body).toContain('Dee Gull');
    expect((await d.ask('POST /api/drafts/answer', {}, { parent: { kind: 'letter', id: 'welcome' }, to: 'sender', quote: false })).body.to).toEqual([]);
  });
  it('a new member is greeted by a person, and an answer goes to that person', async () => {
    const f = await member('Fay Reed', { lang: 'en' });
    const greets = (num: string, name: string) => inside(f, (object, { storage }) => {
      Object.defineProperty(object, 'env', { value: { ...(object as unknown as { env: object }).env, GREETER: num, GREETER_NAME: name }, configurable: true });
      storage.transactionSync(() => object.joined!());
    });
    await greets(a.num, a.name);
    const [row] = await box(f), { body } = await f.ask('GET /api/mail/:id', { id: row!.id });
    expect(body).toMatchObject({ from: { id: a.num, name: a.name }, unread: true, way: 'in' });
    expect(body.body).toContain('Fay Reed');
    expect(body.body.trimEnd().endsWith(a.name)).toBe(true);
    expect((await f.ask('POST /api/drafts/answer', {}, { parent: { kind: 'letter', id: row!.id }, to: 'sender', quote: false })).body.to).toMatchObject([{ kind: 'person', id: a.num }]);
    // The person who greets is not greeted by themselves, and a setting without a name counts for nothing.
    await greets(f.num, 'Fay Reed');
    expect((await f.ask('GET /api/mail/:id', { id: 'welcome' })).body.from).toMatchObject({ id: 'board' });
  });
  it('an invitation is laid inside the change of another layer, with its answer, and asks for no receipt', async () => {
    const invitation = { kind: 'date', id: `tea.${a.num}` } as const, one = letter(1, { invitation, to: [to(b)] });
    await inside(b, (object, { storage }) => storage.transactionSync(() => object.receive!(b.num, one)));
    await b.ask('POST /api/mail/:id/read', { id: one.id }, { read: true });
    expect((await b.ask('GET /api/mail/:id', { id: one.id })).body.invitation).toEqual({ ...invitation, answered: null });
    expect(await inside(b, (_, { storage }) => storage.sql.exec("SELECT 1 FROM owed WHERE kind = 'mail:happened'").toArray())).toEqual([]);
  });
});

describe('folders and the trash', () => {
  it('a folder is made once, holds others, never goes inside itself, and says its count', async () => {
    const boats = await folder(b, 'Boats'), wood = await folder(b, 'Wood', boats), one = letter(1);
    expect(await folder(b, 'Boats')).toBe(boats);
    await receive(b, one);
    await b.ask('POST /api/mail/move', {}, { ids: [one.id], folder: wood });
    expect(await folders(b)).toMatchObject([{ id: boats, count: 0 }, { id: wood, parent: boats, count: 1, unread: 1 }, { id: 'trash', count: 0 }]);
    expect((await b.ask('POST /api/mail/move', {}, { ids: [boats], folder: wood })).status).toBe(400);
    expect((await b.ask('PUT /api/mail/folders/:id', { id: wood }, { name: 'Oak' })).body.name).toBe('Oak');
    expect((await box(b, { folder: wood })).map((r) => r.id)).toEqual([one.id]);
    expect((await got(b))).toEqual([]);
    expect((await c.ask('POST /api/mail/folders', {}, { name: 'X', parent: boats })).status).toBe(404);
  });
  it('a letter that is deleted comes back where it was, and the copy of the other person does not change', async () => {
    const sent = await write(a, { to: [to(b)] }), id = wireOf(sent.id);
    await settle(a, b);
    const boats = await folder(b, 'Boats');
    await b.ask('POST /api/mail/move', {}, { ids: [id], folder: boats });
    for (let i = 0; i < 2; i++) await b.ask('POST /api/mail/delete', {}, { ids: [id] });
    expect((await box(b, { folder: 'trash' }))).toMatchObject([{ id, gone: Date.now() }]);
    expect(await unread(b)).toBe(0);
    await a.ask('POST /api/mail/delete', {}, { ids: [sent.id] });
    expect((await b.ask('GET /api/mail/:id', { id })).status).toBe(200);
    await b.ask('POST /api/mail/restore', {}, { ids: [id] });
    expect((await box(b, { folder: boats })).map((r) => r.id)).toEqual([id]);
    expect((await b.ask('POST /api/mail/delete', {}, { ids: ['l-nothing'] })).status).toBe(404);
  });
  it('a folder asks twice, takes everything inside along, and gives it all back', async () => {
    const boats = await folder(b, 'Boats'), wood = await folder(b, 'Wood', boats), one = letter(1), two = letter(2);
    await receive(b, one); await receive(b, two);
    await b.ask('POST /api/mail/move', {}, { ids: [one.id], folder: boats }); await b.ask('POST /api/mail/move', {}, { ids: [two.id], folder: wood });
    expect((await b.ask('DELETE /api/mail/folders/:id', { id: boats }, {})).body).toEqual({ inside: 3, done: false });
    expect((await folders(b)).find((f) => f.id === boats)!.parent).toBeNull();
    expect((await b.ask('DELETE /api/mail/folders/:id', { id: boats }, { sure: true })).body).toEqual({ inside: 3, done: true });
    expect((await folders(b)).find((f) => f.id === boats)).toMatchObject({ parent: 'trash', gone: Date.now() });
    expect(await unread(b)).toBe(0);
    later(29 * DAY);
    await ring(b);
    await b.ask('POST /api/mail/restore', {}, { ids: [boats] });
    expect([await unread(b), (await box(b, { folder: wood })).length]).toEqual([2, 1]);
  });
  it('after 30 days everything in the trash leaves for good, with its marks and its words, and nothing late brings it back', async () => {
    const map = file('map'), boats = await folder(b, 'Boats'), one = letter(1, { files: [map] }), two = letter(2), id = newId();
    await env.FILES.put(map.key, 'x'); await env.FILES.put(`holds/${map.key}/${b.num}.${one.id}`, '');
    await receive(b, one); await receive(b, two); await save(b, draft(id));
    await b.ask('POST /api/mail/move', {}, { ids: [one.id], folder: boats });
    await b.ask('DELETE /api/mail/folders/:id', { id: boats }, { sure: true });
    await b.ask('POST /api/mail/delete', {}, { ids: [two.id, id] });
    const found = () => inside(b, (_, { storage }) => storage.sql.exec("SELECT rowid FROM letter_words WHERE letter_words MATCH 'text'").toArray().length);
    expect(await found()).toBe(2);
    later(30 * DAY);
    await ring(b); await ring(b);
    expect(await found()).toBe(0);
    expect(await box(b, { folder: 'trash' })).toEqual([]);
    expect((await folders(b)).map((f) => f.id)).toEqual(['trash']);
    expect([(await marks(map)).length, await env.FILES.head(map.key)]).toEqual([0, null]);
    expect((await save(b, draft(id))).body).toMatchObject({ why: 'closed' });
    expect(await receive(b, one)).toBe('kept');
    expect(await got(b)).toEqual([]);
  });
  it('a draft goes to the trash and comes back, and writing in it takes it out', async () => {
    const id = newId();
    await save(a, draft(id));
    await a.ask('POST /api/mail/delete', {}, { ids: [id] });
    expect([(await drafts(a)).length, (await box(a, { folder: 'trash' })).length]).toEqual([0, 1]);
    await save(a, draft(id, { rev: 1, body: 'Again' }));
    expect([(await drafts(a)).length, (await box(a, { folder: 'trash' })).length]).toEqual([1, 0]);
  });
});

describe('the search', () => {
  it('finds received and sent letters and their files, says where they are, and leaves the trash alone', async () => {
    const map = { ...file('map', 'harbour chart.txt'), about: 'the old lighthouse' }, one = letter(1, { subject: 'Marée haute', body: 'The lighthouse is on.' }), two = letter(2, { files: [map] }),
      three = letter(3, { body: 'lighthouse' });
    for (const l of [one, two, three]) await receive(b, l);
    const boats = await folder(b, 'Boats');
    await b.ask('POST /api/mail/move', {}, { ids: [one.id], folder: boats });
    await b.ask('POST /api/mail/delete', {}, { ids: [three.id] });
    const find = async (q: string, only?: 'files') => await personAt(env, b.num).search(b.num, q, 20, only) as unknown as { subject: string; place: string; target: { kind: string }; piece: string;
      who: string }[];
    expect((await find('MAREE'))).toMatchObject([{ subject: 'Marée haute', place: 'MailBox › Boats', who: 'Ada Lark', target: { kind: 'letter', id: one.id } }]);
    expect((await find('lighthouse')).map((h) => h.target.kind)).toEqual(['file', 'letter']);
    expect((await find('lighthouse', 'files'))).toMatchObject([{ target: { kind: 'file', file: 'map', in: { letter: two.id } }, subject: 'harbour chart.txt', piece: 'the old lighthouse' }]);
    expect(await find('" OR *')).toEqual([]);
  });
});

describe('what the operator decides', () => {
  it('a letter that is removed leaves every copy, blind ones too, comes back whole, and a sealed one keeps no word', async () => {
    await playFiles(a);
    const map = file('map');
    await ready(a, map);
    const sent = await write(a, { to: [to(b)], bcc: [to(c)], files: ['map'], body: 'Very secret words' }), id = wireOf(sent.id),
      status = async () => [(await a.ask('GET /api/mail/:id', { id: sent.id })).status, (await b.ask('GET /api/mail/:id', { id })).status, (await c.ask('GET /api/mail/:id', { id })).status],
      // What the layer of the files may open. The downloads are tested with a played one: test/files.
      given = () => Promise.all([[a, sent.id], [b, id], [c, id]].map(([m, l]) => inside(m as Member, (object) => (object.filesOf!({ letter: l }) as { files: unknown[] } | null)?.files.length ?? null)));
    await settle(a, b, c);
    expect(await personAt(env, b.num).letterFor(b.num, id)).toMatchObject({ about: { id: a.num }, title: 'Tides', text: 'Very secret words', around: [], files: [{ id: 'map' }], to: [to(b)] });
    expect(await personAt(env, a.num).letterFor(a.num, id)).toMatchObject({ refused: 'NOT_FOUND' });
    for (let i = 0; i < 2; i++) expect(await personAt(env, a.num).shutLetter(a.num, id, 'remove')).toBe(true);
    await settle(a, b, c);
    expect([await status(), await given()]).toEqual([[404, 404, 404], [null, null, null]]);
    await personAt(env, a.num).shutLetter(a.num, id, 'open');
    await settle(a, b, c);
    expect([await status(), await given()]).toEqual([[200, 200, 200], [1, 1, 1]]);
    for (const m of [a, b, c]) expect(await pages(m, 'secret'), m.name).toBeGreaterThan(0);
    await personAt(env, a.num).shutLetter(a.num, id, 'seal');
    await settle(a, b, c);
    await settle(a, b, c);
    for (const m of [a, b, c]) expect(await tables(m)).not.toContain('secret');
    later(2 * HOUR);
    await settle(a, b, c);
    for (const m of [a, b, c]) expect(await pages(m, 'secret'), m.name).toBe(0);
    expect((await marks(map))).toEqual([`${a.num}.uploads`]);
    expect(await personAt(env, b.num).letterFor(b.num, id)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await personAt(env, a.num).shutLetter(a.num, id, 'open')).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('a letter that is opened again comes back at the top when its folder has left meanwhile', async () => {
    const boats = await folder(b, 'Boats'), sent = await write(a, { to: [to(b)] }), id = wireOf(sent.id);
    await settle(a, b);
    const at = () => inside(b, (_, { storage }) => storage.sql.exec('SELECT box, shut FROM letters WHERE id = ?', id).one());
    expect((await b.ask('POST /api/mail/move', {}, { ids: [id], folder: boats })).status).toBe(200);
    await personAt(env, a.num).shutLetter(a.num, id, 'remove');
    await settle(a, b);
    expect(await at()).toEqual({ box: 'shut', shut: 'remove' });
    expect((await b.ask('POST /api/mail/delete', {}, { ids: [boats] })).status).toBe(200);
    await personAt(env, a.num).shutLetter(a.num, id, 'open');
    await settle(a, b);
    expect(await at()).toEqual({ box: 'mailbox', shut: null });
  });
  it('a post that is sealed takes the words out of the letter of its author, and of the draft that came back', async () => {
    room('c-harbour', 'Harbour Watch');
    await write(a, { to: [place('c-harbour')], body: 'Very secret words' });
    await settle(a);
    await personAt(env, a.num).decided(a.num, { conference: 'c-harbour', name: 'Harbour Watch', n: 1, state: 'refused', why: 'No', by: { id: c.num, name: c.name }, at: Date.now() });
    expect(await drafts(a)).toHaveLength(1);
    for (let i = 0; i < 2; i++) expect(await personAt(env, a.num).sealPosted(a.num, 'c-harbour', 1, 'seal')).toBe(true);
    expect(await tables(a)).not.toContain('secret');
    expect(await personAt(env, a.num).sealPosted(a.num, 'c-harbour', 2, 'seal')).toMatchObject({ refused: 'NOT_FOUND' });
  });
});

describe('the end of an account', () => {
  it('the name leaves every letter, history and draft of the others, and the letters stay', async () => {
    const sent = await write(a, { to: [to(b), to(c)] }), id = wireOf(sent.id);
    await settle(a, b, c);
    await b.ask('POST /api/mail/:id/read', { id }, { read: true });
    await write(b, { to: [to(a)] });
    await save(a, draft(newId(), { to: [to(b)], subject: 'Draft' }));
    await settle(a, b);
    expect(await inside(b, (_, { storage }) => storage.sql.exec("SELECT id FROM traces WHERE place = 'person' ORDER BY id").toArray().map((r) => r.id))).toEqual([a.num, c.num].sort());
    for (const m of [a, c]) {
      const said = await personAt(env, m.num).forget(m.num, b.num) as { gone: number; more: boolean };
      expect([said.gone > 0, said.more]).toEqual([true, false]);
      expect(await personAt(env, m.num).forget(m.num, b.num)).toMatchObject({ gone: 0, more: false });
      expect(await tables(m)).not.toMatch(new RegExp(`${b.num}|Bo Finch`));
    }
    expect((await got(a))).toMatchObject([{ who: 'Former member', subject: 'Tides' }]);
    expect((await a.ask('GET /api/mail/:id', { id: sent.id })).body.to).toMatchObject([{ id: '', name: 'Former member' }, to(c)]);
    expect((await drafts(a))).toMatchObject([{ to: [{ id: '', name: 'Former member' }] }]);
  });
  it('an invitation loses the number of the member who made it, and the letter stays', async () => {
    const one = letter(1, { invitation: { kind: 'date', id: `tea.${a.num}` } }), other = letter(2, { invitation: { kind: 'date', id: `tea.${c.num}` } });
    await receive(b, one); await receive(b, other);
    await personAt(env, b.num).forget(b.num, a.num);
    expect(await tables(b)).not.toContain(a.num);
    expect((await b.ask('GET /api/mail/:id', { id: one.id })).body.invitation).toBeUndefined();
    expect((await b.ask('GET /api/mail/:id', { id: other.id })).body.invitation).toMatchObject({ kind: 'date', id: `tea.${c.num}` });
  });
  it('a page of the copy ends by its size, so that long letters never fill the memory, and each one is there once', async () => {
    const long = 'x'.repeat(200_000), ids = [1, 2, 3, 4, 5, 6, 7].map((n) => letter(n, { body: long })), found = { letters: [] as string[], drafts: [] as string[] };
    for (const one of ids) await receive(b, one);
    const own = await Promise.all(ids.map(async () => { const id = newId(); await save(b, draft(id, { body: long })); return id; }));
    for (const name of ['letters', 'drafts'] as const) for (let next: string | null = null, turn = 0; turn < 9; turn++) {
      const page: Part = await inside(b, (object) => (object.parts!() as Record<string, (n: string | null) => Promise<Part>>)[name]!(next));
      expect(page.rows.length).toBeLessThanOrEqual(5);
      found[name].push(...page.rows.map((r) => (r.value as { id: string }).id));
      if ((next = page.next) === null) break;
    }
    expect(found.letters.filter((id) => id !== 'welcome')).toEqual(ids.map((one) => one.id));
    expect(found.drafts).toEqual([...own].sort());
  });
  it('gives letters, drafts and folders to the copy of the account, and lets go of every file', async () => {
    await playFiles(a, b);
    const map = file('map');
    await ready(a, map);
    const sent = await write(a, { to: [to(b)], bcc: [to(c)], files: ['map'] });
    await settle(a, b, c);
    await folder(b, 'Boats');
    await save(b, draft(newId()));
    const part = async (m: Member, name: string) => await inside(m, (object) => (object.parts!() as Record<string, (n: null) => Promise<Part>>)[name]!(null));
    expect((await part(b, 'letters'))).toMatchObject({ rows: [{ kind: 'letter', value: { id: wireOf(sent.id), bcc: [], folder: 'MailBox' }, files: [{ id: 'map' }] }], files: [], next: null });
    expect((await part(a, 'letters')).rows[0]!.value).toMatchObject({ bcc: [to(c)] });
    expect((await part(b, 'drafts')).rows).toMatchObject([{ kind: 'draft', value: { subject: 'Tides' } }]);
    expect((await part(b, 'folders')).rows).toMatchObject([{ kind: 'folder', value: { name: 'Boats' } }]);
    const visit = (m: Member) => inside(m, (object) => (object.visits!() as Record<string, (who: string, signal: AbortSignal) => Promise<unknown>>)['letters-files']!(m.num,
      new AbortController().signal));
    expect([await visit(b), await visit(b)]).toEqual([{ gone: 1, more: false }, { gone: 0, more: false }]);
    expect((await marks(map)).some((m) => m.startsWith(b.num))).toBe(false);
    expect(await env.FILES.head(map.key)).not.toBeNull();
  });
  it('somebody who leaves with more letters with files than one visit takes is visited until no file has their mark', async () => {
    const all = Array.from({ length: 51 }, (_, i) => file(`f-${i}`));
    for (const [i, one] of all.entries()) { await env.FILES.put(one.key, 'hello world'); await receive(b, letter(i, { files: [one] })); }
    const visit = () => inside(b, (object) => (object.visits!() as Record<string, (who: string, signal: AbortSignal) => Promise<{ gone: number; more: boolean }>>)['letters-files']!(b.num,
      new AbortController().signal));
    let gone = 0;
    for (let more = true; more;) { const said = await visit(); gone += said.gone; more = said.more; }
    expect(gone).toBe(51);
    expect(await Promise.all(all.map(async (one) => [await marks(one), await env.FILES.head(one.key)]))).toEqual(all.map(() => [[], null]));
  });
  it('the words are made again after a copy came back', async () => {
    await receive(b, letter(1, { body: 'lighthouse' }));
    await inside(b, (object, { storage }) => storage.transactionSync(() => object.opening!({ erased: [], highest: {} })));
    expect(await personAt(env, b.num).search(b.num, 'lighthouse', 5)).toEqual([]);
    later(HOUR);
    await ring(b);
    expect(await personAt(env, b.num).search(b.num, 'lighthouse', 5)).toHaveLength(1);
  });
});
