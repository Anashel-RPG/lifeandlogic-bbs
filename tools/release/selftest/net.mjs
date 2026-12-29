// follows: proof, place
// Plays the network in the self test: the vendor's own interface, and the two addresses of the board. Any other address is refused, so nothing leaves this computer.
import { Resolver } from 'node:dns/promises';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACCOUNT, HOSTS, STATE, TOKEN } from './where.mjs';

const file = join(STATE, 'vendor.json'), read = () => JSON.parse(readFileSync(file, 'utf8')), ok = (result, more = {}) => Response.json({ success: true, result, ...more });
const no = (code, message, status = 404) => Response.json({ success: false, errors: [{ code, message }] }, { status });
const said = (v) => ({ id: v.id, annotations: { 'workers/tag': v.tag }, metadata: { created_on: '2027-01-01T00:00:00Z' } });

/** One page of a list, as the vendor gives this one: with the count of everything, and no number of pages. */
function paged(list, ask) {
  const page = Number(ask.get('page')), per = Number(ask.get('per_page')), result = list.slice((page - 1) * per, page * per);
  return ok(result, { result_info: { page, per_page: per, count: result.length, total_count: list.length } });
}
function vendor(path, init, ask) {
  if (new Headers(init.headers).get('authorization') !== `Bearer ${TOKEN}`) return no(10000, 'no sign-in', 401);
  const state = read(), [, name, what, id] = /^\/workers\/scripts\/([^/?]+)\/(\w+)(?:\/([^/?]+))?/.exec(path) ?? [], worker = state.workers[name];
  if (name && !worker) return no(10007, 'no such Worker');
  if (what === 'deployments' && init.method === 'POST') {
    worker.serving = JSON.parse(init.body).versions[0].version_id;
    writeFileSync(file, JSON.stringify(state));
    return ok({});
  }
  if (what === 'deployments') return ok({ deployments: [{ versions: [{ version_id: worker.serving, percentage: 100 }] }] });
  if (what === 'versions') return id ? ok(said(worker.versions.find((v) => v.id === id))) : ok({ items: worker.versions.map(said) });
  if (what === 'secrets') return ok(worker.secrets.map((one) => ({ name: one })));
  const all = Object.entries(state.workers), routes = (w) => w.versions.find((v) => v.id === w.serving).config?.routes ?? [];
  if (path === '/workers/domains') return ok(all.flatMap(([service, w]) => routes(w).map((r) => ({ hostname: r.pattern, service }))));
  if (path === '/workers/durable_objects/namespaces') {
    // The account holds other Workers, and theirs come first.
    const others = Array.from({ length: 130 }, (_, i) => ({ id: `other-${i}`, class: 'Other', script: 'another-worker', use_sqlite: true }));
    return paged([...others, ...all.flatMap(([script, w]) => [...new Set(w.versions.flatMap((v) => v.classes ?? []))].map((c) => ({ id: c, class: c, script, use_sqlite: true })))], ask);
  }
  if (path.endsWith('/lifecycle')) return ok({ rules: [{ id: 'end', enabled: true, deleteObjectsTransition: { condition: { type: 'Age', maxAge: 2_592_000 } } }] });
  return path.startsWith('/r2/buckets') ? ok({ buckets: state.buckets.map((one) => ({ name: one })) }) : no(1, `the self test does not play ${path}`);
}
function board(name, path) {
  const worker = read().workers[name], live = worker.versions.find((v) => v.id === worker.serving);
  if (!live.tag) return new Response(null, { status: 404 });
  if (path === '/health') return Response.json({ name: 'll-bbs', version: live.id, tag: live.tag });
  if (path === '/api/mail') return new Response(null, { status: 401 });
  if (path === '/api/desk/board') return Response.json({ conferences: [] });
  const at = join(STATE, 'public', live.id, path === '/' ? 'index.html' : path);
  return existsSync(at) ? new Response(readFileSync(at)) : new Response(null, { status: 404 });
}
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input), start = `/client/v4/accounts/${ACCOUNT}`;
  if (url.host === 'api.cloudflare.com' && url.pathname.startsWith(start)) return vendor(url.pathname.slice(start.length), init, url.searchParams);
  if (Object.hasOwn(HOSTS, url.host)) return board(HOSTS[url.host], url.pathname);
  throw new Error(`the self test asks nobody at ${url.host}`);
};
// A name server says no at its first question about an address, as on the day of a first release.
Resolver.prototype.resolve4 = async (host) => {
  if (!Object.hasOwn(HOSTS, host)) throw new Error(`the self test asks no name server about ${host}`);
  const state = read(), asked = state.asked ?? [];
  if (asked.includes(host)) return ['192.0.2.1'];
  writeFileSync(file, JSON.stringify({ ...state, asked: [...asked, host] }));
  throw Object.assign(new Error('no such name'), { code: 'ENOTFOUND' });
};
// The waits between two questions, and the rest of the objects between two Workers, are not what this test looks at. The limits of time keep their length.
const wait = globalThis.setTimeout, SHORT = new Set([1_500, 5_000, 15_000, 300_000, 330_000]);
globalThis.setTimeout = (work, ms = 0, ...more) => wait(work, SHORT.has(ms) ? 2 : ms, ...more);
