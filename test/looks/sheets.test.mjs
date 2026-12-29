// follows: proof
// What a person needs from the sheets, and what the policy of the page refuses: read from the files, without a browser.
// Run by Node, because the test place of the Worker gives an empty text for a style sheet: node --test test/looks/*.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const read = (name) => readFileSync(join(import.meta.dirname, `../../workers/bbs/app/looks/${name}.css`), 'utf8');
const NAMES = ['base', 'controls', 'stripes', 'office', 'early', 'phone', 'wide', 'paper', 'dress', 'talks', 'portal'], SHEETS = Object.fromEntries(NAMES.map((n) => [n, read(n)])), index = read('index');
const { base, controls, stripes, office, early, phone, wide, paper, dress } = SHEETS;
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const light = (hex) => {
  const long = hex.length === 4 ? hex.replace(/[\da-f]/gi, '$&$&') : hex;
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => { const v = parseInt(long.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x = 0, y = 0] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** The value of a token in one look: its own sheet first, then the base. */
const token = (css, name) => new RegExp(`${name}:(#[\\da-f]{3,6})\\b`, 'i').exec(css)?.[1] ?? new RegExp(`${name}:(#[\\da-f]{3,6})\\b`, 'i').exec(base)?.[1] ?? 'none';

describe('the sheets', () => {
  it('the page takes each sheet, and the phone comes after the looks', () => {
    assert.deepEqual([...index.matchAll(/@import "\.\/(\w+)\.css"/g)].map((m) => m[1]), NAMES);
  });
  it('nothing comes from another place than our own art', () => {
    for (const [name, css] of Object.entries(SHEETS)) for (const [, to = ''] of bare(css).matchAll(/url\(["']?([^"')]+)/g)) assert.ok(to.startsWith('../../art/'), `${name}: ${to}`);
    for (const [name, css] of Object.entries(SHEETS)) assert.doesNotMatch(bare(css), /data:|https?:|expression\(/, name);
  });
  it('the sheets of the phone and of large screens change nothing outside their own screens', () => {
    for (const css of [phone, wide]) {
      let depth = 0, top = '';
      for (const c of bare(css)) { if (c === '{') depth++; else if (c === '}') { depth--; top += '\n'; } else if (!depth) top += c; }
      for (const line of top.split('\n').map((l) => l.trim()).filter(Boolean)) assert.match(line, /^@(media|container|keyframes) /);
      assert.equal(depth, 0);
    }
  });
  it('the sheet of a conference changes nothing in another window', () => {
    // These two dress the envelope of the preview, that the mail area draws for it. A folder of the portal is a folder of a conference: it takes the same bar, on purpose.
    const FOR_IT = ['envelope', 'sender'], names = [...new Set([...bare(SHEETS.talks).replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '').matchAll(/(?:^|[},])\s*\.([a-z-]+)(?![a-z-]|\.|:is)/g)].map((m) => m[1]))].filter((n) => !FOR_IT.includes(n));
    const app = join(import.meta.dirname, '../../workers/bbs/app'), files = readdirSync(app, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.ts') && !/^(conf|kit)\/|^shell\/labels|^portal\/folder/.test(f));
    assert.ok(names.length > 30 && files.length > 50);
    for (const f of files) for (const [, value = ''] of readFileSync(join(app, f), 'utf8').matchAll(/class: ([^,}\n]+)/g))
      for (const n of names) assert.doesNotMatch(value, new RegExp(`['\`" ]${n}['\`" ]`), `${f} draws a « ${n} » of its own`);
  });
  it('a hidden node stays hidden, whatever its class says', () => { assert.ok(bare(controls).includes('[hidden]{display:none!important}')); });
});

describe('what a person can see', () => {
  it('the line of the focus has a contrast of 3 to 1 on the grounds of each look', () => {
    for (const [name, css] of Object.entries({ stripes, office, early })) for (const ground of [token(css, '--surface'), token(css, '--sheet'), '#ffffff']) {
      assert.ok(contrast(token(css, '--ring'), ground) > 3, `${name} on ${ground}`);
    }
  });
  it('white text on a chosen thing has a contrast of 4.5 to 1 in each look', () => {
    for (const [name, css] of Object.entries({ stripes, office, early })) assert.ok(contrast(token(css, '--accent'), '#ffffff') > 4.5, name);
  });
  it('in the colours of each BBS, white reads on the bar, black on the two grounds, and the line of the focus shows', () => {
    const all = [...bare(dress).matchAll(/\[data-dress=(\w+)\]\[data-dress\]\{([^}]+)\}/g)];
    assert.deepEqual(all.map((m) => m[1]), ['harbour', 'forest', 'brick', 'plum', 'sand', 'night']);
    for (const [, name, css] of all) {
      for (const dark of ['--bar', '--accent']) for (const ink of ['#ffffff', '#fff3cf']) assert.ok(contrast(token(css, dark), ink) > 4.5, `${name} ${dark}`);
      for (const ground of ['--surface', '--sheet']) for (const ink of ['#080808', '#4a4a4a']) assert.ok(contrast(token(css, ground), ink) > 4.5, `${name} ${ground} ${ink}`);
      for (const ground of ['--surface', '--sheet']) assert.ok(contrast(token(css, '--ring'), token(css, ground)) > 3, `${name} ring on ${ground}`);
    }
  });
  it('the title of an event reads on its five colours', () => {
    const grounds = [...bare(base).matchAll(/\.event\.e\d\{background:(#[\da-f]+)/g)].map((m) => m[1] ?? '');
    assert.equal(grounds.length, 5);
    for (const ground of grounds) assert.ok(contrast('#111111', ground) > 4.5, ground);
  });
  it('each state has a shape of its own', () => {
    for (const state of ['pending', 'unsent', 'waiting', 'offline', 'online', 'suspended', 'unread', 'urgent']) assert.ok(bare(controls).includes(`.badge[data-state=${state}]::before{`), state);
  });
  it('the links of a paper are as large as a finger, on a phone and on a tablet', () => {
    const [, touch = ''] = /@media \(max-width:699\.98px\),\(pointer:coarse\)\{([\s\S]*?\})\s*\}/.exec(bare(paper)) ?? [];
    assert.match(touch, /\.paper :is\(nav a,\.posts a\)\{min-width:44px;min-height:44px\}/);
  });
  it('a person can select what they read, sees where the focus is, and finds one line of a menu lit', () => {
    for (const kind of ['chatlog', 'panel', 'pairs', 'note', 'status', 'wrong', 'fault']) assert.match(bare(base), new RegExp(`\\.${kind}[^{}]*\\{user-select:text\\}`), kind);
    assert.match(bare(controls), /\.audio \.media-body :focus-visible,pre\.text:focus-visible\{outline-color:var\(--ring\)\}/);
    for (const [name, css] of Object.entries(SHEETS)) assert.doesNotMatch(bare(css), /#menu [^{}]*\.cmd[^{}]*:hover/, name);
  });
  it('what a person reads and writes takes the size that they chose, on a computer and on a phone', () => {
    const takes = (css, kind) => [...bare(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, who = '']) => who.split(',').some((one) => one.trim() === kind)).map(([, , what = '']) => what)
      .find((what) => what.includes('font-size:')) ?? '';
    for (const kind of ['.text', '.chatlog', 'pre.text', '.form textarea[name=body]']) {
      assert.match(takes(controls, kind), /font-size:var\(--read,13px\)/, `${kind} on a computer`);
      assert.match(takes(phone, kind), /font-size:max\(16px,var\(--read,16px\)\)/, `${kind} on a phone`);
    }
  });
  it('a minimized window hides its content, and never the words of a page that has no window', () => {
    // The body of « not found » and of a closed country has the class `small` too.
    assert.match(bare(controls), /:where\(\.window\)\.small>:not\(\.title\)\{visibility:hidden\}/);
    for (const [name, css] of Object.entries(SHEETS)) assert.doesNotMatch(bare(css), /(?:^|[\s,{}])\.small[\s>]/, name);
  });
  it('a person who asks for less movement, or for high contrast, gets it', () => {
    assert.match(bare(controls), /prefers-reduced-motion:reduce\)\{\s*\*,\*::before,\*::after\{animation-duration:\.01ms!important/);
    assert.match(bare(controls), /forced-colors:active\)\{\s*:focus-visible,[^{]*\{outline:3px solid Highlight\}/);
  });
});
