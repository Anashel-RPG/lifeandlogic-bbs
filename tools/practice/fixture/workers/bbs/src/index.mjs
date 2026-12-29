// follows: simple, proof
// A tiny board with one of each thing that a practice place must play: an object with an alarm, an object with lines, files, a letter, a network.
import { BaseObject } from '#hub-core/object/base';
import { health } from '#hub-core/release/version';
import { callVendor } from '#hub-core/vault/vendor';

const HOUR = 3_600_000, OUTSIDE = 20_000;
/** The mail service, called as the seal calls it. */
const mail = (env) => ({ name: 'mail', host: 'api.resend.com', key: env.POST_KEY, header: (key) => ['authorization', `Bearer ${key}`], seconds: 15 });

export class Box extends BaseObject {
  static STEPS = [
    { name: 'notes', sql: 'CREATE TABLE notes (id TEXT PRIMARY KEY, words TEXT NOT NULL, at INTEGER NOT NULL)' },
    { name: 'words', sql: 'CREATE VIRTUAL TABLE words USING fts5(said)' },
  ];
  jobs() {
    return {
      letter: { seconds: 20, run: async (signal) => {
        const { kv } = this.ctx.storage, to = kv.get('to'), headers = { 'content-type': 'application/json', 'idempotency-key': `letter-${to}` };
        const body = JSON.stringify({ from: 'Board <board@example.com>', to: [to], subject: 'Hello', text: `https://${this.env.HOSTS}/sign-in#secret` });
        try {
          kv.put('answer', { status: 200, quota: await callVendor(mail(this.env), '/emails', { method: 'POST', signal, headers, body }, async (r) => r.headers.get('x-resend-daily-quota')) });
        } catch (e) { kv.put('answer', { status: e.status, quota: null }); throw e; }
        return null;
      } },
      // Each ring writes the hour that the object believes.
      hourly: { seconds: 5, run: () => { this.note(`ring ${new Date().toISOString()}`); return Date.now() + HOUR; } },
    };
  }
  note(words) {
    this.ctx.storage.sql.exec('INSERT INTO notes VALUES (?, ?, ?)', crypto.randomUUID(), words, Date.now());
    this.ctx.storage.sql.exec('INSERT INTO words VALUES (?)', words);
  }
  forget() {
    this.ctx.storage.sql.exec('DELETE FROM notes');
    this.ctx.storage.sql.exec('DELETE FROM words');
    this.ctx.storage.sql.exec("INSERT INTO words (words) VALUES ('optimize')");
  }
  send(to) { this.ctx.storage.kv.put('to', to); this.wakeFor('letter'); }
  hourly() { this.wakeFor('hourly', Date.now() + HOUR); }
  time() { const d = new Date(); return { now: Date.now(), date: d.toISOString(), plain: d instanceof Date && !Number.isNaN(Date.parse(Date())), day: new Date(2026, 0, 2).getDate() }; }
}

export class Room extends BaseObject {
  static STEPS = [{ name: 'lines', sql: 'CREATE TABLE lines (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, text TEXT NOT NULL, at INTEGER NOT NULL)' }];
  say(id, text) {
    const { sql } = this.ctx.storage, [had] = sql.exec('SELECT * FROM lines WHERE id = ?', id);
    if (had) return had.n;
    const line = sql.exec('INSERT INTO lines (id, text, at) VALUES (?, ?, ?) RETURNING *', id, text, Date.now()).one();
    for (const ws of this.ctx.getWebSockets()) ws.send(JSON.stringify({ say: 'lines', lines: [line] }));
    return line.n;
  }
  /** Each socket reports milliseconds since its last automatic reply, or null if it has never sent one. */
  beats() { return this.ctx.getWebSockets().map((ws) => { const at = this.ctx.getWebSocketAutoResponseTimestamp(ws); return at && Date.now() - at.getTime(); }); }
  fetch(request) {
    const after = Number(new URL(request.url).searchParams.get('after') ?? 0), { 0: mine, 1: theirs } = new WebSocketPair();
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('here', 'yes'));
    this.ctx.acceptWebSocket(theirs);
    theirs.send(JSON.stringify({ say: 'lines', lines: this.ctx.storage.sql.exec('SELECT * FROM lines WHERE n > ? ORDER BY n', after).toArray() }));
    return new Response(null, { status: 101, webSocket: mine });
  }
}

const who = ({ headers, cf, url }) => ({
  ip: headers.get('cf-connecting-ip'), country: cf?.country, asn: cf?.asn, score: cf?.botManagement?.score, agent: headers.get('user-agent'), url, now: Date.now(),
  left: [...headers.keys()].filter((h) => h.startsWith('x-practice')),
});
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url), [, , what, id = '', act] = pathname.split('/');
    if (pathname === '/health') return health(env, 'fixture');
    if (pathname === '/closed') return new Response(null, { status: env.SESSION_SECRET_1 ? 200 : 503 });
    if (pathname === '/who') return Response.json(who(request));
    if (pathname === '/outside') return new Response(null, { status: (await fetch('https://nobody.example.org/', { signal: AbortSignal.timeout(OUTSIDE) })).status });
    if (what === 'rooms' && act === 'line') return env.ROOMS.getByName(id).fetch(request);
    if (what === 'rooms' && act === 'lines' && request.method === 'POST') { const said = await request.json();
      return Response.json({ n: await env.ROOMS.getByName(id).say(said.id, said.text), wait: 0 }); }
    if (pathname.startsWith('/files/') && request.method === 'PUT') {
      await env.FILES.put(pathname.slice(7), await request.arrayBuffer(), { httpMetadata: { contentType: 'text/plain' }, customMetadata: { by: 'somebody' } });
      return Response.json({ ok: true });
    }
    return new Response('Not found', { status: 404 });
  },
};
