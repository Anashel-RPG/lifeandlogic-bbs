// follows: proof, door
import { describe, expect, it } from 'vitest';
import { CLOSED, refused } from '../../workers/bbs/src/public/countries';
import { call, env, HOST, member, visitor } from '../kit';

const from = (country: string | undefined, path = '/', init: RequestInit = {}): Request => new Request(HOST + path, { ...init, ...(country ? { cf: { country } } : {}) } as RequestInit);

const LINK = /<link rel="stylesheet" href="(\/assets\/[^"]+\.css)">/g;

describe('the closed countries', () => {
  it('the list is these seven, and no other', () => {
    expect([...CLOSED].sort()).toEqual(['BY', 'CU', 'IR', 'KP', 'RU', 'SY', 'T1']);
  });
  it('each one gets the short refusal in French, then in English, on every kind of page', async () => {
    for (const country of CLOSED) for (const path of ['/', '/conferences', '/c/c-harbour', '/sign-in', '/nowhere']) {
      const answer = await refused(from(country, path)), text = await answer!.text();
      expect([answer!.status, answer!.headers.get('cache-control'), answer!.headers.get('x-robots-tag')], `${country} ${path}`).toEqual([403, 'private, no-store, no-transform', 'noindex, nofollow']);
      expect(text).toMatch(/<div lang="fr"><h1>Le babillard est fermé dans votre pays[^]*<div lang="en"><h1>The board is closed in your country/);
      expect([new TextEncoder().encode(text).length < 2000, answer!.headers.has('set-cookie'), text.includes('<script')]).toEqual([true, false, false]);
      expect(text).not.toContain(country === 'T1' ? 'Tor' : `>${country}<`);
    }
  });
  it('the refusal has the sheet of the other public pages, which the edge gives to every country', async () => {
    const look = async (answer: Response) => [...(await answer.text()).matchAll(LINK)].map(([, path]) => path!), [sheet, ...more] = await look((await refused(from('RU')))!);
    expect([sheet !== undefined, more]).toEqual([true, []]); expect(await look(await visitor.fetch('/nowhere'))).toEqual([sheet]);
    expect((await env.ASSETS.fetch(new URL(sheet!, HOST))).status).toBe(200);
  });
  it('a program gets one word, at a door, at a file and at each write', async () => {
    for (const [path, init] of [['/api/hello', {}], ['/files/export/1', {}], ['/sign-in', { method: 'POST' }], ['/api/line', { headers: { upgrade: 'websocket' } }]] as const) {
      const answer = await refused(from('RU', path, init));
      expect([answer!.status, await answer!.json()], path).toEqual([403, { error: 'CLOSED' }]);
    }
  });
  it('an open country, and a request whose country nobody read, pass', () => {
    for (const country of ['CA', 'FR', 'US', 'KR', undefined]) expect(refused(from(country)), String(country)).toBeNull();
  });
  it('a header of the caller neither closes nor opens the board', async () => {
    expect(refused(from('CA', '/', { headers: { 'cf-ipcountry': 'RU' } }))).toBeNull();
    expect((await refused(from('RU', '/', { headers: { 'cf-ipcountry': 'CA' } })))?.status).toBe(403);
  });
  it('the version that runs answers everywhere', () => {
    expect(refused(from('RU', '/health'))).toBeNull();
  });
  it('the Worker asks it before everything, for a member too', { timeout: 60_000 }, async () => {
    const a = await member('Cleo Away'), cookie = { headers: { cookie: a.cookie } };
    expect((await call(from('CA', '/api/hello', cookie))).status).not.toBe(403);
    for (const path of ['/', '/conferences', '/api/hello', '/first.js']) expect((await call(from('RU', path, cookie))).status, path).toBe(403);
    expect((await call(from('RU', '/health'))).status).toBe(200);
  });
});
