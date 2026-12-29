// follows: proof, place
// The tests read the live settings of the Workers, with invented secrets and the outside closed (runtime-tests). The stand-in of the practice place plays the portal.
import { join } from 'node:path';
import { build } from 'esbuild';
import { unstable_readConfig } from 'wrangler';
import { cutSetting } from '../hub-core/check/bites.ts';

const at = (name) => join(import.meta.dirname, '../workers', name, 'wrangler.jsonc'), BBS = at('bbs'), SEAL = at('seal'), STAND_IN = at('stand-in'), TELEMETRY = at('telemetry');
const KEYS = { SESSION_SECRET_1: 'invented-for-the-test-'.repeat(2), OPERATORS: 'operator@example.com', INVITED: '' };
const seal = unstable_readConfig({ config: SEAL }), own = cutSetting(BBS, unstable_readConfig({ config: BBS }), {
  keys: { ...KEYS, PATIENCE: 5 }, differs: { PATIENCE: 'ten servers at once on one computer are slow, and slow is not silent' },
});
const packed = async (entry) => (await build({ entryPoints: [entry], bundle: true, format: 'esm', write: false, external: ['cloudflare:*', 'node:*'], loader: { '.txt': 'text' } })).outputFiles[0].text;
const stand = unstable_readConfig({ config: STAND_IN }), listens = unstable_readConfig({ config: TELEMETRY }), board = unstable_readConfig({ config: BBS });
const [text, played, listener, whole] = await Promise.all([packed(seal.main), packed(stand.main), packed(listens.main), packed(board.main)]);
// The mail service is outside, and the outside is closed: the seal of the tests keeps each letter in a list that a test reads with `letters()` of test/kit.ts.
const POST = `const { DurableObject, WorkerEntrypoint } = await import('cloudflare:workers');
export class Vault extends WorkerEntrypoint { get() { return 'invented-key'; } }
export class Outbox extends DurableObject {
  async fetch(request) { const all = (await this.ctx.storage.get('all')) ?? []; if (request.method === 'GET') return Response.json(all); all.push(await request.json()); await this.ctx.storage.put('all', all.slice(-200)); return Response.json({ id: 'invented' }); } }
export default { fetch: (request, env) => env.OUTBOX.getByName('all').fetch(request) };`;
const mail = { name: 'mail-of-the-tests', modules: true, script: POST, compatibilityDate: seal.compatibility_date, durableObjects: { OUTBOX: { className: 'Outbox', useSQLite: true } } };
// The runner keeps back what the board writes in its log, and not what the seal writes: a run of all the tests printed twelve thousand lines of it.
const neighbour = {
  name: seal.name, modules: true, script: `console.log = () => {};\n${text}`, compatibilityDate: seal.compatibility_date, compatibilityFlags: seal.compatibility_flags,
  bindings: { ...seal.vars, NAMES_SECRET_1: 'invented-for-the-names-'.repeat(2) }, serviceBindings: { RESEND_KEY: { name: mail.name, entrypoint: 'Vault' } }, outboundService: mail.name,
};
const portal = {
  name: 'portal-of-the-tests', modules: true, script: `console.log = () => {};\n${played}`, compatibilityDate: stand.compatibility_date, compatibilityFlags: stand.compatibility_flags,
  bindings: { SEED: 'invented-for-the-portal-'.repeat(2) }, outboundService: mail.name,
  durableObjects: { POST_OFFICE: { className: 'PostOffice', useSQLite: true } },
};
const telemetry = {
  name: listens.name, modules: true, script: `console.log = () => {};\n${listener}`, compatibilityDate: listens.compatibility_date, compatibilityFlags: listens.compatibility_flags,
  durableObjects: { COUNTS: { className: 'Counts', useSQLite: true } }, outboundService: mail.name,
};
// A whole board beside the tests, with a name of its own. The tests call their board as a function, and no listener hears a function.
// This one answers real requests, and the listener hears it as it hears the board that people use. Only test/telemetry/ calls it.
const PAGES = "export default { fetch: (request) => new Response('<!doctype html>', { headers: { 'content-type': 'text/html; charset=utf-8' }, status: new URL(request.url).pathname === '/' ? 200 : 404 }) };";
const pages = { name: 'pages-of-the-tests', modules: true, script: PAGES, compatibilityDate: board.compatibility_date };
const named = (list, of) => Object.fromEntries(list.map((one) => [one.binding ?? one.name, of(one)]));
const heard = {
  name: 'board-that-is-heard', modules: true, script: `console.log = () => {};\n${whole}`, compatibilityDate: board.compatibility_date, tails: [telemetry.name], outboundService: mail.name,
  bindings: { ...board.vars, ...KEYS, PATIENCE: 5, CF_VERSION_METADATA: { id: 'invented', tag: 'aaaaaaa', timestamp: '2026-12-27T00:00:00Z' } },
  durableObjects: named(board.durable_objects.bindings, (one) => ({ className: one.class_name, useSQLite: true })), r2Buckets: named(board.r2_buckets, (one) => `heard-${one.bucket_name}`),
  serviceBindings: { ...named(board.services, (one) => ({ name: one.service, entrypoint: one.entrypoint, props: one.props })), ASSETS: pages.name },
};
// The runner looks for the secrets that the settings name in the surroundings, and complains for each file when it finds none.
Object.assign(process.env, KEYS);
export default { ...own, miniflare: { ...own.miniflare, workers: [neighbour, mail, portal, telemetry, pages, heard],
  // One object of the board that is heard: a test calls it, and compares what the listener counts with its own count.
  durableObjects: { ...own.miniflare?.durableObjects, HEARD_ACCESS: { className: 'Access', scriptName: heard.name } },
  bindings: { ...own.miniflare?.bindings, PORTAL_PAGE: 'https://portal.example.com/connect/bbs', PORTAL_NAME: 'portal.example.com', PORTAL_HOME: 'https://portal.example.com/home' }, serviceBindings: { ...own.miniflare?.serviceBindings, LETTERS: mail.name, HEARD: heard.name,
    TELEMETRY: { name: telemetry.name, entrypoint: 'Desk', props: { caller: board.name } },
    // Two callers that the listener must refuse: one with another name, and one with none.
    STRANGER: { name: telemetry.name, entrypoint: 'Desk', props: { caller: 'll-bbs-seal' } }, NAMELESS: { name: telemetry.name, entrypoint: 'Desk' }, LISTENER: telemetry.name,
    PORTAL: { name: portal.name, entrypoint: 'BoardLink' }, HAND: { name: portal.name, entrypoint: 'Letters', props: { caller: 'hand' } } } } };
