// follows: proof, simple
// A hidden, silent browser for one person on one device. The same helper serves the practice place and the live address.
//
//   const browser = await openBrowser({ profile, device, width, height, touch, place, as, insecure, base, agent, timezone, locale })
//     profile   a full folder, kept between runs: one person on one device. Without it, an empty one that leaves at the end
//     device    computer 1280 × 860 · wide 1920 × 1080 · tablet 768 × 1024 with touch · phone 375 × 812 with touch
//     place     what startPlace gave. Leave it out for the live address: nothing is then added to what the browser sends
//     as        a network of place.as(…), or its fields: { ip, country, score, asn }
//     insecure  takes a certificate that nobody signed. `base` must then be an address of this computer, as it is with `place`
//   const page = await browser.page(address)
//     goto(address) · eval(function or text, ...args) · click(selector, { double, right }) · tap(selector) · type(selector, text) · key('Tab', { shift, times })
//     files(selector, [paths]) · see(selector) waits for it · text(selector) · tree(selector) · focus() · shot(path, { of, whole }) · cookies()
//     size(width, height, { touch }) · timezone(name) · offline(yes) · send(method, params) · on(event, fn) · allow(/words/) · faults() · check() · close() · raw
//   browser.network.cut({ after }) · deaf() · back() · slow(ms)     see network.mjs
//   await browser.close()                    throws when a page had an unexpected error. close({ check: false }) does not look
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { network } from './network.mjs';
import { endFolder, newFolder, owned, programs } from './own.mjs';

const DEVICES = { computer: [1280, 860, false], wide: [1920, 1080, false], tablet: [768, 1024, true], phone: [375, 812, true] };
/** The version of the installed browser, for the name that it gives when we write that name ourselves. */
const versionOf = () => {
  const at = join(process.env.PROGRAMFILES ?? '', 'Google/Chrome/Application');
  return (process.platform === 'win32' && existsSync(at) ? readdirSync(at).map((n) => /^(\d+)\.\d+\.\d+\.\d+$/.exec(n)?.[1]).filter(Boolean).sort((a, b) => b - a)[0] : null) ?? '159';
};
const agentOf = (device) => {
  const hand = device === 'phone' || device === 'tablet', on = hand ? 'Linux; Android 10; K' : 'Windows NT 10.0; Win64; x64';
  return `Mozilla/5.0 (${on}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${versionOf()}.0.0.0 ${device === 'phone' ? 'Mobile ' : ''}Safari/537.36`;
};
/** Only a place on this computer may have a certificate that nobody signed. */
const isLocal = (address) => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(address).hostname); } catch { return false; } };

export async function openBrowser({ profile, device = 'computer', width, height, touch, place, as, insecure = Boolean(place), agent, timezone, locale = 'en-CA', base = place?.url } = {}) {
  if (!DEVICES[device]) throw new RangeError(`no device « ${device} »: ${Object.keys(DEVICES).join(', ')}`);
  if (insecure && !isLocal(base)) throw new Error('a certificate is always checked, unless « base » is an address of this computer');
  const [w, h, t] = DEVICES[device], view = { width: width ?? w, height: height ?? h }, hasTouch = touch ?? t, folder = newFolder(), cable = await network();
  const who = place ? (as?.name ? as : place.as(as ?? {})) : null;
  await who?.ready();
  // A page, its workers and its lines all give this name, so the hand knows the person behind each request. The hand takes the last word away.
  const named = who ? `${agent ?? agentOf(device)} practice/${who.name}` : agent ?? (device === 'phone' || device === 'tablet' ? agentOf(device) : undefined);
  const dir = profile ?? join(folder, 'profile');
  mkdirSync(dir, { recursive: true });
  let context;
  try {
    context = await owned(folder, () => chromium.launchPersistentContext(dir, {
      channel: 'chrome', headless: true, viewport: view, screen: view, deviceScaleFactor: 1, hasTouch, isMobile: device === 'phone' || device === 'tablet', locale, timezoneId: timezone,
        ignoreHTTPSErrors: insecure, acceptDownloads: true,
      args: ['--mute-audio', '--disable-gpu', '--force-color-profile=srgb', '--font-render-hinting=none', `--proxy-server=http://127.0.0.1:${cable.port}`, '--proxy-bypass-list=<-loopback>',
        ...(insecure ? ['--ignore-certificate-errors'] : []), ...(named ? [`--user-agent=${named}`] : [])],
    }));
  } catch (e) { await cable.close(); await endFolder(folder); throw e; }
  const pages = new Set();
  const browser = {
    context, network: cable, who, profile: dir, get programs() { return programs(folder); },
    async page(address) {
      const blank = context.pages().find((p) => p.url() === 'about:blank' && ![...pages].some((x) => x.raw === p)),
        page = await handle(blank ?? await context.newPage(), { base, cable, context, pages });
      if (address) await page.goto(address);
      return page;
    },
    async close({ check = true } = {}) {
      const faults = [...pages].flatMap((p) => p.faults());
      try { await context.close(); } finally { await cable.close(); await endFolder(folder); }
      if (check && faults.length) throw new Error(`the pages had errors that nobody expected:\n${faults.join('\n')}`);
    },
  };
  return browser;
}

async function handle(raw, { base, cable, context, pages }) {
  const cdp = await context.newCDPSession(raw), seen = [], allowed = [];
  const see = (what, text, at = '') => { if (!(cable.troubled && /net::ERR_|WebSocket|Failed to fetch|NetworkError|Load failed/i.test(text))) seen.push(`${what}: ${text}${at ? ` (${at})` : ''}`); };
  raw.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy|TrustedHTML|TrustedScript/i.test(m.text())) see('console', m.text(), m.location().url); });
  raw.on('pageerror', (e) => see('page', String(e?.stack ?? e).split('\n').slice(0, 3).join(' ')));
  raw.on('crash', () => see('page', 'the page fell'));
  // The page says each refused policy itself, whatever the console leaves out.
  await cdp.send('Audits.enable').catch(() => undefined);
  cdp.on('Audits.issueAdded', ({ issue }) => { const d = issue.details.contentSecurityPolicyIssueDetails;
    if (d && !d.isReportOnly) see('policy', `${d.violatedDirective} ${d.blockedURL ?? d.contentSecurityPolicyViolationType}`); });

  const page = {
    raw, context,
    goto: (address, how) => raw.goto(base ? new URL(address, base).href : address, { waitUntil: 'load', ...how }),
    /** In the page itself, past its policy. Args and answer travel as JSON. */
    async eval(what, ...args) {
      const expression = typeof what === 'function' ? `(${what})(...${JSON.stringify(args)})` : what;
      const { result, exceptionDetails: no } = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (no) throw new Error(no.exception?.description ?? no.text);
      return result.value;
    },
    click: (selector, { double, right, ...how } = {}) => raw.locator(selector).click({ clickCount: double ? 2 : 1, button: right ? 'right' : 'left', timeout: 10_000, ...how }),
    tap: (selector, how) => raw.locator(selector).tap({ timeout: 10_000, ...how }),
    /** Takes the place of what the field holds. `add: true` writes after it. A long text is pasted. */
    async type(selector, text, { add = false } = {}) {
      const field = raw.locator(selector);
      if (!add) await field.fill('', { timeout: 10_000 });
      if (text.length > 300) await field.evaluate((el) => { el.focus(); }).then(() => raw.keyboard.insertText(text));
      else await field.pressSequentially(text);
    },
    async key(name, { shift, ctrl, alt, times = 1 } = {}) { const keys = [ctrl && 'Control', alt && 'Alt', shift && 'Shift', name].filter(Boolean).join('+'); for (let i = 0; i < times;
      i++) await raw.keyboard.press(keys); },
    files: (selector, paths) => raw.locator(selector).setInputFiles(paths),
    see: (selector, { seconds = 10, gone = false } = {}) => raw.locator(selector).first().waitFor({ state: gone ? 'hidden' : 'visible', timeout: seconds * 1000 }),
    /** Waits until the function gives something true in the page, and gives it. */
    async until(what, { seconds = 10, args = [] } = {}) {
      for (const end = Date.now() + seconds * 1000; ;) {
        const got = await page.eval(what, ...args);
        if (got) return got;
        if (Date.now() > end) throw new Error(`not true after ${seconds} s: ${String(what).slice(0, 200)}`);
        await new Promise((go) => { setTimeout(go, 50); });
      }
    },
    text: (selector) => raw.locator(selector).first().innerText({ timeout: 10_000 }),
    /** What a screen reader receives at this moment: one line for each thing, with its role, its name and its state. */
    tree: (selector) => tree(cdp, selector),
    /** The line of the thing that has the focus, or null. */
    focus: async () => (await tree(cdp)).split('\n').findLast((l) => /\[[^\]]*\bfocused\b/.test(l))?.trim() ?? null,
    /** At one pixel for one pixel. `of`: a selector. `whole`: the whole length of the page. */
    shot: (path, { of, whole = false, ...how } = {}) => (of ? raw.locator(of) : raw).screenshot({ path, scale: 'css', caret: 'hide', ...(of ? {} : { fullPage: whole }), ...how }),
    cookies: () => context.cookies(),
    async size(width, height, { touch } = {}) { await raw.setViewportSize({ width, height });
      if (touch !== undefined) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 }); },
    timezone: (name) => cdp.send('Emulation.setTimezoneOverride', { timezoneId: name }),
    /** The cable is cut and the browser knows it, as when the Wi-Fi goes. `browser.network.cut()` alone: the browser believes that it is connected. */
    async offline(yes = true) { if (yes) cable.cut(); else cable.back(); await context.setOffline(yes); },
    send: (method, params) => cdp.send(method, params), on: (event, fn) => cdp.on(event, fn),
    allow: (words) => { allowed.push(words); },
    faults: () => seen.filter((f) => !allowed.some((words) => words.test(f))),
    check() { const left = page.faults(); if (left.length) throw new Error(`errors that nobody expected on ${raw.url()}:\n${left.join('\n')}`); },
    async close({ check = false } = {}) { if (check) page.check(); await raw.close(); },
  };
  pages.add(page);
  return page;
}

const STATES = ['focused', 'disabled', 'checked', 'pressed', 'expanded', 'selected', 'required', 'readonly', 'invalid', 'modal', 'busy', 'live', 'level', 'hasPopup', 'multiselectable',
  'orientation', 'keyshortcuts', 'roledescription'];
const SILENT = new Set(['InlineTextBox', 'LineBreak', 'none', 'generic']);
async function tree(cdp, selector) {
  let root;
  if (selector) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)})` });
    if (!result.objectId) throw new Error(`nothing is « ${selector} »`);
    root = (await cdp.send('DOM.describeNode', { objectId: result.objectId })).node.backendNodeId;
  }
  await cdp.send('Accessibility.enable');
  const { nodes } = await cdp.send('Accessibility.getFullAXTree'), byId = new Map(nodes.map((n) => [n.nodeId, n])), out = [];
  const walk = (n, depth, above) => {
    const role = n.role?.value ?? '', name = String(n.name?.value ?? ''), held = Object.fromEntries((n.properties ?? []).map((p) => [p.name, p.value?.value]));
    const on = (s) => held[s] === true || held[s] === 'true', off = (s) => held[s] === undefined || held[s] === false || held[s] === 'false' || (s === 'live' && held[s] === 'off');
    const states = STATES.filter((s) => !off(s)).map((s) => (on(s) ? s : `${s}=${held[s]}`)), value = n.value?.value ?? '', more = n.description?.value;
    for (const s of ['expanded', 'checked', 'pressed', 'selected']) if (held[s] === false || held[s] === 'false') states.push(`not ${s}`);
    const said = !n.ignored && !(SILENT.has(role) && !name && !states.includes('focused')) && role !== 'InlineTextBox' && !(role === 'StaticText' && above === name);
    const parts = [role, name && ` "${name}"`, states.length && ` [${states.join(', ')}]`, value !== '' && ` = ${value}`, more && ` · ${more}`];
    if (said) out.push('  '.repeat(depth) + parts.filter(Boolean).join(''));
    for (const id of n.childIds ?? []) { const child = byId.get(id); if (child) walk(child, said ? depth + 1 : depth, said ? name : above); }
  };
  const top = root ? nodes.find((n) => n.backendDOMNodeId === root) : nodes[0];
  if (top) walk(top, 0, '');
  return out.join('\n');
}
