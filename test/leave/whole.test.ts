// follows: proof, vault, need
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runInDurableObject } from 'cloudflare:test';
import { holdClock, letGo } from '#hub-core/check/cut';
import { drill, keptProblems } from '#hub-core/check/kept';
import { boardAt, deskAt } from '../../workers/bbs/src/ask';
import { viewOf } from '../../workers/bbs/src/leave/receipt';
import { FORMER } from '../../workers/bbs/src/shapes/base';
import { DAY, env, HOUR, letters, visitor, type Member } from '../kit';
import { quiet, receiptOf, textOf, unzip } from './play';
import { citizen, config, draft, everything, good, newId, pass, personRef, register, send, upload, type Citizen } from './town';

vi.setConfig({ testTimeout: 600_000, hookTimeout: 60_000 }); // the first object of a whole board starts slowly on a computer that is busy
beforeEach(async () => {
  holdClock(); quiet();
  Object.assign(env, { OPENING: 'open' });
  await runInDurableObject(boardAt(env), (object) => { (object as unknown as { env: object }).env = { ...env, OPENING: 'open' }; });
});
afterEach(letGo);

const settle = (ms = 60_000): Promise<void> => pass(ms, (at) => { vi.setSystemTime(at); });
let turn = 0;
/** A word that nothing else on the board holds, so that a search finds it in any store. */
const word = (of: string): string => `${of}zq${(++turn).toString(36)}${crypto.randomUUID().slice(0, 6).replace(/\d/g, 'k')}`;

/** Something of B in each part of the board, made by the doors, as a browser does it. */
async function life(a: Citizen, b: Citizen, c: Citizen) {
  const w = Object.fromEntries(['post', 'answered', 'sealed', 'sent', 'sentc', 'draft', 'about', 'place', 'line', 'private', 'date', 'shared', 'folder', 'note', 'gift', 'photo',
    'attached'].map((k) => [k, word(k)])) as Record<string, string>;
  for (const one of [a, b, c]) await good(one.ask('PUT /api/desk/settings', {}, { listed: true, online: true, chat: true }));
  const conf = await good(a.ask('POST /api/conferences', {}, { name: `Harbour ${word('conf')}`, about: 'Boats', parent: null, hidden: false, supervised: false })),
    to = [{ kind: 'conference', id: conf.id, name: conf.name }] as const;
  await good(a.ask('PUT /api/conferences/:id/rights', { id: conf.id }, { person: b.num, role: 'controller' }));
  await settle();
  const photo = await upload(b, `${w.photo}.png`), attached = await upload(b, `${w.attached}.png`), gift = await upload(b, `${w.gift}.png`), open = await upload(b, `${word('left')}.png`);
  await send(b, draft(to, 'Alone', w.post!)); await settle();
  await send(b, draft(to, 'Answered', w.answered!, { files: [attached.up] })); await settle();
  // It has bytes of its own: a seal closes every file that is the same.
  const evidence = await upload(b, `${word('evidence')}.txt`, new TextEncoder().encode(word('bytes')));
  await send(b, draft(to, 'Sealed', w.sealed!, { files: [evidence.up] })); await settle();
  const rows = (await good(a.ask('GET /api/conferences/:id/posts', { id: conf.id }, {}))).rows, n = (subject: string): number => rows.find((r) => r.subject === subject)!.n;
  await send(a, draft(to, 'Re: Answered', 'I answer you.', { parent: { kind: 'post', conference: conf.id, n: n('Answered') } })); await settle();
  const answer = (await good(a.ask('GET /api/conferences/:id/posts', { id: conf.id }, {}))).rows.find((r) => r.subject === 'Re: Answered')!;
  await send(b, draft([personRef(a)], 'A gift', w.sent!, { files: [gift.up] })); await settle();
  await send(b, draft([personRef(c)], 'To another', w.sentc!)); await settle();
  await send(a, draft([personRef(b)], 'To B', word('got'))); await settle();
  await send(c, draft([personRef(a)], 'About them', word('between'), { cc: [personRef(b)] })); await settle();
  const half = draft([personRef(a)], 'Half', w.draft!, { files: [open.up] });
  await good(b.ask('PUT /api/drafts/:id', { id: half.id }, half));
  await good(b.ask('PUT /api/people/me', {}, { name: b.name, location: w.place!, about: w.about!, picture: photo.up }));
  await good(b.ask('POST /api/mail/folders', {}, { name: w.folder!, parent: null }));
  const room = await good(a.ask('POST /api/rooms', {}, { name: 'The quay', hidden: false })),
    own = await good(b.ask('POST /api/rooms', {}, { name: `Ours ${word('own')}`, hidden: true, invite: [a.num, c.num] }));
  await settle();
  await good(b.ask('POST /api/rooms/:id/lines', { id: room.id }, { id: newId(), text: w.line! }));
  await good(b.ask('POST /api/rooms/:id/lines', { id: own.id }, { id: newId(), text: w.private! }));
  const invitation = (await good(a.ask('GET /api/invitations'))).rows.find((one) => one.room === own.id || one.name === own.name)!;
  await good(a.ask('POST /api/invitations/:id', { id: invitation.id }, { yes: true }));
  await good(a.ask('POST /api/rooms', {}, { name: 'For B', hidden: true, invite: [b.num] })); await settle();
  const date = { place: '', note: '', starts: Date.now() + 40 * DAY, ends: Date.now() + 40 * DAY + HOUR, day: null, zone: 'America/Toronto', colour: 1, invite: [] as string[] };
  const mine = newId(), shared = newId(), theirs = newId();
  await good(b.ask('PUT /api/dates/:id', { id: mine }, { ...date, id: mine, title: w.date!, invite: [a.num] }));
  await good(b.ask('PUT /api/dates/:id', { id: shared }, { ...date, id: shared, title: w.shared!, conference: conf.id }));
  await good(a.ask('PUT /api/dates/:id', { id: theirs }, { ...date, id: theirs, title: 'Of A', invite: [b.num] })); await settle();
  await good(b.ask('POST /api/dates/:id/answer', { id: `${theirs}.${a.num}` }, { answer: 'yes' }));
  await good(b.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: conf.id, name: conf.name, icon: 'news' }));
  await good(b.ask('POST /api/desk/marks', {}, { conference: conf.id, all: 2 }));
  await good(b.ask('PUT /api/desk/settings', {}, { look: 'office' }));
  await good(b.ask('POST /api/people/:id/block', { id: c.num }, undefined)); await good(c.ask('POST /api/people/:id/block', { id: b.num }, undefined));
  await good(a.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: String(n('Answered')) }, {}));
  await good(b.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: String(n('Alone')) }, {}));
  await good(c.ask('POST /api/reports', {}, { id: newId(), target: { kind: 'post', conference: conf.id, n: n('Alone') }, reason: 'spam', note: 'Look at this.' }));
  await good(b.ask('POST /api/reports', {}, { id: newId(), target: { kind: 'post', conference: conf.id, n: answer.n }, reason: 'other', note: w.note! }));
  const slip = await good(c.ask('POST /api/reports', {}, { id: newId(), target: { kind: 'post', conference: conf.id, n: n('Sealed') }, reason: 'child', note: 'Close this.' }));
  await settle(5 * 60_000);
  return { w, conf, room, own, slip, evidence, answered: n('Answered'), alone: n('Alone'), shared, theirs };
}
/** The stores that still hold one of these marks, each with the words around it. */
const left = (who: Citizen, words: Readonly<Record<string, string>>): Promise<string[]> => holding({ number: who.num, address: who.address, name: who.name, ...words });
const holding = async (marks: Readonly<Record<string, string>>): Promise<string[]> => {
  const inside = await everything();
  return Object.entries(marks).flatMap(([what, mark]) => drill(register, mark, inside).filter((one) => !/no line for it/.test(one)).map((one) => {
    const text = inside[one.split(' ')[1]!] ?? '', at = text.indexOf(mark);
    return `${what}: ${one} … ${text.slice(Math.max(0, at - 160), at + 60)}`;
  }));
};
const inDesk = <T>(read: (sql: SqlStorage) => T): Promise<T> => runInDurableObject(deskAt(env), (_, { storage }) => read(storage.sql));
const names = (rows: readonly { readonly who: string }[]): string[] => rows.map((r) => r.who);

/** The stores whose lines end by a job of their own class, each one with its test in the folder of its area. */
const ENDS: readonly string[] = ['Person.arrival', 'Person.sessions', 'Person.arrivals', 'Person.links', 'Person.invitations', 'Room.lines', 'Room.asks', 'Person.copy',
  'Person.copy_files', 'Person.copy_pieces', 'Person.agent-ask', 'Person.agent-vote',
  'll-bbs-files/exports/<member>/<copy>/', 'Desk.cases.item', 'Desk.cases.box', 'Desk.seated', 'Tries.tries/'];

/** What an end leaves, by its line of the register and by the name that the receipt gives it. */
const STAY: Readonly<Record<string, string>> = { 'Desk.log': 'log', 'Access.access_lines': 'log', 'Desk.cases.box': 'sealed-for-the-law', 'Tries.tries/': 'counts',
  'll-bbs-copies/copies/<account>/<class>/<name>/': 'copies' };

describe('the register', () => {
  it('has a line for every store that the settings open, and each erase that it names exists', () => {
    const places = ['prints', 'files', 'letters-files', 'conferences', 'rooms', 'people', 'directory', 'words', 'desk', 'exports', 'agent'];
    const ends = ENDS, stays = Object.keys(STAY);
    expect.soft(Object.values(STAY).filter((what) => !viewOf('N', 0, 0, {}, true).stays.some((one) => one.what === what))).toEqual([]);
    const copies = { rules: [{ id: 'copies', enabled: true, conditions: { prefix: '' }, deleteObjectsTransition: { condition: { type: 'Age', maxAge: 30 * 86_400 } } }] };
    const self = Object.fromEntries(['Conference', 'Room', 'Directory', 'Index', 'Desk', 'Access', 'PrintIndex'].map((cls) => [cls, { places: [], stays: [] }]));
    expect.soft(keptProblems({ register, config, erases: { ...self, Person: { places, stays } }, ends, lifecycles: { 'll-bbs-copies': copies }, today: '2026-12-25' })).toEqual([]);
  });
});

describe('one member in every store', () => {
  it('leaves, and nothing holds them any more but what the receipt says', async () => {
    const a = await citizen('Olga Quay', 'operator@example.com', settle), b = await citizen(`Basil ${word('Name')}`, `${word('basil')}@example.com`, settle),
      c = await citizen(`Cora ${word('Name')}`, `${word('cora')}@example.com`, settle);
    const it = await life(a, b, c), before = await everything();
    expect.soft(drill(register, 'nobody-has-this', before)).toEqual([]);

    // The copy first, as the page offers it.
    await good(b.ask('POST /api/export')); await settle(10 * 60_000);
    const copy = await good(b.ask('GET /api/export'));
    expect.soft(copy.state).toBe('ready');
    const zip = unzip(new Uint8Array(await (await b.fetch(copy.path!)).arrayBuffer())), data = textOf(zip, 'data.json'), page = textOf(zip, 'index.html');
    expect.soft(Object.entries(it.w).filter(([, mark]) => !data.includes(mark)).map(([k]) => k)).toEqual(['sealed']);
    expect.soft(page).not.toMatch(/<script/i);
    for (const other of [a.address, c.address]) expect(data + page).not.toContain(other);
    expect.soft([...zip.keys()].filter((name) => /photo|attached|gift|left/.test(name))).toHaveLength(4);

    const sealed = Object.entries(await everything()).find(([name]) => name === 'Desk.cases')![1];
    const { number } = await good(b.ask('POST /api/leave', {}, { sure: b.name }));
    expect.soft((await b.ask('GET /api/mail')).status).toBe(401);
    await settle(10 * 60_000);
    const first = (await receiptOf(number))!;
    expect.soft(first.ended! - first.asked).toBeLessThan(600_000);
    expect.soft(first.stores.filter((s) => !s.visited || s.left).map((s) => s.store)).toEqual([]);
    const farewell = (await letters()).filter((one) => one.to.includes(b.address)).at(-1)!;
    expect.soft(farewell.text).toContain(number);

    // What the others see.
    const post = await good(a.ask('GET /api/conferences/:id/posts/:n', { id: it.conf.id, n: String(it.answered) }, {}));
    expect.soft([post.from, post.state, post.body, post.attached]).toEqual([{ id: null, name: FORMER }, 'removed', '', []]);
    const mail = (await good(a.ask('GET /api/mail', {}, {}))).rows.find((r) => r.subject === 'A gift')!, letter = await good(a.ask('GET /api/mail/:id', { id: mail.id }));
    expect.soft([letter.from.id, letter.body.includes(it.w.sent!)]).toEqual([null, true]);
    expect.soft((await a.fetch(letter.attached[0]!.path)).status).toBe(200);
    expect.soft([mail.who, ...names((await good(a.ask('GET /api/mail', {}, {}))).rows)]).not.toContain(b.name);
    expect.soft((await a.ask('GET /api/people/:id', { id: b.num })).status).toBe(404);
    expect.soft((await a.ask('GET /api/rooms/:id', { id: it.room.id }, {})).body.lines.map((l) => l.text)).not.toContain(it.w.line);
    expect.soft((await good(a.ask('GET /api/dates', {}, { from: Date.now(), to: Date.now() + 60 * DAY }))).rows.map((d) => d.title)).toEqual(expect.not.arrayContaining([it.w.date, it.w.shared]));
    expect.soft((await visitor.fetch(copy.path!)).status).toBe(401);

    // The next day, inside every store.
    await settle(25 * HOUR);
    const last = (await receiptOf(number))!;
    expect.soft(last.stores.filter((s) => s.left || s.visited! < first.ended! + 23 * HOUR).map((s) => s.store)).toEqual([]);
    // A letter that somebody received stays theirs, with its words, its files and the title of the date that it announced.
    const { sent, sentc, gift, date, ...words } = it.w, received = await left(b, { sent: sent!, sentc: sentc!, gift: gift!, date: date! });
    expect.soft(received.filter((one) => /^(sent|sentc|gift|date): /.test(one) && !/« Person\.(letters|letter_words|mail_history) »/.test(one))).toEqual([]);
    expect.soft(await left(b, words)).toEqual([]);
    const after = await everything();
    // The sealed box is whole, and nobody opens it.
    expect.soft(after['Desk.cases']).toContain(it.slip.number);
    const box = await good(a.ask('GET /api/ops/cases', {}, { state: 'open' })).then((p) =>
      p.rows.find((r) => r.number === it.slip.number)) ?? (await good(a.ask('GET /api/ops/cases', {}, { state: 'closed' }))).rows.find((r) => r.number === it.slip.number)!;
    expect.soft(await good(a.ask('GET /api/ops/cases/:id', { id: box.id }))).toMatchObject({ state: 'sealed', item: null });
    expect.soft(sealed).toContain(it.slip.number);
    // Its file stays with it. The police have the notice today, and the legal time runs from today.
    const files = await inDesk((sql) => (JSON.parse(sql.exec<{ files: string }>('SELECT files FROM cases WHERE id = ?', box.id).one().files) as { key: string }[]).map((f) => f.key));
    expect.soft(files).toHaveLength(1);
    expect.soft(await env.FILES.head(files[0]!)).not.toBeNull();
    const told = await good(a.ask('POST /api/ops/cases/:id', { id: box.id }, { verdict: 'seal', why: 'The police have it.', noticed: Date.now() }));
    expect.soft(told.sealed!.ends! - Date.now()).toBeGreaterThan(20 * DAY);

    // The same address joins again, as somebody new.
    const again = await citizen(b.name, b.address, settle);
    expect.soft(again.num).not.toBe(b.num);
    expect.soft((await good(again.ask('GET /api/drafts'))).rows).toEqual([]);
    expect.soft((await good(again.ask('GET /api/desk'))).shortcuts).toEqual([]);
    const others: readonly Member[] = [a, c];
    for (const one of others) expect((await one.ask('GET /api/mail', {}, {})).status).toBe(200);

    // A day before the legal end, the box is whole. After it, nothing of the item is left, and the case keeps its number.
    const inBox = (): Promise<unknown> => inDesk((sql) => sql.exec('SELECT number, box IS NULL AS empty, files, about_num, about_name, by_name, note FROM cases WHERE id = ?', box.id).one());
    await settle(20 * DAY);
    expect.soft(await inBox()).toMatchObject({ number: it.slip.number, empty: 0 });
    expect.soft(await env.FILES.head(files[0]!)).not.toBeNull();
    await settle(2 * DAY);
    expect.soft(await inBox()).toEqual({ number: it.slip.number, empty: 1, files: '[]', about_num: null, about_name: '', by_name: '', note: '' });
    expect.soft(await env.FILES.head(files[0]!)).toBeNull();
    expect.soft(await holding({ number: b.num, sealed: it.w.sealed!, evidence: it.evidence.name.slice(0, -4) })).toEqual([]);
  });
});
