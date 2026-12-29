// follows: proof
import { describe, expect, it } from 'vitest';
import register from '../../workers/bbs/doors.txt?raw';
import own from '../../workers/bbs/practice.json';
import settings from '../../workers/bbs/wrangler.jsonc?raw';
import { practiceOf, shared, type Config } from '#hub-core/release/practice';
import { door } from '../../workers/bbs/src/index';
import { call, HOST, member, visitor } from '../kit';

type Env = Cloudflare.Env;
const live = JSON.parse(settings.replace(/^\s*\/\/.*$/gm, '')) as Config;
const hosts = (vars: unknown) => (vars as Env).HOSTS.split(',');
const routes = (all: unknown) => ((all ?? []) as (string | { pattern: string })[]).map((r) => (typeof r === 'string' ? r : r.pattern).split('/')[0]);

describe('the settings', () => {
  it('no address reaches it but a route that somebody wrote, and HOSTS names it', () => {
    expect([live.workers_dev, live.preview_urls, live.route]).toEqual([false, false, undefined]);
    for (const host of routes(live.routes)) expect(hosts(live.vars)).toContain(host);
  });
  it('the practice place names no store of live, and answers under its own address alone', () => {
    const next = practiceOf(live, own as never);
    expect(next.name).toBe(`${live.name}-next`);
    expect(shared(live, next, own as never)).toEqual([]);
    for (const host of hosts(next.vars)) expect(host === own.host || host.endsWith(`.${own.host}`), host).toBe(true);
  });
  it('the register that a person reads is the table that runs', () => {
    expect(register.split('\n').filter((l) => l && !l.startsWith('#'))).toEqual(door.lines);
  });
  it('each counted way in has its limit in the settings', () => {
    const counts = door.table.flatMap((line) => ('count' in line && line.count ? [line.count] : [])), known = Object.keys((live.vars as unknown as Env).LIMITS.doors);
    for (const name of counts) expect(known).toContain(name);
  });
});

describe('the page', () => {
  it('comes whole, under our policy, and nobody may rewrite it on the way', async () => {
    const page = await call(new Request(`${HOST}/`)), policy = page.headers.get('content-security-policy') ?? '';
    expect([page.status, page.headers.get('cache-control')]).toEqual([200, 'no-cache, no-transform']);
    expect(policy).toContain("script-src 'self'; style-src 'self'");
    expect(policy).toContain("require-trusted-types-for 'script'");
    expect(policy).not.toContain('unsafe');
  });
  it('an address that nobody wrote gets our own page, with a session and without one', async () => {
    const a = await member('Ada Page');
    for (const answer of [await visitor.fetch('/admin'), await a.fetch('/admin')]) expect([answer.status, answer.headers.get('cache-control')]).toEqual([404, 'private, no-store, no-transform']);
  });
  it('says the version that runs', async () => {
    expect(await (await visitor.fetch('/health')).json()).toMatchObject({ name: 'll-bbs' });
  });
});
