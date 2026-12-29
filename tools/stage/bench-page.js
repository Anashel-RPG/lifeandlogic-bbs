// follows: simple, proof
// A small page that holds one of each control of the kit. `tools/stage/bench.mjs` tries them in the hidden browser.
import { ask, tellTrouble } from '../../workers/bbs/app/kit/ask';
import * as controls from '../../workers/bbs/app/kit/controls';
import { h } from '../../workers/bbs/app/kit/dom';
import { glyph, useIcons } from '../../workers/bbs/app/kit/icons';
import { follow, hereAt, startLines } from '../../workers/bbs/app/kit/lines';
import * as offline from '../../workers/bbs/app/kit/offline';
import { setShell } from '../../workers/bbs/app/kit/port';
import * as store from '../../workers/bbs/app/kit/store';
import { bodyOf } from '../../workers/bbs/app/kit/text';
import * as words from '../../workers/bbs/app/kit/words';
import { keepHeld } from '../../workers/bbs/app/mail/shelf';

const done = [], told = [], life = new AbortController(), { signal } = life;
setShell({ open: (kind, given) => { done.push(`open ${kind} ${given?.id ?? ''}`); return Promise.resolve(null); }, run: (name) => { done.push(`run ${name}`);
}, front: () => null, windows: () => [], closeAll: () => undefined, word: (name) => ({ label: name, icon: name === 'reply' ? 'reply' : 'compose' }) });
const stage = h('div', { id: 'stage', class: new URLSearchParams(location.search).get('look') ?? 'stripes' }), body = h('div', { class: 'content' }), status = h('div', { class: 'status',
  role: 'status' });
const frame = h('section', { class: 'window active', id: 'w-bench', 'aria-label': 'Bench', tabindex: '-1' }, h('div', { class: 'title' }, h('b', {}, h('span', {}, 'Bench'))), body, h('div',
  { class: 'bottom' }, h('span', {}), h('i', {})));
Object.assign(frame.style, { left: '0px', top: '0px', width: `${Math.min(innerWidth, 900)}px`, height: `${innerHeight - 20}px` });
(document.getElementById('board') ?? document.body).append(stage);
stage.append(frame);
const win = { key: 'bench', kind: 'bench', given: {}, frame, body, signal, title() {}, status(text) { status.textContent = text; }, front() {}, close: () => Promise.resolve(true) };
store.onTold((word) => told.push(word), signal);

const grid = controls.iconGrid({ label: 'Folders', signal });
const icons = (n) => Array.from({ length: n }, (_, i) => ({ id: `folder:${i}`, cells: [['Alpha', 'Beta', 'Éclair', 'Delta'][i % 4] + (i > 3 ? ` ${i}` : '')], icon: 'folder', unread: i === 1 }));
let sorted = null, more = 0;
const rows = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `letter:${i + from}`, icon: 'message', unread: i === 0, cells: [`Person ${String(i + from).padStart(2, '0')}`, '1K',
  `Subject ${i + from}`, 'Dec 16'] }));
const list = controls.rowList({ label: 'Letters', signal, many: true, columns: [{ key: 'who', label: 'Name' }, { key: 'size', label: 'Size' }, { key: 'subject', label: 'Subject' }, { key: 'at',
  label: 'Date' }], sorted: (s) => { sorted = s; }, more: () => { more++; } });
const tree = controls.treeList({ label: 'Conferences', signal });
const branches = [{ id: 'conf:a', cells: ['Harbour'], icon: 'board', unread: 3 }, { id: 'conf:b', parent: 'conf:a', cells: ['Buoys'], icon: 'board' }, { id: 'conf:c', parent: 'conf:b',
  cells: ['Red buoy'], icon: 'board', spread: false }, { id: 'conf:e', parent: 'conf:c', cells: ['Its lamp'], icon: 'board' }, { id: 'conf:d', cells: ['News'], icon: 'news' }];
const panel = h('p', { id: 'panel' }, 'people'), tabs = controls.tabs('Kinds', [['people', 'People'], ['conferences', 'Conferences'], ['texts', 'Texts']], 'people',
  (id) => { panel.textContent = id; }, signal);
const form = controls.form(controls.panelhead('profile', 'Profile', 'What others see.'), controls.field('name', 'Name', 'Anna', { hint: 'Two letters at least.', max: 40 }), controls.choice('zone',
  'Time zone', [['a', 'Montréal'], ['b', 'Seoul']], 'b'),
  controls.radios('who', 'Who may read', [['all', 'Every member'], ['some', 'People that you name', 'Nobody else sees it.']], 'all'), controls.check('listed', 'List me', true),
    controls.bar(controls.button('cancel', 'Cancel', { press: () => done.push('cancelled') }), controls.button('save', 'Save', { main: true })));
stage.addEventListener('click', (e) => { const go = e.target.closest?.('[data-go]'); if (go) done.push(`go ${go.dataset.go}`); });
controls.bands(win, { tools: 'compose reply', summary: ['MailBox ', '2 folders'], bottom: 'Life and Logic BBS' });
body.append(grid.node, controls.divider(), list.node, tree.node, tabs.node, panel, form,
  bodyOf('> Who can listen?\nI can. See https://example.com/tides?day=1.\n\nhttps://bank.example@other.example/\n<img src="https://example.com/x.png">'), status);
useIcons('workshop');
grid.draw(icons(6)); list.draw(rows(30)); tree.draw(branches);
window.bench = { ask, bodyOf, body, branches, controls, done, follow, form, glyph, grid, hereAt, icons, keepHeld, life, list, offline, rows, startLines, store,
  tabs, tellTrouble, told, tree, win, words,
  get sorted() { return sorted; }, get more() { return more; } };
document.documentElement.dataset.ready = '';
