// follows: simple, door
// A bare client: it calls one address with the headers it is given, and gives back what came, with its time. No browser, no memory.
import { createHash, randomBytes } from 'node:crypto';
import { Agent as Plain, request as overHttp } from 'node:http';
import { Agent as Closed, request as overHttps } from 'node:https';

const here = (host) => host === 'localhost' || host === '127.0.0.1';
// A practice place closes a connection that nobody used for 15 seconds. The scripts leave it after 10, so no question falls on a connection that is being closed.
const agents = { 'http:': new Plain({ keepAlive: true }), live: new Closed({ keepAlive: true }), local: new Closed({ keepAlive: true, rejectUnauthorized: false, timeout: 10_000 }) };
const agentOf = (url) => (url.protocol === 'http:' ? agents['http:'] : here(url.hostname) ? agents.local : agents.live);

/**
 * One call. `body`: an object goes as JSON, a Buffer or a text goes as it is. `line: true` asks for a WebSocket, and says 101 when the door opens.
 * The answer: { status, headers, bytes, text, json, ms }. A call that gets no answer throws.
 */
export function ask(address, { method = 'GET', headers = {}, body, ms = 60_000, line = false } = {}) {
  const url = new URL(address), sent = body === undefined || Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body);
  const all = { 'user-agent': 'accept', ...(sent !== undefined && sent !== body ? { 'content-type': 'application/json' } : {}),
    ...(sent !== undefined ? { 'content-length': Buffer.byteLength(sent) } : {}), ...headers };
  if (line) Object.assign(all, { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': randomBytes(16).toString('base64') });
  return new Promise((done, fail) => {
    const start = performance.now(), agent = line ? { rejectUnauthorized: !here(url.hostname) } : { agent: agentOf(url) };
    const call = (url.protocol === 'http:' ? overHttp : overHttps)(url, { method, headers: all, timeout: ms, ...agent }, (answer) => {
      const parts = [];
      answer.on('data', (part) => parts.push(part)).on('error', fail).on('end', () => {
        const bytes = Buffer.concat(parts), text = bytes.length < 5e6 ? bytes.toString('utf8') : '';
        let json = null;
        if (/json/.test(answer.headers['content-type'] ?? '')) try { json = JSON.parse(text); } catch { json = null; }
        done({ status: answer.statusCode, headers: answer.headers, bytes, text, json, ms: performance.now() - start });
      });
    });
    call.on('upgrade',
      (answer, socket) => { socket.destroy(); done({ status: 101, headers: answer.headers, bytes: Buffer.alloc(0), text: '', json: null, ms: performance.now() - start }); });
    call.on('timeout', () => call.destroy(new Error(`no answer from ${url.pathname} in ${ms} ms`)));
    call.on('error', (error) => fail(new Error(`${method} ${url.pathname}: ${error.message || error.code || error.name}`)));
    call.end(sent);
  });
}

/** A live line held by a script: what the server says is given to `hear`, one parsed message at a time. `say(value)` answers, `close()` hangs up. */
export function openLine(address, { headers = {}, hear, over = () => {} }) {
  const url = new URL(address);
  return new Promise((done, fail) => {
    const call = (url.protocol === 'http:' ? overHttp : overHttps)(url, { rejectUnauthorized: !here(url.hostname), timeout: 20_000, headers: {
      'user-agent': 'accept', connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': randomBytes(16).toString('base64'),
        ...headers } });
    call.on('response', (answer) => { answer.resume(); fail(new Error(`the line ${url.pathname} answered ${answer.statusCode}`)); });
    call.on('error', (error) => fail(new Error(`the line ${url.pathname}: ${error.message || error.code}`)));
    call.on('timeout', () => call.destroy(new Error('no answer')));
    call.on('upgrade', (_, socket, head) => {
      let held = Buffer.from(head), text = [];
      const send = (kind, data) => {
        const mask = randomBytes(4), size = data.length < 126 ? Buffer.from([0x80 | data.length]) : Buffer.from([0x80 | 126, data.length >> 8, data.length & 255]);
        socket.write(Buffer.concat([Buffer.from([0x80 | kind]), size, mask, Buffer.from(data.map((b, i) => b ^ mask[i % 4]))]));
      };
      const read = () => {
        for (;;) {
          if (held.length < 2) return;
          const kind = held[0] & 15, last = held[0] & 0x80; let size = held[1] & 127, at = 2;
          if (size === 126) { if (held.length < 4) return; size = held.readUInt16BE(2); at = 4; }
            else if (size === 127) { if (held.length < 10) return; size = Number(held.readBigUInt64BE(2)); at = 10; }
          if (held.length < at + size) return;
          const data = held.subarray(at, at + size); held = held.subarray(at + size);
          if (kind === 9) send(10, data);
          else if (kind === 8) socket.end();
          else if (kind < 3) { text.push(data);
            if (last) { const whole = Buffer.concat(text).toString('utf8'); text = []; try { hear(JSON.parse(whole)); } catch { hear(whole); } } }
        }
      };
      socket.on('data', (part) => { held = Buffer.concat([held, part]); read(); }).on('close', over).on('error', () => {});
      socket.setTimeout(0); read();
      done({ say: (value) => send(1, Buffer.from(typeof value === 'string' ? value : JSON.stringify(value))), close: () => socket.destroy() });
    });
    call.end();
  });
}

export const print = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
/** The value under which `share` of the figures are: 0.95 for 95 of 100. */
export const under = (figures, share) => [...figures].sort((a, b) => a - b)[Math.max(0, Math.ceil(figures.length * share) - 1)];
