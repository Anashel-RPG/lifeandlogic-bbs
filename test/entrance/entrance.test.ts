// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import { nameOf } from '#hub-core/object/name';
import type { Sessions } from '#hub-core/session/person';
import { personAt } from '../../workers/bbs/src/ask';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import { session } from '../../workers/bbs/src/gates';
import type { Facts } from '../../workers/bbs/src/sign/person';
import { caller, DAY, env, member, visitor } from '../kit';
import { operator } from '../ops/help';

describe('the entrance of the board', () => {
  it('a token in a header opens nothing, and the cookie alone does', async () => {
    const alex = await member('Entrance Alex'), token = alex.cookie.split('=').slice(1).join('=');
    expect((await alex.ask('GET /api/desk')).status).toBe(200);
    expect((await caller({ authorization: `Bearer ${token}` }).ask('GET /api/desk')).status).toBe(401);
    expect((await caller({ authorization: `Bearer ${token}`, cookie: '__Host-session=nothing' }).ask('GET /api/desk')).status).toBe(401);
  });
  it('a body that is still arriving when its member is suspended does nothing', async () => {
    const cleo = await member('Entrance Cleo'), pipe = new TransformStream<Uint8Array, Uint8Array>(), pen = pipe.writable.getWriter();
    const words = new TextEncoder().encode(JSON.stringify({ name: 'Slow Pier', about: '', parent: null }));
    const going = cleo.fetch('/api/conferences', { method: 'POST', headers: { 'content-type': 'application/json' }, body: pipe.readable });
    void pen.write(words.slice(0, 9));
    await scheduler.wait(100);
    await runInDurableObject(personAt(env, cleo.num), (_, state) => {
      state.storage.kv.put('facts', { ...state.storage.kv.get<Facts>('facts')!, standing: 'suspended' });
    });
    void pen.write(words.slice(9));
    void pen.close();
    expect((await going).status).toBe(403);
    // The same words from a member who may.
    expect((await (await member('Entrance Dora')).ask('POST /api/conferences', {}, { name: 'Slow Pier', about: '', parent: null } as never)).status).toBe(200);
  });
  it('an operator whose session ends while the words are still arriving does nothing', async () => {
    const boss = await operator('Boss'), olaf = await member('Entrance Olaf'), pipe = new TransformStream<Uint8Array, Uint8Array>(), pen = pipe.writable.getWriter();
    const words = new TextEncoder().encode(JSON.stringify({ act: 'suspend', why: 'Too late', days: 3 }));
    const going = boss.fetch(`/api/ops/members/${olaf.num}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: pipe.readable });
    void pen.write(words.slice(0, 9));
    await scheduler.wait(300);
    expect((await boss.ask('POST /api/sign-out')).status).toBe(200);
    void pen.write(words.slice(9));
    void pen.close();
    expect((await going).status).toBe(401);
    expect((await olaf.ask('GET /api/hello')).body).toMatchObject({ me: { standing: 'member' } });
  });
  it('a session that is renewed goes to the cookie, even when the page adds a header', async () => {
    const mara = await member('Entrance Mara');
    // One day before its end: the first page that opens renews the session.
    await runInDurableObject(personAt(env, mara.num), (_, state) => { state.storage.sql.exec('UPDATE sessions SET ends = ?', Date.now() + DAY); });
    const answer = await caller({ cookie: mara.cookie, authorization: 'Bearer x' }).ask('GET /api/hello');
    expect(answer.status).toBe(200);
    expect(answer.headers.get('x-session')).toBeNull();
    expect(answer.headers.get('set-cookie')).toMatch(/^__Host-session=s1\..*; HttpOnly; /);
  });
  it('a member has one count for a door, from every browser', async () => {
    const nils = await member('Entrance Nils'), { token, id } = await session.mint(env, nils.num);
    await runInDurableObject(personAt(env, nils.num), (object) => { (object as unknown as { sessions: Sessions }).sessions.open(id, 'A phone'); });
    const phone = caller({ cookie: `__Host-session=${token}` }), room = { name: 'Two Browsers', about: '', hidden: false, invite: [] };
    expect((await nils.ask('POST /api/rooms', {}, room as never)).status).toBe(200);
    expect((await phone.ask('POST /api/rooms', {}, room as never)).status).toBe(200);
    // Both are in one count: a third one, when two are the most, waits.
    expect((await env.TRIES.getByName(nameOf('person', nils.num)).count('make-room', { most: 2, seconds: DAY / 1000 }, false)).ok).toBe(false);
  });
  it('each copy at the edge says whose it is, because the practice place shares the edge of the live one', async () => {
    await forgetCopies();
    const put = vi.spyOn(caches.default, 'put'), ours = `/${encodeURIComponent(env.HOSTS)}/`;
    const lena = await member('Entrance Lena'), made = await lena.ask('POST /api/conferences', {}, { name: 'Edge Pier', about: '', parent: null } as never);
    expect(made.status).toBe(200);
    for (const path of ['/api/desk/board', `/api/conferences/${(made.body as { id: string }).id}/posts`, '/conferences', '/sitemap.xml', '/llms.txt']) await visitor.fetch(path);
    await vi.waitFor(() => { expect(put.mock.calls.length).toBeGreaterThan(3); });
    for (const [key] of put.mock.calls) expect(String(key instanceof Request ? key.url : key)).toContain(ours);
    put.mockRestore();
  });
});
