// follows: proof, need, queue
import { claimPerson, findPerson, indexOf } from '#hub-core/vault/person';
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import { BOARD, conferenceAt, deskAt, personAt } from '../../workers/bbs/src/ask';
import type { Stored } from '../../workers/bbs/src/inside';
import { Conference, Person } from '../../workers/bbs/src/index';
import { BARRED } from '../../workers/bbs/src/sign/barred';
import { env, letters, ring, visitor } from '../kit';
import { caseOf, conference, id, inDesk, joined, judge, letter, logOf, mailbox, operator, post, report, reported, sent, settle, whole, word } from './help';

const DAY = 86_400_000;

describe('a report', { timeout: 120_000 }, () => {
  it('of a post, a letter, a line and a profile gives a receipt, shows the item to the operator, and the answer comes back', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], where = await conference(a), texts = { post: word(), letter: word(), line: word(), about: word(), near: word() };
    const near = await post(a, where, 'Before', texts.near);
    await personAt(env, c.num).change(c.num, { name: c.name, location: '', about: texts.about });
    const answered = await post(c, where, 'Rude', texts.post), wrote = await letter(c, b, 'Rude too', texts.letter);
    const room = (await a.ask('POST /api/rooms', {}, { name: 'Loud', about: '', hidden: false, invite: [] })).body.id;
    const said = (await c.ask('POST /api/rooms/:id/lines', { id: room }, { id: id(), text: texts.line })).body as { n: number };
    const targets = { post: answered, letter: wrote, line: { kind: 'line' as const, room, n: said.n }, about: { kind: 'profile' as const, person: c.num } };
    expect(near.n).toBeLessThan(answered.n);
    for (const kind of ['post', 'letter', 'line', 'about'] as const) {
      const slip = await reported(b, targets[kind]);
      expect(slip).toMatchObject({ state: 'open', answer: null, answered: null, number: expect.stringMatching(/^R-[2-9A-Z]{8}$/) as string });
      const found = await caseOf(a, slip), opened = (await a.ask('GET /api/ops/cases/:id', { id: found.id })).body;
      expect(opened.item?.text).toContain(texts[kind]);
      expect([opened.about, opened.by, opened.count]).toEqual([{ id: c.num, name: c.name }, { id: b.num, name: b.name }, 1]);
      if (kind === 'letter') { expect(opened.item?.around).toEqual([]); expect(found.item).toBeNull(); }
      const why = `Because of ${word()}`, done = await judge(a, found.id, { verdict: 'nothing', why });
      expect([done.status, done.body.state, done.body.decided?.who]).toEqual([200, 'closed', a.name]);
      const after = (await b.ask('GET /api/reports')).body.rows.find((one) => one.id === slip.id)!;
      expect(after.state).toBe('closed');
      expect(after.answer).toContain(why);
      await settle(b);
      const mine = (await mailbox(b)).filter((row) => row.subject.includes(slip.number));
      expect(mine.length).toBe(2); // the receipt and the answer
    }
    expect((await mailbox(c)).filter((row) => row.who === env.BOARD)).toEqual([]); // nothing was done to what they wrote, and nobody tells them
  });
  it('sent twice is one, and two members meet in one case, whose number both have', async () => {
    const [a, b, c, d] = [await operator(), await joined('Basil'), await joined('Cleo'), await joined('Dana')], it = await post(c, await conference(a), 'Twice', word()), same = id();
    const [first, again] = [(await report(b, it, 'spam', 'One', same)).body, (await report(b, it, 'spam', 'One', same)).body];
    expect(again).toEqual(first);
    const other = await reported(d, it, 'hate');
    expect(other.number).toBe(first.number);
    expect((await caseOf(a, first)).count).toBe(2);
    await reported(b, it, 'other');
    expect((await caseOf(a, first)).count).toBe(2);
    await judge(a, (await caseOf(a, first)).id, { verdict: 'nothing', why: 'Read twice' });
    expect((await reported(d, it)).number).not.toBe(first.number); // a closed case is over, and a new report opens another one
  });
  it('is in the copy of the account of the member who wrote it, with the note, and nothing of the item or of another member', async () => {
    const [a, b, c, d] = [await operator(), await joined('Basil'), await joined('Cleo'), await joined('Dana')], text = word(), note = word(), other = word();
    const it = await post(c, await conference(a), 'Copied', text);
    const slip = await reported(b, it, 'spam', note);
    await reported(d, it, 'spam', other);
    const page = await deskAt(env).copyFor('desk', b.num, null);
    expect(page).toEqual({ rows: [{ kind: 'report', value: { number: slip.number, at: slip.at, reason: 'spam', note, state: 'open', answer: null } }], files: [], next: null });
  });
  it('is refused to a visitor, and for what the member cannot read there is one answer, whether it exists or not', async () => {
    const [b, c, d] = [await joined('Basil'), await joined('Cleo'), await joined('Dana')], theirs = await letter(c, d, 'Private', word());
    expect((await visitor.ask('POST /api/reports', {}, { id: id(), target: theirs, reason: 'spam', note: '' })).status).toBe(401);
    for (const target of [theirs, { kind: 'letter' as const, id: 'l-nothing-here' }, { kind: 'post' as const, conference: 'c-nothinghere', n: 1 }, { kind: 'profile' as const, person: 'nobody' }]) {
      const { status, body } = await report(b, target);
      expect([target, status, body.error]).toEqual([target, 404, 'NOT_FOUND']);
    }
    expect((await report(b, theirs, 'bad' as never)).status).toBe(400);
  });
  it('by three members of more than a week folds a post until the operator looks, and new members do not count', async () => {
    const [a, c] = [await operator(), await joined('Cleo')], where = await conference(a), it = await post(c, where, 'Loud', word());
    const state = async () => (await c.ask('GET /api/conferences/:id/posts/:n', { id: where, n: String(it.n) })).body.state;
    for (const days of [30, 30, 1, 2]) await reported(await joined('Old', days), it);
    expect(await state()).toBe('live');
    const slip = await reported(await joined('Third', 9), it), found = await caseOf(a, slip);
    expect([await state(), found.state, found.folded, found.count]).toEqual(['folded', 'open', true, 5]);
    expect((await logOf(a)).find((row) => row.on === slip.number)).toMatchObject({ who: env.BOARD, act: 'folded after reports', why: '3 members reported it.' });
    await judge(a, found.id, { verdict: 'nothing', why: 'It is a fair post' });
    expect(await state()).toBe('live');
  });
  it('of a letter never folds it, whoever reports', async () => {
    const [a, c] = [await operator(), await joined('Cleo')], readers = [await joined('Basil', 30), await joined('Dana', 30), await joined('Edda', 30)], title = word(), slips = [];
    await sent(c, readers.map((one) => ({ kind: 'person' as const, id: one.num, name: one.name })), title, word());
    for (const one of readers) slips.push(await reported(one, { kind: 'letter', id: (await mailbox(one)).find((row) => row.subject === title)!.id }));
    const found = await caseOf(a, slips[0]!);
    // Three members of more than a week would fold a post.
    expect([slips.map((slip) => slip.number), found.state, found.count, found.folded]).toEqual([Array.from(readers, () => found.number), 'open', 3, undefined]);
    expect((await logOf(a)).filter((row) => row.on === found.number)).toEqual([]);
    expect((await judge(a, found.id, { verdict: 'fold', why: 'Not for a letter' })).status).toBe(400);
  });
  it('calls the operators with a number, and no word of the item', async () => {
    await inDesk((_, { storage }) => { storage.kv.delete('calls'); }); // the reports of the tests before this one
    await operator();
    const [b, c] = [await joined('Basil'), await joined('Cleo')], secret = word(), slip = await reported(b, await letter(c, b, secret, secret));
    await vi.waitFor(async () => {
      await settle();
      expect((await letters()).filter((one) => one.subject.includes(slip.number)).length).toBe(1);
    }, { timeout: 10_000 });
    const [mail] = (await letters()).filter((one) => one.subject.includes(slip.number));
    expect(mail!.to).toEqual(['operator@example.com']);
    expect(JSON.stringify(mail)).not.toContain(secret);
    expect(JSON.stringify(mail)).not.toContain(b.name);
    await settle();
    expect((await letters()).filter((one) => one.subject.includes(slip.number)).length).toBe(1);
  });
});

describe('what the operator decides', { timeout: 120_000 }, () => {
  it('removes a post, tells its author why and how to answer, and never who reported it; restore brings it back', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], where = await conference(a), it = await post(c, where, 'Gone', word());
    const found = await caseOf(a, await reported(b, it)), why = `Rule ${word()}`;
    const status = async () => (await b.ask('GET /api/conferences/:id/posts/:n', { id: where, n: String(it.n) })).body.state ?? 'closed';
    expect((await judge(a, found.id, { verdict: 'remove', why })).body.decided).toMatchObject({ verdict: 'remove', why });
    expect(await status()).not.toBe('live');
    await settle(c);
    const [row] = (await mailbox(c)).filter((one) => one.who === env.BOARD), told = (await c.ask('GET /api/mail/:id', { id: row!.id })).body;
    expect(told.body).toContain(why);
    expect(told.body).toContain(env.CONTACT);
    expect(JSON.stringify(told)).not.toContain(b.name);
    await judge(a, found.id, { verdict: 'restore', why: 'Read again' });
    expect(await status()).toBe('live');
    expect((await logOf(a)).filter((one) => one.on === found.number).map((one) => one.act)).toEqual(['opened again', 'removed']);
  });
  it('cannot show again a post whose text left thirty days after it was removed, and says so', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], it = await post(c, await conference(a), 'Too late', word()), found = await caseOf(a, await reported(b, it));
    const days = (more: number) => runInDurableObject(conferenceAt(env, it.conference) as unknown as DurableObjectStub, async (object, { storage }) => {
      storage.sql.exec('UPDATE posts SET ends = ends - ? WHERE n = ?', more * DAY, it.n);
      await (object as unknown as { jobs(): Record<string, { run(): unknown }> }).jobs()['ends']!.run();
    });
    await judge(a, found.id, { verdict: 'remove', why: 'Rude' });
    await days(29);
    expect((await judge(a, found.id, { verdict: 'restore', why: 'Read again' })).status).toBe(200);
    await judge(a, found.id, { verdict: 'remove', why: 'Rude' });
    await days(30);
    expect(await judge(a, found.id, { verdict: 'restore', why: 'Read again' })).toMatchObject({ status: 409, body: { error: 'CHANGED', why: 'old' } });
  });
  it('sealed for the law, takes the words out of the ready copy of the account of whoever wrote or received them', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], sealed = vi.spyOn(Person.prototype, 'sealed'), told = () => new Set(sealed.mock.calls.map(([num]) => num));
    try {
      await reported(b, await post(c, await conference(a), 'Bad post', word()), 'child');
      await settle();
      expect(told()).toEqual(new Set([c.num]));
      await reported(b, await letter(c, b, 'Bad letter', word()), 'child');
      await settle(b, c);
      expect(told()).toEqual(new Set([b.num, c.num]));
      sealed.mockClear();
      const room = (await a.ask('POST /api/rooms', {}, { name: 'Loud', about: '', hidden: false, invite: [] })).body.id;
      await reported(b, { kind: 'line', room, n: (await c.ask('POST /api/rooms/:id/lines', { id: room }, { id: id(), text: word() })).body.n }, 'child');
      await settle();
      expect(told(), 'a line of talk is in the copy of its author too').toEqual(new Set([c.num]));
    } finally { sealed.mockRestore(); }
  });
  it('sent twice is one line, and an act needs a reason', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], found = await caseOf(a, await reported(b, await post(c, await conference(a), 'Once', word())));
    expect((await judge(a, found.id, { verdict: 'nothing', why: ' x ' })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'why' });
    for (let i = 0; i < 2; i++) expect((await judge(a, found.id, { verdict: 'nothing', why: 'Fine' })).status).toBe(200);
    expect((await logOf(a)).filter((one) => one.on === found.number).length).toBe(1);
    expect((await judge(a, 'a'.repeat(20), { verdict: 'nothing', why: 'Nobody' })).status).toBe(404);
  });
  it('writes a line for each opening of a post and of a chat line too, which can be private, and a list gives no words of them', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], texts = [word(), word()];
    const room = (await a.ask('POST /api/rooms', {}, { name: 'Quiet', about: '', hidden: false, invite: [] })).body.id;
    const { n } = (await c.ask('POST /api/rooms/:id/lines', { id: room }, { id: id(), text: texts[1]! })).body as { n: number };
    const slips = [await reported(b, await post(c, await conference(a), 'Read', texts[0]!)), await reported(b, { kind: 'line', room, n })];
    for (const [i, act] of ['read a reported post', 'read a reported line'].entries()) {
      const found = await caseOf(a, slips[i]!);
      expect(found.item).toBeNull();
      expect((await a.ask('GET /api/ops/cases/:id', { id: found.id })).body.item?.text).toBe(texts[i]);
      expect((await logOf(a)).filter((row) => row.on === found.number)).toMatchObject([{ who: a.name, act }]);
    }
  });
  it('shows nothing around a post of a hidden conference, and writes a line for its opening', async () => {
    const [a, b] = [await operator(), await joined('Basil')], secret = word(), text = word();
    const { body: { id: where } } = await b.ask('POST /api/conferences', {}, { name: `Quiet ${word()}`, about: '', parent: null, hidden: true, supervised: false });
    await ring(conferenceAt(env, where));
    const first = await post(b, where, `About ${text}`, secret), answer = await post(b, where, `Re: About ${text}`, text, [], first);
    const talk = await conference(a), open = await post(b, talk, `Open ${text}`, 'Before'), next = await post(b, talk, `Re: Open ${text}`, text, [], open);
    const [hidden, shown] = [await caseOf(a, await reported(b, answer)), await caseOf(a, await reported(b, next))];
    const seen = (await a.ask('GET /api/ops/cases/:id', { id: hidden.id })).body.item;
    expect([seen?.text, seen?.around]).toEqual([text, []]);
    expect((await a.ask('GET /api/ops/cases/:id', { id: shown.id })).body.item?.around).toEqual([{ who: b.name, text: 'Before' }]);
    expect((await logOf(a)).filter((row) => row.on === hidden.number)).toMatchObject([{ who: a.name, act: 'read a reported post' }]);
  });
  it('opens a reported letter alone and writes a line each time, before its words leave, with no copy of them', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], [one, two] = [word(), word()];
    await letter(c, b, one, one);
    const slip = await reported(b, await letter(c, b, two, two)), found = await caseOf(a, slip);
    for (const path of ['GET /api/ops', 'GET /api/ops/cases', 'GET /api/ops/members', 'GET /api/ops/log', 'GET /api/ops/pending'] as const) {
      const { status, body } = await a.ask(path, {}, {} as never), text = JSON.stringify(body);
      expect([path, status, text.includes(one), text.includes(two)]).toEqual([path, 200, false, false]);
    }
    const opened = JSON.stringify((await a.ask('GET /api/ops/cases/:id', { id: found.id })).body);
    expect([opened.includes(two), opened.includes(one)]).toEqual([true, false]);
    await a.ask('GET /api/ops/cases/:id', { id: found.id });
    const lines = (await logOf(a)).filter((row) => row.on === slip.number);
    expect(lines.map((row) => [row.who, row.act])).toEqual([[a.name, 'read a reported letter'], [a.name, 'read a reported letter']]);
    expect(JSON.stringify(lines)).not.toContain(two);
    expect(JSON.stringify((await judge(a, found.id, { verdict: 'nothing', why: 'End' })).body)).not.toContain(two);
  });
});

describe('a report that was decided long ago', { timeout: 120_000 }, () => {
  /** Time passes for one case, and the job of the night looks. It answers when it wants to come back. */
  const night = (one: string, days: number) => inDesk((desk, { storage }) => {
    storage.sql.exec('UPDATE cases SET judged = ? WHERE id = ?', Date.now() - days * DAY, one);
    return (desk as unknown as { jobs(): Record<string, { run(): number | null }> }).jobs()['words']!.run();
  });
  it('keeps its words for 180 days after the decision, then only its number, its place, its reason and its decision', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], [text, note] = [word(), word()];
    const file = { id: `file-${word()}`, key: `files/${id()}`, name: `${word()}.png`, size: 3, type: 'png', print: word() };
    await env.FILES.put(file.key, 'abc');
    const real = Person.prototype.letterFor, seen = vi.spyOn(Person.prototype, 'letterFor').mockImplementation(function (this: Person, ...all) {
      const item = real.apply(this, all);
      return 'refused' in item || item.title !== text ? item : { ...item, files: [file as Stored] }; // the other case has no file
    });
    try {
      const slip = await reported(c, await letter(b, c, text, text), 'harass', note), open = await reported(c, await letter(b, c, 'Open', 'Still open'), 'harass', 'Stays');
      const { id: one } = await caseOf(a, slip), { id: other } = await caseOf(a, open), kept = async () => whole(deskAt(env));
      await judge(a, one, { verdict: 'nothing', why: `Nothing wrong, says ${b.name}` });
      const next = await night(one, 179);
      expect(Math.round((next! - Date.now()) / DAY)).toBeLessThanOrEqual(1);
      for (const word of [text, note]) expect([word, (await kept()).includes(word)]).toEqual([word, true]);
      await night(one, 181);
      await settle();
      for (const word of [text, note, file.name]) expect([word, (await kept()).includes(word)]).toEqual([word, false]);
      const { body } = await a.ask('GET /api/ops/cases/:id', { id: one });
      expect(body).toMatchObject({ number: slip.number, state: 'closed', item: null, note: '', aged: true, reason: 'harass', target: { kind: 'letter' },
        by: { id: c.num, name: c.name }, about: { id: b.num, name: b.name }, decided: { verdict: 'nothing', why: `Nothing wrong, says ${b.name}`, who: a.name } });
      expect((await kept()).includes(`Nothing wrong, says ${b.num}`)).toBe(true); // a name inside a reason is a number from now on, and the console reads it
      expect((await a.fetch(`/files/cases/${one}/${file.id}`)).status).toBe(404);
      expect((await c.ask('GET /api/reports')).body.rows.find((row) => row.number === slip.number)).toMatchObject({ state: 'closed', answer: expect.stringContaining('says a member') as string });
      expect((await logOf(a)).some((row) => row.on === slip.number)).toBe(true);
      await inDesk((_, { storage }) => { storage.sql.exec('UPDATE cases SET at = 1 WHERE id = ?', other); });
      await night(one, 181);
      expect((await a.ask('GET /api/ops/cases/:id', { id: other })).body).toMatchObject({ item: { text: 'Still open' }, note: 'Stays' }); // an open case never ages
    } finally { seen.mockRestore(); }
  });
});

describe('the files of a report', { timeout: 120_000 }, () => {
  it('open for the operator alone, a file of a letter with a line in the log, and a report of one file shows that file only', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], text = word(), it = await letter(c, b, 'With a file', text), bytes = new Uint8Array([1, 2, 3, 4]);
    const file: Stored = { id: `file-${word()}`, key: `files/${id()}`, name: `${word()}.txt`, size: bytes.length, type: 'txt', print: word() }, real = Person.prototype.letterFor;
    await env.FILES.put(file.key, bytes);
    const seen = vi.spyOn(Person.prototype, 'letterFor').mockImplementation(function (this: Person, ...all) {
      const item = real.apply(this, all);
      return 'refused' in item ? item : { ...item, files: [file] };
    });
    try {
      const slip = await reported(b, { kind: 'file', file: file.id, in: { letter: it.id } }), found = await caseOf(a, slip);
      const { item } = (await a.ask('GET /api/ops/cases/:id', { id: found.id })).body;
      expect([item?.title, JSON.stringify(item).includes(text)]).toEqual([file.name, false]);
      expect((await report(b, { kind: 'file', file: 'file-of-nobody', in: { letter: it.id } })).status).toBe(404);
      const path = `/files/cases/${found.id}/${file.id}`, answer = await a.fetch(path);
      expect([answer.status, new Uint8Array(await answer.arrayBuffer())]).toEqual([200, bytes]);
      expect(answer.headers.get('x-content-type-options')).toBe('nosniff');
      expect((await c.fetch(path)).status).toBe(401);
      expect((await logOf(a)).filter((row) => row.on === slip.number && row.act === 'opened a file of a reported letter').length).toBe(1);
      // The whole message goes with the file, and its author reads so.
      await judge(a, found.id, { verdict: 'remove', why: 'Not here' });
      await settle(c);
      const [told] = (await mailbox(c)).filter((one) => one.who === env.BOARD);
      expect((await c.ask('GET /api/mail/:id', { id: told!.id })).body.body).toContain(`the message that contains the file ${file.name}`);
    } finally { seen.mockRestore(); }
  });
  it('and a profile that is removed is empty, while the case still shows it to the operator', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], about = word();
    await personAt(env, c.num).change(c.num, { name: c.name, location: '', about });
    const found = await caseOf(a, await reported(b, { kind: 'profile', person: c.num }));
    await judge(a, found.id, { verdict: 'remove', why: 'Insults' });
    expect(JSON.stringify(await personAt(env, c.num).profileFor(c.num))).not.toContain(about);
    await settle(c);
    const [told] = (await mailbox(c)).filter((one) => one.who === env.BOARD);
    expect((await c.ask('GET /api/mail/:id', { id: told!.id })).body.body).toContain('the text and the picture of your profile');
    expect((await a.ask('GET /api/ops/cases/:id', { id: found.id })).body.item?.text).toContain(about);
  });
});

describe('the members', { timeout: 120_000 }, () => {
  it('a suspension ends the sessions at once, says why, and lifts; the member learns it by email', async () => {
    const [a, b] = [await operator(), await joined('Basil')], why = `Threats ${word()}`, owed = vi.spyOn(Person.prototype, 'sendLetter');
    const found = async () => (await a.ask('GET /api/ops/members', {}, { q: b.name })).body.rows;
    expect(await found()).toMatchObject([{ id: b.num, standing: 'member', reports: 0 }]);
    expect((await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: 'suspend', why, days: 3 })).body.standing).toBe('suspended');
    expect((await b.ask('GET /api/mail')).status).toBe(401);
    const card = await personAt(env, b.num).card(b.num) as { until: number };
    expect(Math.round((card.until - Date.now()) / 86_400_000)).toBe(3);
    await settle(b);
    expect((await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: 'restore', why: 'We talked' })).body.standing).toBe('member');
    expect((await found())[0]?.standing).toBe('member');
    const mine = (await logOf(a)).filter((row) => row.on === b.name);
    expect(mine.map((row) => [row.act, row.why])).toEqual([['restored', 'We talked'], ['suspended', why]]);
    await settle(b);
    // One letter can be owed twice under one key, and it leaves once.
    const told = new Map(owed.mock.calls.filter(([num]) => num === b.num).map(([, key, name, values]) => [key, [name, values['reason']]]));
    owed.mockRestore();
    expect([...told.values()]).toEqual([['suspended', why], ['restored', undefined]]);
  });
  it('the last order wins, a member object that is silent hears it later, and the same press twice is one line', async () => {
    const [a, b] = [await operator(), await joined('Basil')], silent = vi.spyOn(Person.prototype, 'standing').mockImplementation(() => { throw new Error('silent'); });
    // Read while the object is still silent: on a slow computer the desk may already try again a moment later.
    try {
      for (let i = 0; i < 2; i++) expect((await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: 'suspend', why: 'Spam' })).status).toBe(200);
      expect((await b.ask('GET /api/mail')).status).toBe(200);
    } finally { silent.mockRestore(); }
    await inDesk((_, { storage }) => { storage.sql.exec('UPDATE owed SET next = 0, tries = 0'); });
    await inDesk((desk) => { (desk as unknown as { wakeFor(job: string): void }).wakeFor('outbox'); });
    await settle();
    expect((await b.ask('GET /api/mail')).status).toBe(401);
    expect((await logOf(a)).filter((row) => row.on === b.name).length).toBe(1);
  });
  it('a ban bars the address, and a restore opens it again; nobody suspends their own account', async () => {
    const [a, b] = [await operator(), await joined('Basil')], bar = vi.spyOn(Person.prototype, 'bar');
    try {
      expect((await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: 'ban', why: 'Again' })).body.standing).toBe('barred');
      expect(bar.mock.calls.at(-1)).toEqual([b.num, true]);
      expect((await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: 'restore', why: 'Appeal' })).body.standing).toBe('member');
      expect(bar.mock.calls.at(-1)).toEqual([b.num, false]);
    } finally { bar.mockRestore(); }
    expect((await a.ask('POST /api/ops/members/:id', { id: a.num }, { act: 'suspend', why: 'Myself' })).body).toMatchObject({ error: 'CHANGED', why: 'self' });
    expect((await a.ask('POST /api/ops/members/:id', { id: `p_${'q'.repeat(32)}` }, { act: 'suspend', why: 'Nobody' })).status).toBe(404);
  });
});

describe('the bar of an address whose account has ended', { timeout: 120_000 }, () => {
  it('is lifted with the address that the operator types, once, with a line in the log that does not hold the address', async () => {
    const [a, b, email] = [await operator(), await joined('Basil'), `${word().toLowerCase()}@example.com`], index = indexOf(env.PRINTS, BOARD);
    const prints = await env.SEAL.prints({ client: BOARD, kind: 'email', value: email }, 'test') as unknown as string[], leads = () => findPerson(prints, index);
    await claimPerson(prints, index, b.num);
    await runInDurableObject(personAt(env, b.num), (_, { storage }) => { for (const print of prints) storage.sql.exec("INSERT INTO prints VALUES (?, 'email', 'here')", print); });
    await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: 'ban', why: `${b.name} made threats` });
    await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: 'erase', why: 'Threats', sure: true });
    for (let i = 0; i < 4; i++) await settle(b);
    expect(await leads()).toBe(BARRED);
    const kept = () => inDesk((_, { storage }) => storage.sql.exec('SELECT act, why FROM stands WHERE num = ?', b.num).toArray());
    expect(await kept()).toEqual([{ act: 'ban', why: '' }]); // the print of the address stays, and no word about the person
    const lift = (who: typeof a, given: string, why = 'They wrote to us') => who.ask('POST /api/ops/barred', {}, { email: given, why });
    expect((await lift(await joined('Cleo'), email)).status).toBe(401);
    expect((await lift(a, 'other@example.com')).status).toBe(404);
    expect((await lift(a, email, '')).status).toBe(400);
    expect((await lift(a, 'not an address')).status).toBe(400);
    expect(await leads()).toBe(BARRED);
    expect((await lift(a, email.toUpperCase())).body).toEqual({ ok: true });
    await settle();
    expect(await leads()).toBeNull();
    expect(await kept()).toEqual([]);
    expect((await lift(a, email)).status).toBe(404);
    expect((await logOf(a)).filter((row) => row.act === 'restored' && row.why === 'They wrote to us')).toMatchObject([{ who: a.name, on: 'Former member' }]);
    expect((await whole(deskAt(env))).includes(email)).toBe(false);
  });
});

describe('what the desk closed, for an object that comes back from an older copy', { timeout: 120_000 }, () => {
  it('is a list of numbers with the last decision for each one, for a conference, a room and the letters of a member', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], where = await conference(a), secret = word(), at = deskAt(env);
    const [one, two, three, four] = [await post(b, where, 'One', secret), await post(b, where, 'Two', secret), await post(b, where, 'Three', word()), await post(b, where, 'Four', word())];
    const mail = await letter(b, c, 'Mail', word()), room = (await a.ask('POST /api/rooms', {}, { name: 'Open', about: '', hidden: false, invite: [] })).body.id;
    const { n } = (await b.ask('POST /api/rooms/:id/lines', { id: room }, { id: id(), text: word() })).body as { n: number };
    for (const target of [one, mail, { kind: 'line' as const, room, n }]) await reported(c, target, 'child');
    await judge(a, (await caseOf(a, await reported(c, three))).id, { verdict: 'remove', why: 'Rude words' });
    const back = (await caseOf(a, await reported(c, four))).id;
    for (const verdict of ['remove', 'restore'] as const) await judge(a, back, { verdict, why: 'A second look' });
    await reported(c, two); // still open: nobody decided
    const closed = await at.closedIn('desk', where) as unknown as { n: number }[];
    expect([...closed].sort((x, y) => x.n - y.n)).toEqual([{ n: one.n, how: 'hold', why: '' }, { n: three.n, how: 'remove', why: 'Rude words' }, { n: four.n, how: 'open', why: 'A second look' }]
      .sort((x, y) => x.n - y.n));
    expect(await at.closedIn('desk', room)).toEqual([{ n, how: 'hold', why: '' }]);
    expect(await at.closedIn('desk', 'c-another')).toEqual([]);
    expect(await at.closedLetters('desk', [mail.id, 'l-another'])).toEqual([{ id: mail.id, how: 'hold', why: '' }]);
    expect(await at.closedLetters('desk', ['l-another'])).toEqual([]);
    expect(await deskAt(env).closedIn('elsewhere', where)).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('leaves a post folded while three reports about its file wait for the operator, although an older case opened the post', async () => {
    const [a, b] = [await operator(), await joined('Basil')], where = await conference(a), it = await post(b, where, 'With a file', word()), at = deskAt(env), real = Conference.prototype.postFor;
    const file: Stored = { id: `file-${word()}`, key: `files/${id()}`, name: `${word()}.png`, size: 3, type: 'png', print: word() };
    const seen = vi.spyOn(Conference.prototype, 'postFor').mockImplementation(function (this: Conference, ...all) { const item = real.apply(this, all); return 'refused' in item ? item : { ...item, files: [file] }; });
    try {
      const first = (await caseOf(a, await reported(await joined('Cleo'), it))).id, part = { kind: 'file' as const, file: file.id, in: { conference: where, n: it.n } };
      const twice = async () => { for (const verdict of ['fold', 'restore'] as const) await judge(a, first, { verdict, why: 'A second look' }); };
      await twice();
      expect(await at.closedIn('desk', where)).toMatchObject([{ n: it.n, how: 'open' }]);
      for (let i = 0; i < 3; i++) await reported(await joined('Old', 30), part);
      expect(await at.closedIn('desk', where)).toMatchObject([{ n: it.n, how: 'fold' }]);
      await twice();
      expect(await at.closedIn('desk', where), 'nor does the older case when it is judged later').toMatchObject([{ n: it.n, how: 'fold' }]);
    } finally { seen.mockRestore(); }
  });
});

describe('the end of an account by the operator', { timeout: 120_000 }, () => {
  const act = (a: Awaited<ReturnType<typeof operator>>, num: string, more: object) => a.ask('POST /api/ops/members/:id', { id: num }, { why: 'Under 16', ...more } as never);
  it('needs a suspension, a reason and « sure », and never ends the operator\'s own', async () => {
    const [a, b] = [await operator(), await joined('Basil')], leave = vi.spyOn(Person.prototype, 'endSuspended');
    try {
      expect((await act(a, b.num, { act: 'erase', sure: true })).body).toMatchObject({ error: 'CHANGED', why: 'suspend-first' });
      await act(a, b.num, { act: 'suspend' });
      for (const sure of [undefined, false]) expect((await act(a, b.num, { act: 'erase', sure })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'sure' });
      expect((await act(a, b.num, { act: 'erase', sure: true, why: '' })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'why' });
      expect((await act(a, a.num, { act: 'erase', sure: true })).body).toMatchObject({ error: 'CHANGED', why: 'self' });
      expect((await act(b, b.num, { act: 'erase', sure: true })).status).toBe(401);
      expect(leave).not.toHaveBeenCalled();
    } finally { leave.mockRestore(); }
  });
  it('is the member\'s own deletion, asked once, and the log keeps the number, the reason and the date', async () => {
    const [a, b] = [await operator(), await joined('Basil')], leave = vi.spyOn(Person.prototype, 'endSuspended');
    try {
      await act(a, b.num, { act: 'suspend' });
      for (let i = 0; i < 2; i++) expect((await act(a, b.num, { act: 'erase', sure: true })).body.standing).toBe('leaving');
      expect(leave.mock.calls).toContainEqual([b.num, 'Under 16']);
      await settle(b);
      expect((await a.ask('GET /api/ops/members', {}, { q: b.name })).body.rows).toEqual([]);
      type Row = { who: string; why: string; at: number };
      const lines = await inDesk((_, { storage }) => storage.sql.exec<Row>("SELECT who, why, at FROM log WHERE act = 'erased the account' AND item = ?", b.num).toArray());
      expect(lines).toEqual([{ who: a.num, why: 'Under 16', at: expect.any(Number) as number }]);
      const papers = await inDesk((_, { storage }) => storage.sql.exec("SELECT 1 FROM log WHERE act = 'gave the receipt of the deletion' AND item = ?", b.num).toArray());
      expect(papers.length).toBe(1);
    } finally { leave.mockRestore(); }
  });
  it('waits while an item of theirs is sealed for the law, and stops at ten a day', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], leave = vi.spyOn(Person.prototype, 'endSuspended');
    try {
      await reported(b, await letter(c, b, 'Bad', word()), 'child');
      for (const one of [b, c]) await act(a, one.num, { act: 'suspend' });
      expect((await act(a, c.num, { act: 'erase', sure: true })).body).toMatchObject({ error: 'CHANGED', why: 'sealed' });
      for (let i = 0; i < 10; i++) await deskAt(env).note('desk', { who: a.num, act: 'erased the account', on: `p_${String(i).padStart(32, 'a')}`, why: 'Test', at: Date.now() - i });
      expect((await act(a, b.num, { act: 'erase', sure: true })).body).toMatchObject({ error: 'WAIT' });
      expect(leave).not.toHaveBeenCalled();
    } finally { leave.mockRestore(); }
  });
});

describe('the board', { timeout: 120_000 }, () => {
  it('a notice reaches the board once, and every MailBox when the operator asks it', async () => {
    const [a, b] = [await operator(), await joined('Basil')], text = `We rest tonight. ${word()}`, press = { 'x-once': id(), 'content-type': 'application/json' };
    for (let i = 0; i < 2; i++) expect((await a.fetch('/api/ops/notices', { method: 'POST', headers: press, body: JSON.stringify({ text, mail: true }) })).status).toBe(200);
    expect((await b.ask('GET /api/hello')).body.board.notice?.text).toBe(text);
    await settle(b);
    expect((await mailbox(b)).filter((row) => row.who === env.BOARD).length).toBe(1);
    expect((await logOf(a)).filter((row) => row.why === text)).toMatchObject([{ act: 'sent a notice', on: 'every member', who: a.name }]);
  });
  it('the two switches change the board, with a reason in the log', async () => {
    const a = await operator(), why = `Too many robots ${word()}`;
    for (const signUps of [false, true]) expect((await a.ask('PUT /api/ops/settings', {}, { signUps, holdNew: false, why })).body).toEqual({ signUps, holdNew: false });
    expect((await a.ask('GET /api/ops')).body).toMatchObject({ settings: { signUps: true, holdNew: false }, letters: { most: env.LIMITS.letters }, alerts: expect.any(Array) as unknown });
    expect((await logOf(a)).filter((row) => row.why === why).length).toBe(2);
    expect(await inDesk((_, { storage }) => storage.kv.get('settings'))).toEqual({ signUps: true, holdNew: false });
    expect((await a.ask('PUT /api/ops/settings', {}, { signUps: true, holdNew: false, why: '' })).status).toBe(400);
  });
  it('says how many posts wait for an approval, and no more once none waits', async () => {
    const a = await operator();
    await deskAt(env).waits('desk', 'c-00000000000000000000', 'Slow talk', 4);
    expect((await a.ask('GET /api/ops/pending')).body.rows).toEqual([{ conference: 'c-00000000000000000000', name: 'Slow talk', pending: 4 }]);
    expect((await a.ask('GET /api/ops')).body.pending).toBe(4);
    await deskAt(env).waits('desk', 'c-00000000000000000000', '', 0);
    expect((await a.ask('GET /api/ops/pending')).body.rows).toEqual([]);
  });
  it('keeps a private conference that nobody runs on the list, until somebody runs it again', async () => {
    const a = await operator(), rows = async () => (await a.ask('GET /api/ops/pending')).body.rows;
    await deskAt(env).waits('desk', 'c-alone', 'Alone', 0, true);
    expect(await rows()).toEqual([{ conference: 'c-alone', name: 'Alone', pending: 0, unled: true }]);
    await deskAt(env).waits('desk', 'c-alone', '', 0, false);
    expect(await rows()).toEqual([]);
  });
});

describe('the log', { timeout: 120_000 }, () => {
  it('never changes and never leaves, and the same line twice is one', async () => {
    const line = { who: 'board', act: 'post removed', on: '4.c-00000000000000000000', why: '', at: Date.now() - 5000 };
    for (let i = 0; i < 2; i++) expect(await deskAt(env).note('desk', line)).toBe(true);
    const a = await operator(), mine = (await logOf(a)).filter((row) => row.at === line.at);
    expect(mine).toEqual([{ at: line.at, who: env.BOARD, act: 'post removed', on: 'post 4 in a closed conference', why: 'No reason was asked for.' }]);
    for (const sql of ["UPDATE log SET why = 'x'", 'DELETE FROM log', "INSERT OR REPLACE INTO log (n, at, who, act, item, why) VALUES (1, 1, 'x', 'x', 'x', 'x')"]) {
      expect(await inDesk((_, { storage }) => { try { storage.sql.exec(sql); return 'changed'; } catch { return 'refused'; } })).toBe('refused');
    }
    expect(await deskAt(env).note('other', line)).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('gives its older lines by pages, the newest first', async () => {
    const a = await operator();
    for (let i = 0; i < 55; i++) await deskAt(env).note('desk', { who: a.num, act: 'counted', on: `number ${i}`, why: 'For the page', at: Date.now() + i });
    const first = (await a.ask('GET /api/ops/log', {}, {})).body, next = (await a.ask('GET /api/ops/log', {}, { next: first.next! })).body;
    expect([first.rows.length, first.rows[0]?.on, next.rows[0]?.on, next.rows[0]?.who]).toEqual([50, 'number 54', 'number 4', a.name]);
  });
  it('holds no name and no address that an operator typed: it reads the name of the day, then « Former member », and so does the reason of a case', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], slip = await reported(b, await post(c, await conference(a), 'Rude', word()));
    await judge(a, (await caseOf(a, slip)).id, { verdict: 'remove', why: `${b.name} told us that ${c.name.toUpperCase()} was rude` });
    await a.ask('POST /api/ops/members/:id', { id: c.num }, { act: 'suspend', why: `${c.name}, cleo@example.test, insulted two members` });
    const said = async () => (await logOf(a)).filter((row) => /rude|insulted/.test(row.why)).map((row) => row.why);
    const kept = () => inDesk((_, { storage }) => JSON.stringify(storage.sql.exec("SELECT why FROM log UNION ALL SELECT why FROM cases WHERE state = 'closed'").toArray()));
    expect(await said()).toEqual([`${c.name}, [email address], insulted two members`, `${b.name} told us that ${c.name} was rude`]);
    expect(await inDesk((_, { storage }) => JSON.stringify(storage.sql.exec('SELECT why FROM log').toArray()))).not.toMatch(new RegExp(`${b.name}|${c.name}|cleo@`, 'i'));
    expect((await caseOf(a, slip)).decided?.why).toBe(`${b.name} told us that ${c.name.toUpperCase()} was rude`);
    for (const who of [b, c]) await deskAt(env).forget('desk', who.num);
    expect(await kept()).not.toMatch(new RegExp(`${b.name}|${c.name}|cleo@`, 'i'));
    expect((await caseOf(a, slip)).decided?.why).toBe('Former member told us that Former member was rude');
  });
  it('keeps the number of a member who left, while the desk forgets their name, their words and their notes', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], text = word(), note = word();
    const it = await post(c, await conference(a), 'Leaves', text), slip = await reported(b, it, 'spam', note);
    await a.ask('POST /api/ops/members/:id', { id: c.num }, { act: 'suspend', why: 'Before leaving' });
    const face = await reported(b, { kind: 'profile', person: c.num });
    for (const who of [b, c]) {
      await deskAt(env).forget('desk', who.num);
      expect(await deskAt(env).forget('desk', who.num)).toEqual({ gone: 0, more: false });
    }
    const kept = await whole(deskAt(env)), found = await caseOf(a, slip);
    for (const gone of [text, note, b.name, c.name]) expect([gone, kept.includes(gone)]).toEqual([gone, false]);
    expect(kept).toContain(c.num); // in the log
    expect((await caseOf(a, face)).target).toEqual({ kind: 'profile', person: 'former' });
    expect(await inDesk((_, { storage }) => JSON.stringify(storage.sql.exec('SELECT * FROM cases').toArray()))).not.toContain(c.num);
    expect([found.about, found.by, found.item]).toEqual([{ id: null, name: 'Former member' }, { id: null, name: 'Former member' }, null]);
  });
});
