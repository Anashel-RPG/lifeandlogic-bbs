// follows: edge, vault, release
// Served as it is, and the first script of every page:
// <script src="/first.js" data-say="A part of this page did not load." data-button="Load again" data-faults="/in/faults"></script>
// The words are in the page's language. Without data-faults, nothing is ever sent.
// Where an address begins with the name of a client or a person, add data-screen="other": no part of the address is then read.
(() => {
  'use strict';
  const own = document.currentScript?.dataset ?? {}, ask = window.fetch.bind(window);
  const release = document.querySelector('meta[name="release"]')?.content ?? 'none', MINUTE = 60_000, HOUR = 60 * MINUTE;
  /** An older phone has no such clock. It then waits as long as the browser does. */
  const limit = (ms) => AbortSignal.timeout?.(ms);
  const read = (name) => { try { return JSON.parse(sessionStorage.getItem(`first.${name}`)); } catch { return null; } };
  const write = (name, value) => { try { sessionStorage.setItem(`first.${name}`, JSON.stringify(value)); return true; } catch { return false; } };

  // ── A part that cannot load ──
  const typed = new Map(), under = new Set(), { at = 0, texts = {} } = read('typed') ?? {}, old = () => Date.now() - at >= 10 * MINUTE;
  if (at && old()) { write('typed', null); for (const name of Object.keys(texts)) delete texts[name]; }
  let trying = false;
  // A question that fails counts as busy: a call is never cut on a doubt.
  const busy = () => [...under].some((f) => { try { return f(); } catch { return true; } });

  function again() {
    for (const [name, get] of typed) try { texts[name] = String(get() ?? ''); } catch { /* the field is gone */ }
    write('typed', { at: Date.now(), texts });
    void send();
    location.reload();
  }
  function say() {
    if (!document.body) return void window.addEventListener('DOMContentLoaded', say, { once: true });
    const note = document.createElement('div'), button = document.createElement('button');
    note.id = 'first-note';
    note.setAttribute('role', 'alert');
    note.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:2147483647;padding:16px;background:#111;color:#fff;font:600 18px/1.5 system-ui,sans-serif;text-align:center';
    button.type = 'button';
    button.style.cssText = 'margin-left:16px;padding:8px 16px;font:inherit;color:#111;background:#fff;border:0;border-radius:6px;cursor:pointer';
    button.textContent = own.button || 'Load again';
    button.addEventListener('click', again);
    note.append(own.say || 'A part of this page did not load.', button);
    document.body.append(note);
  }
  async function lost() {
    if (trying) return;
    trying = true;
    await new Promise((ok) => setTimeout(ok, 3_000));
    // Without a line, loading again would replace the app by the browser's own error page.
    const there = await ask('/release.json', { cache: 'no-store', signal: limit(5_000) }).then((r) => r.ok, () => false);
    // One load in an hour, written before it happens. A browser that keeps nothing cannot count, so it never loads by itself.
    if (there && !busy() && !(Date.now() - read('again') < HOUR) && write('again', Date.now())) again();
    else say();
  }

  // ── What went wrong, for us ──
  const seen = new Map();
  let queue = [], waiting = read('faults') ?? [], left = 50, more = 0, timer = 0, due = 0, tries = 0, showing = own.screen ?? '';

  const mask = (text) => String(text ?? '')
    // A browser quotes the answer that it could not read, and that answer has quotes of its own: from the first one to the last, or to the end.
    .replace(/"[^]*"|"[^]*/, '"(text)"').replace(/[“«][^]*[”»]|[“«][^]*/, '"(text)"')
    .slice(0, 2_000)
    .replace(/\b(?:data|blob):[^\s"'<>)]+/gi, '(address)')
    .replace(/\b[a-z][a-z+.-]*:\/\/[^\s"'<>)]+/gi, '(address)')
    .replace(/[^\s"'<>(),;:]{1,80}(?:@|%40)[^\s"'<>(),;]+/gi, '(email)')
    .replace(/\?[^\s"'<>)]+|#[^\s"'<>)=]*=[^\s"'<>)]*/g, '')
    .replace(/(^|[\s('=,])\/(?!assets\b)[\w%~.-][^\s"'<>),]*/g, '$1(address)')
    .replace(/\b(?:eyJ[\w.-]+|(?=[\w-]*\d)[\w-]{16,}|[\w-]{32,})/g, '(id)')
    .replace(/\+?\d[\d\s().-]{4,}\d/g, '(number)')
    .slice(0, 300);
  const folder = (path) => own.screen ?? (path === '/' ? 'home' : /^\/([a-z][a-z-]{0,23})(?:\/|$)/.exec(path)?.[1] ?? 'other');
  const urlOf = (address) => { try { return new URL(address, location.href); } catch { return null; } };
  /** The name of a file of ours. The name of any other file may say who somebody is. */
  const fileOf = (address) => /^\/(?:assets\/(?:.*\/)?)?([\w.-]{1,80}\.\w+)$/.exec(urlOf(address)?.pathname ?? '')?.[1] ?? 'other';
  const spot = (address, line, column) => (line ? `${fileOf(address)}:${line}:${column ?? 0}` : fileOf(address));
  const spotOf = (e) => { const m = /(https?:\/\/[^\s()]+?):(\d+):(\d+)/.exec(String(e?.stack ?? '').replace(String(e?.message ?? ''), '')); return m ? spot(m[1], m[2], m[3]) : 'other'; };
  const routeOf = (path) => path.split(/[?#]/)[0].split('/').map((part) => (/[\d@%]/.test(part) || part.length > 24 ? ':id' : part)).join('/').slice(0, 100);
  const textOf = (e) => (e?.message === undefined ? String(e) : `${e.name}: ${e.message}${e.status ? ` ${e.status}` : ''}`);
  /** Vite says a failure, then throws the same error: one fault, heard twice. */
  let told;
  const twice = (e) => { const same = Object(e) === e && e === told; told = e; return same; };
  const foreign = (address) => /-extension:|^webkit-masked-url:/.test(address ?? '');

  function note(kind, text, place) {
    if (!own.faults) return;
    const fault = { kind, screen: showing || folder(location.pathname), place, text: mask(text), times: 1, at: Date.now() };
    const key = [kind, fault.screen, place, fault.text].join(' '), old = seen.get(key);
    if (old && queue.includes(old)) return void old.times++;
    if (!left) return void more++;
    left--;
    queue.push(fault);
    seen.set(key, fault);
    soon(old ? Math.max(1_000, old.at + MINUTE - fault.at) : 1_000);
  }
  const newId = () => crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  function soon(ms) {
    if (timer && due <= Date.now() + ms) return;
    clearTimeout(timer);
    due = Date.now() + ms;
    timer = setTimeout(send, ms);
  }
  /** A batch keeps its id until our side has stored it, also through a load of the page. */
  async function send() {
    clearTimeout(timer);
    timer = 0;
    while (queue.length || more) { waiting.push({ v: 1, id: newId(), release, more, faults: queue.splice(0, 20) }); more = 0; }
    if (!own.faults || !waiting.length) return;
    write('faults', waiting);
    for (const batch of [...waiting]) {
      // No cookie and no address of the page go with it.
      const stored = await ask(own.faults, {
        method: 'POST', body: JSON.stringify(batch), headers: { 'content-type': 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, signal: limit(20_000),
      }).then((r) => r.ok, () => false);
      if (!stored) { if (++tries < 6) soon(5_000 * 2 ** tries); return; }
      tries = 0;
      waiting = waiting.filter((b) => b.id !== batch.id);
      write('faults', waiting);
    }
  }

  // ── What the browser says ──
  const LATE = /dynamically imported module|importing a module script failed|unable to preload css/i;
  /** A listener of ours that fails must not become a fault of the page. */
  const on = (event, heard, how) => window.addEventListener(event, (e) => { try { heard(e); } catch { /* nothing is worth a second fault */ } }, how);
  on('error', (e) => {
    const t = e.target;
    if (!t || t === window || !t.tagName) { if (!foreign(e.filename)) note('script', e.error ? textOf(e.error) : e.message, spot(e.filename, e.lineno, e.colno)); return; }
    const tag = t.tagName.toLowerCase(), url = urlOf(t.currentSrc || t.src || t.href);
    if (!url || foreign(url.href)) return;
    const ours = url.origin === location.origin;
    note('part', `${tag} ${ours ? folder(url.pathname) : url.host}`, ours ? fileOf(url.href) : 'other');
    if (ours && (tag === 'script' || (tag === 'link' && t.rel === 'stylesheet'))) void lost();
  }, true);
  on('unhandledrejection', ({ reason }) => {
    if (reason?.name === 'AbortError' || twice(reason)) return;
    const late = LATE.test(reason?.message);
    note(late ? 'part' : 'promise', textOf(reason), spotOf(reason));
    if (late) void lost();
  });
  on('vite:preloadError', ({ payload }) => { if (!twice(payload)) note('part', textOf(payload), spotOf(payload)); void lost(); });
  on('securitypolicyviolation', (e) => {
    if (foreign(e.blockedURI) || foreign(e.sourceFile)) return;
    note('policy', `${e.disposition} ${e.effectiveDirective} ${urlOf(e.blockedURI)?.host && /:\/\//.test(e.blockedURI) ? new URL(e.blockedURI).host : e.blockedURI}`, spot(e.sourceFile, e.lineNumber, e.columnNumber));
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void send(); });
  if (waiting.length) soon(1_000);

  window.first = Object.freeze({
    keep(name, get) { if (get) typed.set(name, get); else typed.delete(name); },
    kept(name) {
      const text = texts[name];
      if (text === undefined || old()) return null;
      delete texts[name];
      write('typed', { at, texts });
      return text;
    },
    busy(get) { under.add(get); return () => void under.delete(get); },
    lost() { void lost(); },
    again,
    screen(name) { showing = name; },
    report(kind, error, path) { try { note(kind, textOf(error), path === undefined ? spotOf(error) : routeOf(path)); } catch { /* as above */ } },
  });
})();
