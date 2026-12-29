// follows: proof, queue, ceiling
// What comes long after the sending: a right that is gone when the post leaves, a file that nobody will ever have, words that a letter leaves behind, and an end that visits hundreds of long drafts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import { conferenceAt } from '../../workers/bbs/src/ask';
import { Person } from '../../workers/bbs/src/index';
import type { Addressee } from '../../workers/bbs/src/shapes/base';
import { gone, leaves, quiet } from '../leave/play';
import { operator } from '../ops/help';
import { env, HOUR, member, ring, type Member } from '../kit';
import { draft, drafts, file, got, inside, marks, newId, people, playFiles, ready, save, settle, to, uploads, write } from './kit';

let dana: Member, eve: Member;
beforeEach(async () => { holdClock(); quiet(); uploads.ready.clear(); uploads.open.clear(); [dana, eve] = await Promise.all([member('Dana Quillfeather'), member('Eve Lark')]); });
afterEach(letGo);
const later = (ms: number): void => void vi.setSystemTime(Date.now() + ms);

describe('a post that waited its turn', () => {
  it('of an operator who left the list meanwhile comes back, and those that left before stay', async () => {
    const helper = await operator('Hal'), { burst, seconds } = env.LIMITS.posts.first, was = env.OPERATORS;
    const { id } = (await eve.ask('POST /api/conferences', {}, { name: `Read only ${newId()}`, about: '', parent: null, hidden: false, supervised: false })).body;
    expect((await eve.ask('PUT /api/conferences/:id', { id }, { everyone: 'reader' })).status).toBe(200);
    const there: Addressee = { kind: 'conference', id, name: 'Read only' };
    const titles = async (): Promise<string[]> => (await eve.ask('GET /api/conferences/:id/posts', { id })).body.rows.map((r) => r.subject);
    for (let i = 0; i <= burst; i++) await write(helper, { to: [there], subject: `Notice ${i}` });
    await ring(...people(helper), conferenceAt(env, id));
    expect(await titles()).toHaveLength(burst);
    Object.assign(env, { OPERATORS: 'second@example.com' });
    try {
      later(seconds * 1000);
      await ring(...people(helper), conferenceAt(env, id));
      expect(await titles()).toHaveLength(burst);
      expect(await drafts(helper)).toMatchObject([{ subject: `Notice ${burst}`, returned: 'reader', to: [{ id }] }]);
    } finally { Object.assign(env, { OPERATORS: was }); }
  });
});

describe('a letter whose author left while its receiver was silent', () => {
  it('leaves no file and no mark, and never arrives', async () => {
    const paper = file('paper');
    await playFiles(dana);
    await ready(dana, paper);
    const silent = vi.spyOn(Person.prototype, 'receive').mockImplementation(() => { throw new Error('nobody answers'); });
    await write(dana, { to: [to(eve)], files: ['paper'] });
    await settle(dana);
    expect(await marks(paper)).toEqual(expect.arrayContaining([expect.stringMatching(new RegExp(`^${eve.num}\\.l-`))]));
    // The upload itself is played, so its own mark leaves by hand.
    await env.FILES.delete(`holds/${paper.key}/${dana.num}.uploads`);
    silent.mockRestore();
    const { number } = await leaves(dana);
    await gone(dana, number);
    await settle(eve);
    expect([await marks(paper), await env.FILES.head(paper.key), await got(eve)]).toEqual([[], null, []]);
  });
});

describe('an end that visits many long drafts', () => {
  it('takes them a few at a time, each once, and goes on where it was', async () => {
    const long = '’'.padEnd(200_000, 'a sentence of a draft. '), many = 12, pages: number[] = [];
    for (let i = 0; i < many; i++) expect((await save(eve, draft(newId(), { to: [to(dana)], subject: `Plan ${i}`, body: long }))).status).toBe(200);
    await settle(eve);
    for (let more = true; more;) {
      const page = await inside(eve, (object, { storage }) => storage.transactionSync(() => object.drops!(dana.num))) as { gone: number; more: boolean };
      pages.push(page.gone); more = page.more;
    }
    expect(Math.max(...pages)).toBeLessThanOrEqual(5);
    // One for each draft, and one for the line that says that they know me.
    expect(pages.reduce((sum, n) => sum + n, 0)).toBe(many + 1);
    const all = await inside(eve, (_, { storage }) => storage.sql.exec<{ to: string; long: number }>(
      "SELECT json_extract(content, '$.to') AS \"to\", LENGTH(content) > 200000 AS long FROM drafts").toArray());
    expect(all).toEqual(Array.from({ length: many }, () => ({ to: '[{"kind":"person","id":"","name":"Former member"}]', long: 1 })));
  });
});

describe('the words of a letter that is not there any more', () => {
  const pages = (m: Member, word: string): Promise<number> => inside(m, (_, { storage }) =>
    storage.sql.exec<{ block: ArrayBuffer }>('SELECT block FROM letter_words_data').toArray().filter((r) => new TextDecoder('latin1').decode(r.block).includes(word)).length);
  it('leave the pages of the index within two hours, and a search still finds the others', async () => {
    const back = await write(dana, { to: [to(eve)], body: 'xjresign on monday' });
    for (let i = 0; i < 5; i++) await write(dana, { to: [to(eve)], body: `plain words ${i}` });
    await settle(dana, eve);
    expect(await pages(eve, 'xjresign')).toBeGreaterThan(0);
    expect((await dana.ask('POST /api/mail/:id/unsend', { id: back.id })).body.rows).toMatchObject([{ result: 'gone' }]);
    later(2 * HOUR);
    await settle(eve);
    expect([await pages(eve, 'xjresign'), await pages(eve, 'plain') > 0]).toEqual([0, true]);
    // One joined page, and one more letter that leaves it.
    const [first] = await got(eve);
    await write(dana, { to: [to(eve)], body: 'xkreturned soon' });
    await settle(dana, eve);
    const again = (await got(eve)).find((r) => r.id !== first!.id && r.at >= first!.at)!;
    expect(await pages(eve, 'xkreturned')).toBeGreaterThan(0);
    await inside(eve, (object, { storage }) => storage.transactionSync(() => object.remove!(object.row!(again.id))));
    later(2 * HOUR);
    await settle(eve);
    expect(await pages(eve, 'xkreturned')).toBe(0);
  });
  it('would stay with the setting « secure-delete », which the engine takes and does not follow in a table that keeps no text', async () => {
    await write(dana, { to: [to(eve)], body: 'xjresign on monday' });
    await settle(dana, eve);
    await inside(eve, (_, { storage }) => {
      storage.sql.exec("INSERT INTO letter_words (letter_words, rank) VALUES ('secure-delete', 1)");
      storage.sql.exec("DELETE FROM letter_words WHERE rowid IN (SELECT n FROM letters WHERE body LIKE 'xjresign%')");
    });
    expect(await pages(eve, 'xjresign')).toBeGreaterThan(0);
  });
});
