// follows: simple, proof
// The cable of one browser. Everything it sends passes here, so a test can cut it, slow it or make it deaf, on the live address as on this computer.
// It reads nothing: what passes is already sealed by https.
import { connect, createServer } from 'node:net';

/** Reads the length and the kind of each record of https, and nothing else. The first sealed record of the browser ends its handshake. */
function firstSealed() {
  let left = 0, head = [];
  return {
    seen: false,
    read(piece) {
      for (let i = 0; i < piece.length && !this.seen;) {
        if (left) { const step = Math.min(left, piece.length - i); left -= step; i += step; continue; }
        head.push(piece[i++]);
        if (head.length === 5) { if (head[0] === 23) this.seen = true; left = head[3] * 256 + head[4]; head = []; }
      }
    },
  };
}

export async function network() {
  const pairs = new Set();
  let mode = 'open', wait = 0, left = Infinity, sent = 0, got = 0, changed = 0;
  const drop = () => { for (const { a, b } of pairs) { a.destroy(); b.destroy(); } pairs.clear(); };
  const set = (next) => { mode = next; changed = Date.now(); if (next === 'cut') drop(); };
  /** Gives each piece in its order, after the wait of this moment. */
  const pass = (from, to, may) => {
    let line = Promise.resolve();
    from.on('data', (piece) => {
      from.pause();
      line = line.then(async () => {
        if (wait) await new Promise((go) => { setTimeout(go, wait); });
        if (may(piece) && !to.destroyed && !to.write(piece)) await new Promise((go) => { to.once('drain', go); to.once('close', go); });
        from.resume();
      });
    });
    from.on('end', () => { line = line.then(() => { to.end(); }); });
  };
  const server = createServer((a) => {
    a.on('error', () => undefined);
    let head = Buffer.alloc(0);
    const first = (piece) => {
      head = Buffer.concat([head, piece]);
      const end = head.indexOf('\r\n\r\n');
      if (end < 0) { if (head.length > 65_536) a.destroy(); return; }
      a.off('data', first);
      const [, host, port] = /^CONNECT \[?([^\]\s]+?)\]?:(\d+) HTTP/.exec(head.toString('latin1')) ?? [], rest = head.subarray(end + 4);
      if (!host || mode === 'cut') { a.destroy(); return; }
      const sealed = firstSealed();
      const b = connect(Number(port), host, () => {
        a.write('HTTP/1.1 200 Connection established\r\n\r\n');
        const up = (piece) => {
          sent += piece.length;
          sealed.read(piece);
          left -= piece.length;
          if (left <= 0) { left = Infinity; set('cut'); return false; }
          return mode !== 'cut';
        };
        if (rest.length && up(rest)) b.write(rest);
        pass(a, b, up);
        pass(b, a, (piece) => {
          if (mode === 'cut' || (mode === 'deaf' && sealed.seen)) return false;
          got += piece.length;
          return true;
        });
      });
      const pair = { a, b }, over = () => { pairs.delete(pair); a.destroy(); b.destroy(); };
      pairs.add(pair);
      b.on('error', over); b.on('close', over); a.on('close', over);
    };
    a.on('data', first);
  });
  await new Promise((done, no) => { server.on('error', no); server.listen(0, '127.0.0.1', done); });
  return {
    port: server.address().port,
    /** Every line breaks at once, and none opens again before back(). `after`: only once so many bytes have left, so that a file stops halfway. */
    cut: ({ after } = {}) => { if (after) left = after; else set('cut'); },
    /** What the browser sends still leaves, and nothing comes back. A line that opens now gets its handshake alone, or it could send nothing. */
    deaf: () => { set('deaf'); },
    /** The lines that stayed deaf are broken: a browser would wait for ever on them. */
    back: () => { left = Infinity; if (mode === 'deaf') drop(); set('open'); },
    /** Each piece waits so many milliseconds, both ways. */
    slow: (ms) => { wait = ms; },
    get mode() { return mode; }, get sent() { return sent; }, get received() { return got; }, get lines() { return pairs.size; },
    /** Whether an error of the network is this cable's doing. */
    get troubled() { return mode !== 'open' || Date.now() - changed < 5_000; },
    close: () => new Promise((done) => { drop(); server.close(() => done()); }),
  };
}
