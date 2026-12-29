// follows: proof, edge, owner
// The same pages over the real board and real conferences, with nothing played: what the server tells a visitor, from the conference to the page.
import { expect, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { boardAt, conferenceAt, wordsAt } from '../../workers/bbs/src/ask';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import type { Founding } from '../../workers/bbs/src/conf/rules';
import type { Stored } from '../../workers/bbs/src/inside';
import { env, member, ring, visitor } from '../kit';

const page = async (path: string): Promise<{ status: number; text: string }> => { const r = await visitor.fetch(path); return { status: r.status, text: await r.text() }; };
const nothing: Pick<Founding, 'about' | 'parent' | 'hidden' | 'supervised'> = { about: 'Write to ada@example.com', parent: null, hidden: false, supervised: false };
const CARD: Stored = { id: 'f-thecardofada', key: 'files/none', name: 'card of ada@example.com.txt', size: 9, type: 'txt', print: 'abc' };

it('a visitor reads the post of an open conference, and nothing of the one that is for members', async () => {
  const ada = await member('Ada Lark'), made: string[] = [];
  for (const [id, name, more] of [['c-openpier', 'Open Pier', { visitors: 'reader' }], ['c-memberspier', 'Members Pier', {}], ['c-shutpier', 'Shut Pier', { hidden: true }]] as const) {
    const it_ = await conferenceAt(env, id).open(id, { id: ada.num, name: ada.name }, { ...nothing, name, ...more } as Founding);
    expect(isRefusal(it_), name).toBe(false);
    const post = { id: `l-${id}`, from: { id: ada.num, name: ada.name }, subject: `Lantern of ${name}`, body: 'Write to ada@example.com <b>now</b>', files: [], parent: null, at: Date.now() };
    const sent = await conferenceAt(env, id).post(id, post);
    if (isRefusal(sent)) throw new Error(sent.refused);
    made.push(`/c/${id}/${sent.n}`);
    // A title and a file that hold an address.
    const second = await conferenceAt(env, id).post(id, { ...post, id: `m-${id}`, subject: 'Lantern from ada@example.com', files: [CARD] });
    if (isRefusal(second)) throw new Error(second.refused);
    await ring(conferenceAt(env, id));
  }
  await ring(boardAt(env));
  await vi.waitFor(async () => { await forgetCopies(); expect((await page(made[0]!)).status).toBe(200); }, { timeout: 40_000, interval: 300 });
  const { text } = await page(made[0]!);
  expect(text).toContain('Lantern of Open Pier');
  expect(text).toContain('Ada Lark');
  expect(text).toContain('Write to [email address] &#60;b&#62;now&#60;/b&#62;');
  expect(text).not.toContain('ada@example.com');
  for (const path of ['/c/c-openpier', '/conferences', '/sitemap.xml', '/llms.txt']) {
    const all = await page(path);
    expect(all.status, path).toBe(200);
    expect(all.text, path).not.toMatch(/Members Pier|Shut Pier|c-memberspier|c-shutpier/);
  }
  for (const path of [made[1]!, made[2]!, '/c/c-memberspier', '/c/c-shutpier']) expect((await page(path)).status, path).toBe(404);

  // The same words by the raw doors: none gives an address to a visitor, and a member reads them whole.
  await ring(wordsAt(env));
  for (const path of [...['', '/posts', '/posts/1', '/posts/2', '/library'].map((p) => `/api/conferences/c-openpier${p}`), '/api/desk/board', '/api/search?q=lantern&where=conferences']) {
    const [seen, whole] = await Promise.all([page(path), ada.fetch(path).then((r) => r.text())]);
    expect(seen.status, path).toBe(200);
    expect(seen.text, path).toContain('[email address]');
    expect(seen.text, path).not.toMatch(/@|%40/);
    expect(whole, path).toContain('ada@example.com');
  }
  expect(JSON.parse((await page('/api/search?q=ada%40example.com&where=conferences')).text)).toMatchObject({ hits: [], more: false });
}, 90_000);
