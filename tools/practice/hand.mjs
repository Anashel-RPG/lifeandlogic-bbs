// follows: door, place
// The Worker « hand »: it stands in front of the practice place. It exists in the tools only, and no deploy holds it.
// A request with the token of this start speaks to the hand. Every other request goes to the board, as if it came from the network that the test chose.
import { pack, unpack } from './wire.mjs';

const nobody = () => new Response(null, { status: 404 }), OWN = 'x-practice-hand', WHO = 'x-practice-as', IN_AGENT = / practice\/([\w-]{1,40})$/;
const HOME = { ip: '203.0.113.10', country: 'CA', asn: 64500, score: 99 };
/** name -> network. The test writes them, and `default` serves a request that names nobody. */
const people = new Map();

/** The scenes of the pictures, told by scenes.mjs: { token, looks: { stripes: address } } or { token, pages: { mail: { cookies, html } } }. Nothing answers before that. */
let scenes = null;
const STILL = 'practice-still=1';
/** The address of a scene signs the browser in, then goes to the page. */
function sceneAt(path) {
  const [, token, look, name] = /^\/practice-scene\/([\w-]+)\/(\w+)\/(\w+)$/.exec(path) ?? [];
  if (!scenes?.token || token !== scenes.token) return nobody();
  if (scenes.looks) return scenes.looks[look] ? new Response(null, { status: 302, headers: { location: `${scenes.looks[look]}/${name}` } }) : nobody();
  const scene = scenes.pages[name], headers = new Headers({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  if (!scene) return nobody();
  for (const c of [STILL, ...scene.cookies]) headers.append('set-cookie', `${c}; Path=/; Secure; HttpOnly; SameSite=Lax`);
  return new Response(scene.html, { headers });
}
/** A picture changes nothing: what the page writes gets a good answer and goes nowhere, so the next picture finds the same board. */
const isStill = (request) => scenes !== null && !['GET', 'HEAD'].includes(request.method) && (request.headers.get('cookie') ?? '').split('; ').includes(STILL);

/** What Cloudflare says of a request: https://developers.cloudflare.com/workers/runtime-apis/request/#incomingrequestcfproperties */
function cfOf(who) {
  const { country, asn, score } = who;
  return {
    asn, asOrganization: 'Practice Network', colo: 'YUL', continent: 'NA', country, httpProtocol: 'HTTP/2', tlsVersion: 'TLSv1.3', tlsCipher: 'AEAD-AES128-GCM-SHA256', timezone: 'America/Toronto',
    botManagement: { score, verifiedBot: false, corporateProxy: false, staticResource: false, ja3Hash: '', ja4: '', detectionIds: [] }, ...who.cf,
  };
}

function board(request, env) {
  const headers = new Headers(request.headers), agent = headers.get('user-agent') ?? '', inAgent = IN_AGENT.exec(agent)?.[1];
  const name = headers.get(WHO) ?? inAgent ?? 'default', who = { ...HOME, ...people.get('default'), ...people.get(name) };
  headers.delete(WHO);
  if (inAgent) headers.set('user-agent', agent.replace(IN_AGENT, ''));
  for (const [key, value] of [['cf-connecting-ip', who.ip], ['x-real-ip', who.ip], ['cf-ipcountry', who.country], ['cf-ray', `${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}-YUL`],
    ['x-forwarded-proto', 'https']]) headers.set(key, value);
  return env.BOARD.fetch(new Request(request, { headers, redirect: 'manual', cf: cfOf(who) }));
}

const ACTS = {
  scenes: (_, given) => { scenes = given; },
  people: (_, given) => { for (const [name, who] of Object.entries(given)) people.set(name, who); },
  ask: (env, worker, method, args) => {
    const it = env[worker];
    if (!it) throw new ReferenceError(`the hand holds no « ${worker} »`);
    return it[method](...args);
  },
};

export default {
  async fetch(request, env) {
    const given = request.headers.get(OWN);
    if (given === null) {
      const { pathname } = new URL(request.url);
      if (pathname.startsWith('/practice-scene/')) return sceneAt(pathname);
      return isStill(request) ? Response.json({ ok: true }) : board(request, env);
    }
    if (!env.TOKEN || given !== env.TOKEN) return nobody();
    try {
      const [act, ...args] = unpack(await request.text());
      return new Response(pack({ ok: await ACTS[act](env, ...args) }));
    } catch (e) {
      return new Response(pack({ no: { name: e?.name ?? 'Error', message: String(e?.message ?? e) } }));
    }
  },
};
