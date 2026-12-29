// follows: proof, owner, vault
// Somebody ends their account. Everybody who keeps their number or their name in a letter hears of it, whoever wrote it there, and the visits end.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import type { Sessions } from '#hub-core/session/person';
import { personAt } from '../../workers/bbs/src/ask';
import { session } from '../../workers/bbs/src/gates';
import { Conference, Person } from '../../workers/bbs/src/index';
import type { Addressee, Num } from '../../workers/bbs/src/shapes/base';
import { gone, leaves, quiet } from '../leave/play';
import { caller, env, HOUR, member, type Member } from '../kit';
import { box, draft, drafts, file, got, history, inside, newId, place, playFiles, playRooms, ready, room, save, sendDraft, settle, to, uploads, wireOf, write } from './kit';

let dana: Member, ann: Member, gil: Member, kit: Member;
beforeEach(async () => {
  holdClock(); playRooms(); quiet();
  [dana, ann, gil, kit] = await Promise.all([member('Dana Quillfeather'), member('Ann Lark'), member('Gil Far'), member('Kit Wren')]);
});
afterEach(letGo);
/** Every table and every entry of the letters of this member, and the list of whom their end visits. */
const TABLES = ['letters', 'letter_words_data', 'named', 'copies', 'mail_history', 'drafts', 'sent', 'correspondents', 'traces', 'owed'];
const read = (value: unknown): unknown => (value instanceof ArrayBuffer ? new TextDecoder().decode(value) : value);
const all = async (m: Member): Promise<string> =>
  JSON.stringify(await inside(m, (_, { storage }) => TABLES.map((t) => storage.sql.exec(`SELECT * FROM ${t}`).toArray().map((r) => Object.values(r).map(read)))));
const visits = (m: Member): Promise<string[]> => inside(m, (_, { storage }) => storage.sql.exec<{ id: string }>("SELECT id FROM traces WHERE place = 'person' ORDER BY id").toArray().map((r) => r.id));
/** Both rounds of the end, by the door, with nobody played. */
const ends = async (m: Member): Promise<void> => {
  const { number } = await leaves(await again(m));
  await gone(m, number);
  // An hour later the pages of the index are joined, and the name leaves them too.
  vi.setSystemTime(Date.now() + 2 * HOUR);
  await settle(dana, ann, gil, kit);
};
/** Somebody who left, as an address: a name for everybody, and no number. */
const LEFT: Addressee = { kind: 'person', id: '', name: 'Former member' };
/** The same member with a session of now: the clock went on for days, and an account ends from a recent one. */
async function again(m: Member): Promise<Member> {
  const { token, id } = await session.mint(env, m.num);
  await inside(m, (object) => (object as unknown as { sessions: Sessions }).sessions.open(id, 'A computer'));
  return caller({ cookie: `__Host-session=${token}` }, m.num, m.name);
}
const answer = async (m: Member, letter: string, how: 'sender' | 'forward', quote = true) =>
  (await m.ask('POST /api/drafts/answer', {}, { parent: { kind: 'letter', id: letter }, to: how, quote })).body;
/** Sends the letter on, with what the member types over it. */
async function forward(m: Member, letter: string, whom: Member, typed = 'Look at this.'): Promise<void> {
  const made = await answer(m, letter, 'forward');
  expect((await save(m, draft(made.id, { ...made, to: [to(whom)], body: `${typed}${made.body}` }))).status).toBe(200);
  expect((await sendDraft(m, made.id, made.rev + 1)).status).toBe(200);
}
const text = async (m: Member, id: string): Promise<string> => (await m.ask('GET /api/mail/:id', { id })).body.body;

describe('everybody who keeps a number is known to its owner', () => {
  it('a blind copy and the person in To know each other in their objects, and no page says it', async () => {
    const sent = await write(ann, { to: [to(dana)], bcc: [to(kit)] }), id = wireOf(sent.id);
    await settle(ann, dana, kit);
    expect(await visits(dana)).toEqual([ann.num, kit.num].sort());
    expect(await visits(kit)).toEqual([ann.num, dana.num].sort());
    const parts = await inside(dana, async (object) => { const part = object.parts!() as Record<string, (next: null) => Promise<unknown>>;
      return JSON.stringify([await part.letters!(null), await part.drafts!(null)]); });
    for (const said of [parts, JSON.stringify((await dana.ask('GET /api/mail/:id', { id })).body),
      JSON.stringify(await history(dana, id))]) expect(said).not.toMatch(new RegExp(`${kit.num}|Kit Wren`));
  });
  it('a draft that was never sent is found too, and only the name leaves it, in To, in Cc and in Bcc', async () => {
    const body = 'My own words for Dana Quillfeather', beside = { to: 'cc', cc: 'bcc', bcc: 'to' } as const, places = ['to', 'cc', 'bcc'] as const;
    for (const place of places) await save(ann, draft(newId(), { [place]: [to(dana)], [beside[place]]: [to(gil)], subject: place, body }));
    await settle(ann);
    expect(await visits(dana)).toEqual([ann.num]);
    await ends(dana);
    const kept = await drafts(ann);
    for (const place of places) expect(kept.find((d) => d.subject === place)).toMatchObject({ to: [], cc: [], bcc: [], [place]: [LEFT], [beside[place]]: [to(gil)], body });
    expect((await box(ann)).map((r) => [r.subject, r.who]).sort()).toEqual([['bcc', 'Gil Far'], ['cc', 'Former member'], ['to', 'Former member']]);
    expect(await all(ann)).not.toContain(dana.num);
  });
  it('somebody whom that person blocked, and who then writes a draft to them, is found too, and one person is asked once for all the saves', async () => {
    // A block leaves one line, in the object of the one who is blocked.
    await personAt(env, ann.num).went(ann.num, 'person', dana.num);
    const met = vi.spyOn(Person.prototype, 'met'), one = draft(newId(), { to: [to(dana)] });
    await save(ann, one);
    await settle(ann);
    for (const rev of [1, 2, 3]) await save(ann, { ...one, rev, body: `Text ${rev}` });
    await settle(ann);
    expect(met.mock.calls).toEqual([[dana.num, ann.num]]);
    await ends(dana);
    expect(await all(ann)).not.toMatch(new RegExp(`${dana.num}|Quillfeather`));
  });
  it('somebody who left before they were asked leaves at once, with no visit', async () => {
    await write(ann, { to: [to(dana)] });
    await settle(ann, dana);
    await ends(dana);
    // A device that comes back from a journey, with the list of addresses that it had.
    await save(ann, draft(newId(), { to: [to(dana)] }));
    expect(await all(ann)).toContain(dana.num);
    await settle(ann);
    expect(await all(ann)).not.toMatch(new RegExp(`${dana.num}|Quillfeather`));
    expect(await drafts(ann)).toMatchObject([{ to: [{ id: '', name: 'Former member' }] }]);
    expect((await box(ann)).map((r) => r.who)).toEqual(expect.arrayContaining(['Former member']));
  });
});

describe('once a person of a letter has left, the others read « Former member » in their place, and keep neither their name nor their number', () => {
  /** Ann wrote to Dana, with Gil in Cc and Kit in Bcc, and the three of them read it. Ann also wrote to the one who leaves alone, in the same place. */
  const theEndOf = (place: 'author' | 'to' | 'cc' | 'bcc') => async (): Promise<void> => {
    const people = { author: ann, to: dana, cc: gil, bcc: kit }, who = people[place], sent = await write(ann, { to: [to(dana)], cc: [to(gil)], bcc: [to(kit)] });
    const alone = place === 'author' ? null : await write(ann, { [place]: [to(who)] }), id = wireOf(sent.id);
    await settle(ann, dana, gil, kit);
    for (const m of [dana, gil, kit]) expect((await m.ask('POST /api/mail/:id/read', { id }, { read: true })).status).toBe(200);
    await settle(dana, gil, kit);
    await ends(who);
    const now = (m: Member): Addressee => (m === who ? LEFT : to(m)), from = who === ann ? { id: null, name: LEFT.name } : { id: ann.num, name: ann.name };
    for (const m of [ann, dana, gil, kit]) if (m !== who) {
      const letter = (await m.ask('GET /api/mail/:id', { id: m === ann ? sent.id : id })).body, { to: first, cc, bcc } = letter;
      expect([letter.from, first, cc, letter.who, letter.body], m.name).toEqual([from, [now(dana)], [now(gil)], now(m === ann ? dana : ann).name, 'High water is at noon.']);
      // The author reads who had a blind copy. That person reads their own name there, and the others read nothing.
      expect(bcc, m.name).toEqual(m === ann ? [now(kit)] : m === kit ? [to(kit)] : []);
      expect(await all(m), m.name).not.toMatch(new RegExp(`${who.num}|${who.name}`, 'i'));
    }
    if (!alone) return;
    expect((await box(ann)).find((r) => r.id === alone.id)!.who).toBe('Former member');
    expect((await history(ann, sent.id)).filter((line) => line.startsWith('read')).sort()).toEqual([dana, gil, kit].map((m) => `read ${now(m).name}`).sort());
  };
  it('the one in To', theEndOf('to'));
  it('the one in Cc', theEndOf('cc'));
  it('the one in Bcc, whom its author alone knows', theEndOf('bcc'));
  it('its author, for each of the three', theEndOf('author'));
});

describe('the name that the board writes over a message that is sent on', () => {
  it.each(['en', 'fr'] as const)('leaves the letters of who sent it on and of who received it, and their search, and the rest of the text stays (%s)', async (lang) => {
    const bea = await member('Bea Finch', { lang });
    await write(dana, { to: [to(bea)], subject: 'Map', body: 'Signed by me, Dana Quillfeather.\nFrom: Dana Quillfeather' });
    await settle(dana, bea);
    await forward(bea, (await got(bea))[0]!.id, gil);
    await settle(bea, gil, dana);
    const [one] = await got(gil), before = await text(gil, one!.id);
    expect(before).toMatch(lang === 'en' ? /\nForwarded message\nFrom: Dana Quillfeather\n/ : /\nMessage transféré\nDe : Dana Quillfeather\n/);
    // Nobody reads the list that finds the name again.
    expect(JSON.stringify((await gil.ask('GET /api/mail/:id', { id: one!.id })).body)).not.toContain(dana.num);
    expect(await visits(dana)).toEqual([bea.num, gil.num].sort());
    await ends(dana);
    const [own] = (await box(bea)).filter((r) => r.way === 'out');
    for (const [m, id] of [[gil, one!.id], [bea, own!.id]] as const) {
      // What Dana wrote in the letter stays with the person who received it.
      expect(await text(m, id)).toBe(before.replace(/(message|transféré)\n(From: |De : )Dana Quillfeather\n/, '$1\n$2Former member\n'));
      expect(await all(m)).not.toContain(dana.num);
      expect((await personAt(env, m.num).search(m.num, 'former', 10) as readonly unknown[]).length).toBe(1);
    }
  });
  it('is found again in a second forward and in an answer with a quote, for each of the names', async () => {
    await write(dana, { to: [to(ann)], body: 'High water' });
    await settle(dana, ann);
    await forward(ann, (await got(ann))[0]!.id, gil);
    await settle(ann, gil);
    const first = (await got(gil))[0]!.id;
    await forward(gil, first, kit);
    const reply = await answer(gil, first, 'sender');
    await settle(gil, kit);
    const last = (await got(kit))[0]!.id;
    expect(await text(kit, last)).toMatch(/\nForwarded message\nFrom: Ann Lark\n[\s\S]*\n> Forwarded message\n> From: Dana Quillfeather\n/);
    await ends(dana);
    expect(await text(kit, last)).toMatch(/\nForwarded message\nFrom: Ann Lark\n[\s\S]*\n> Forwarded message\n> From: Former member\n/);
    // A draft that is open somewhere has a new number, so that an older text does not take its place without a word.
    const [open] = await drafts(gil);
    expect([open!.id, open!.rev, open!.body.includes('> From: Former member')]).toEqual([reply.id, reply.rev + 1, true]);
    await ends(ann);
    for (const m of [gil, kit]) expect(await all(m)).not.toMatch(new RegExp(`${dana.num}|${ann.num}|Quillfeather|quillfeather|Ann Lark`));
  });
  it('comes back with a post that is refused, and leaves that draft with its member', async () => {
    room('c-harbour', 'Harbour Watch');
    const body = 'Look.\n\nForwarded message\nFrom: Dana Quillfeather\nDate: today\nSubject: Map\n\nHigh water', parent = null;
    await personAt(env, ann.num).decided(ann.num, { conference: 'c-harbour', name: 'Harbour Watch', n: 4, state: 'refused', why: 'Not here', by: { id: gil.num, name: gil.name }, at: Date.now(),
      heads: [{ id: dana.num, name: dana.name }], draft: draft('back-harbour-4', { body, parent }) });
    await settle(ann);
    expect(await visits(dana)).toEqual([ann.num]);
    await ends(dana);
    expect(await drafts(ann)).toMatchObject([{ body: body.replace(dana.name, 'Former member'), returned: 'Not here' }]);
    expect(await all(ann)).not.toMatch(new RegExp(`${dana.num}|Quillfeather`));
  });
  it('of a post makes the member who sends it on known to its author', async () => {
    const harbour = room('c-harbour', 'Harbour Watch');
    harbour.read.set(1, { n: 1, from: { id: dana.num, name: dana.name }, subject: 'Rocks', body: 'Two rocks', at: Date.now(), state: 'live', attached: [] } as never);
    await ann.ask('POST /api/drafts/answer', {}, { parent: { kind: 'post', conference: 'c-harbour', n: 1 }, to: 'forward', quote: false });
    await settle(ann);
    expect(await visits(dana)).toEqual([ann.num]);
    await ends(dana);
    expect(await all(ann)).not.toMatch(new RegExp(`${dana.num}|Quillfeather`));
  });
});

describe('a letter that waits while somebody leaves', () => {
  it('goes to the others with « Former member » and no number, and comes back to its author with its file for the one who left', async () => {
    await playFiles(ann);
    uploads.open.add('plan').add('lease');
    const one = await write(ann, { to: [to(dana)], cc: [to(gil)], subject: 'Plan', files: ['plan'] }), two = await write(ann, { to: [to(dana)], subject: 'Lease', files: ['lease'] });
    await settle(ann);
    await ends(dana);
    expect(await drafts(ann)).toEqual([]);
    for (const id of ['plan', 'lease']) {
      await ready(ann, file(id));
      await inside(ann, (object, state) => { state.storage.transactionSync(() => { (object as unknown as { fileReady(f: string): void }).fileReady(id); }); });
    }
    await settle(ann, gil);
    const [arrived] = await got(gil);
    expect((await gil.ask('GET /api/mail/:id', { id: arrived!.id })).body).toMatchObject({ to: [{ id: '', name: 'Former member' }], cc: [to(gil)], subject: 'Plan', attached: [{ id: 'plan' }] });
    expect(await all(gil)).not.toMatch(new RegExp(`${dana.num}|Quillfeather`));
    const back = [...await drafts(ann)].sort((a, b) => a.subject.localeCompare(b.subject));
    expect(back).toMatchObject(['lease', 'plan'].map((id) => ({ returned: 'who', to: [{ id: '', name: 'Former member' }], cc: [], attached: [{ id, ready: true }] })));
    for (const { id } of [one, two]) expect(await history(ann, id)).toContain('refused Former member who');
  });
  it('comes back at once when it waited for its turn', async () => {
    const sent = await write(ann, { to: [to(dana)] });
    await inside(ann, (_, { storage }) => { storage.sql.exec("DELETE FROM owed WHERE kind = 'mail:send'");
      storage.sql.exec("UPDATE copies SET state = 'later', due = ?", Date.now() + 40 * 86_400_000); });
    await settle(ann);
    await ends(dana);
    expect(await drafts(ann)).toMatchObject([{ returned: 'who', to: [{ id: '', name: 'Former member' }], body: 'High water is at noon.' }]);
    expect((await ann.ask('POST /api/mail/:id/unsend', { id: sent.id })).body.rows).toMatchObject([{ who: { id: '', name: 'Former member' }, result: 'gone' }]);
  });
  it('a letter that somebody read before they left can still be asked back, and nobody without a number is called', async () => {
    const sent = await write(ann, { to: [to(dana), to(gil)] });
    await settle(ann, dana, gil);
    await ends(dana);
    expect((await ann.ask('POST /api/mail/:id/unsend', { id: sent.id })).body.rows.map((r) => r.result)).toEqual(['gone', 'gone']);
    await settle(ann);
    expect(await inside(ann, (_, { storage }) => storage.sql.exec('SELECT kind, target FROM owed').toArray())).toEqual([]);
  });
});

describe('the second visit ends within its day', () => {
  it('whatever a neighbour writes with that number, again and again, even just before each visit', async () => {
    await write(ann, { to: [to(dana)] });
    await settle(ann, dana);
    const real = Person.prototype.forget;
    let seen = 0;
    vi.spyOn(Person.prototype, 'forget').mockImplementation(function (this: Person, num: Num, who: Num) {
      if (num === ann.num) { seen++; this.saveDraft(num, draft(newId(), { to: [to(dana)], subject: dana.num })); }
      return real.call(this, num, who);
    });
    const before = Date.now(), { number, ended } = await leaves(dana);
    await gone(dana, number);
    expect(ended).not.toBeNull();
    expect(seen).toBe(2);
    expect(Date.now() - before).toBeLessThan(26 * 3_600_000);
    // The words that Ann typed are hers. The address is not there any more, and neither is the list of whom to visit.
    expect(await drafts(ann)).toMatchObject([{ subject: dana.num, to: [{ id: '', name: 'Former member' }] }, { to: [{ id: '', name: 'Former member' }] }]);
    expect(await visits(ann)).toEqual([]);
    expect(await visits(dana)).toEqual([]);
  });
});

describe('the quoted words of somebody who left, once the post lost them', () => {
  it('leave the copy that its author kept, with its size and its search, and nothing that was received or emptied for the law changes', async () => {
    room('c-harbour', 'Harbour Watch');
    const body = '> The tide turns at noon.\n\nI will come.', now = '> …\n\nI will come.', at = personAt(env, ann.num);
    const lost = (n: number) => at.reworded(ann.num, { conference: 'c-harbour', n, body: now });
    const one = await write(ann, { to: [to(gil), place('c-harbour')], body });
    await settle(ann, gil);
    const two = await write(ann, { to: [place('c-harbour')], body });
    await settle(ann);
    const row = (id: string) => inside(ann, (_, { storage }) => storage.sql.exec<{ body: string; size: number }>('SELECT body, size FROM letters WHERE id = ?', id).one());
    const before = await row(one.id);
    expect(await lost(1)).toBe(true);
    expect([await text(ann, one.id), await text(ann, two.id), await text(gil, wireOf(one.id))]).toEqual([now, body, body]);
    expect((await row(one.id)).size).toBe(before.size - 'The tide turns at noon.'.length + '…'.length + 2);
    expect((await at.search(ann.num, 'turns', 10) as readonly unknown[]).length).toBe(1);
    await at.shutLetter(ann.num, two.id, 'seal'); await settle(ann);
    expect([await lost(2), (await row(two.id)).body]).toEqual([true, '']);
    expect(await lost(9)).toBe(true); // no letter of Ann became that post
  });
});

describe('a seal goes to every copy', () => {
  it('to each conference where the same message was posted, and a removal does not', async () => {
    room('c-harbour', 'Harbour Watch'); room('c-lights', 'Lights');
    const shut = vi.spyOn(Conference.prototype, 'shut').mockReturnValue(true), sent = await write(ann, { to: [to(gil), place('c-harbour'), place('c-lights')] });
    await settle(ann, gil);
    await personAt(env, ann.num).shutLetter(ann.num, sent.id, 'remove');
    await settle(ann);
    expect(shut).not.toHaveBeenCalled();
    await personAt(env, ann.num).shutLetter(ann.num, sent.id, 'seal');
    await settle(ann);
    expect(shut.mock.calls.map((c) => c.slice(0, 3)).sort()).toEqual([['c-harbour', 1, 'seal'], ['c-lights', 1, 'seal']]);
  });
});
