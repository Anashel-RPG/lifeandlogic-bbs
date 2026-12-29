// follows: proof
// Invented screens around the shell. Each one is as simple as a screen can be, and holds one thing that the shell must take care of.
import '../../../workers/bbs/app/looks/index.css';
import { start, open, run, windows, front } from '../../../workers/bbs/app/shell/index.ts';
import { bands, button, divider, field, form, iconGrid, rowList } from '../../../workers/bbs/app/kit/controls.ts';
import { h } from '../../../workers/bbs/app/kit/dom.ts';
import { owes, sendDraft, waiting, workOffline } from '../../../workers/bbs/app/kit/offline.ts';
import { ending, startPage } from '../../../workers/bbs/app/kit/again.ts';
import { ask } from '../../../workers/bbs/app/kit/ask.ts';
import { keepWaiting } from '../../../workers/bbs/app/kit/shelf.ts';
import { askHello, changeSettings, hello, markRead, markUnread, over, sendMarks, tell } from '../../../workers/bbs/app/kit/store.ts';

const heard = [];
globalThis.probe = { open, run, windows, front, heard, askHello, changeSettings, markRead, markUnread, sendMarks, tell, over, keepWaiting, sendDraft, waiting, workOffline, ending, startPage,
  unsent: 0, last: 'saved' };
owes(() => probe.unsent);
const icons = ['mail', 'board', 'news', 'help', 'directory', 'files', 'chat', 'offline', 'calendar', 'search', 'compose', 'session'];
const letters = Array.from({ length: 12 }, (_, i) => ({ id: `letter:${i + 1}`, icon: 'message', unread: i < 2, label: `Letter ${i + 1}`, find: `person ${i + 1}`,
  cells: [`Person ${i + 1}`, '1K', `Letter ${i + 1}`, 'Dec 16'] }));
const COLUMNS = ['Name', 'Size', 'Subject', 'Last Modified'].map((label) => ({ key: label.toLowerCase(), label }));

const screens = [
  { kind: 'desktop', box: [36, 65, 590, 500], title: 'Life and Logic Desktop', fill(win) {
    bands(win, { summary: ['Desktop', '12 objects'], bottom: 'Life and Logic BBS' });
    const grid = iconGrid({ label: 'Desktop', signal: win.signal, open: (id) => void open(id.slice(5)) });
    win.body.append(grid.node);
    grid.draw(icons.map((name) => ({ id: `desk:${name}`, icon: name === 'directory' ? 'address' : name === 'session' ? 'time' : name, label: name, cells: [name] })));
    return { chosen: grid.chosen };
  } },
  { kind: 'mail', box: [170, 110, 640, 420], title: 'MailBox', async fill(win) {
    bands(win, { tools: 'compose reply next flag', summary: ['MailBox', '2 unread'], bottom: 'Life and Logic BBS' });
    const grid = iconGrid({ label: 'Folders', signal: win.signal, open: () => {} }),
      list = rowList({ label: 'Messages', columns: COLUMNS, many: true, signal: win.signal, open: (id) => open('read', { id: id.slice(7) }) });
    win.body.append(grid.node, divider(), list.node);
    grid.draw([{ id: 'folder:1', icon: 'folder', label: 'Harbour', cells: ['Harbour'] }]);
    await new Promise((ok) => setTimeout(ok, 30));
    list.draw(letters);
    return { wants: ['mail'], refresh: (word) => { heard.push(word); }, chosen: list.chosen };
  } },
  { kind: 'read', who: 'anybody', box: [210, 140, 560, 380], title: (given) => `Letter ${given.id}`, fill(win) {
    bands(win, { tools: 'reply next-thread prev-thread flag', bottom: 'Life and Logic BBS' });
    win.body.append(h('div', { class: 'text' }, h('p', {}, 'The tide turns at six.'), h('p', {}, h('a', { href: '/c/c-1/41' }, 'The post of the red buoy'))));
  } },
  { kind: 'post', who: 'anybody', box: [210, 140, 560, 380], title: (given) => `Post ${given.n}`,
    fill(win) { bands(win, { tools: 'reply next-thread prev-thread flag' }); win.body.append(h('div', { class: 'text' }, 'A red buoy is missing.')); } },
  { kind: 'compose', box: [180, 100, 560, 420], title: 'New Message', fill(win) {
    win.body.append(h('div', { class: 'form tall' }, field('to', 'To'), field('subject', 'Subject'), h('label', { class: 'tall' }, 'Message', h('textarea', { name: 'body' })),
      h('div', { class: 'bar' }, button('send', 'Send', { main: true }))));
    return { focus: () => win.body.querySelector('input').focus(), async leaving() {
      if (!win.body.querySelector('textarea').value) return true;
      const said = await ask({ title: 'Keep this message?', text: 'It is not sent.', choices: [['discard', 'Discard'], ['stay', 'Go back'], ['keep', 'Keep the draft']], danger: 'discard' });
      // The board does not have a draft that this window keeps.
      if (said === 'keep') probe.unsent++;
      return said === 'keep' || said === 'discard';
    }, last: () => (win.body.querySelector('textarea').value ? probe.last : '') };
  } },
  { kind: 'talk', box: [120, 90, 500, 360], title: 'A room', fill(win) {
    win.body.append(h('div', { class: 'chatlog', role: 'log', 'aria-label': 'Talk', tabindex: '0' },
      ...['The ferry is late.', 'Good morning.'].map((text, i) => h('div', { class: 'line', data: { item: `line:r:${i + 1}` } }, h('time', {}, '9:30 AM'), h('b', {}, 'Jon'), h('p', {}, text)))),
      form(field('say', 'Say something')));
  } },
  { kind: 'question', modal: true, passing: true, fixed: true, box: [300, 200, 360, 180], title: 'A question',
    fill(win) { win.body.append(form(h('p', {}, 'Is it high tide?'), button('close', 'Yes', { main: true }))); return { focus: () => win.body.querySelector('button').focus() }; } },
  // A question that waits for the board before it draws. `probe.answer()` is the board.
  { kind: 'naming', modal: true, passing: true, fixed: true, box: [300, 200, 360, 180], title: 'A name',
    async fill(win) {
      await new Promise((ok) => { probe.answer = ok; });
      win.body.append(form(field('name', 'Name'), button('close', 'Cancel')));
      return { focus: () => win.body.querySelector('input').focus() };
    } },
  { kind: 'login', who: 'anybody', box: [260, 120, 440, 330], title: 'Sign in', fill(win) { win.body.append(form(field('email', 'Email', '', { type: 'email' }),
    h('p', { class: 'note' }, win.given.next ?? ''), button('ask-link', 'Send me a link', { main: true }))); } },
  { kind: 'suspended', who: 'anybody', fixed: true, passing: true, box: [220, 80, 520, 500], title: 'Life and Logic BBS',
    fill(win) { win.body.append(h('div', { class: 'text' }, hello.get()?.me?.suspended?.why ?? ''), button('sign-out', 'Sign Out')); } },
  { kind: 'splash', who: 'anybody', box: [180, 80, 600, 460], title: 'Life and Logic BBS',
    fill(win) { win.body.append(form(button('login', 'Sign In', { main: true }), button('board', 'Visit as a guest'))); } },
  { kind: 'join', who: 'anybody', box: [260, 120, 440, 330], title: 'Choose a name', fill(win) { win.body.append(form(field('name', 'Name'))); } },
  { kind: 'board', who: 'anybody', box: [120, 90, 600, 400], title: 'Bulletin Boards',
    fill(win) { win.body.append(h('div', { class: 'text' }, 'Harbour')); return { wants: ['board'], refresh: (word) => { heard.push(`the board heard ${word}`); } }; } },
  { kind: 'console', who: 'staff', box: [120, 90, 600, 400], title: 'Operator’s Console', fill(win) { win.body.append(h('div', { class: 'text' }, 'Members')); } },
  { kind: 'late', box: [120, 90, 500, 300], title: 'Late', fill(win) {
    // While the list is on its way the content is 20 px too high. With the list it is far higher, so the window scrolls and keeps its size.
    const high = (px) => { const n = h('div', {}); n.style.height = `${px}px`; return n; }, busy = h('div', { class: 'busy', role: 'status' }, 'Reading');
    win.body.append(high(win.body.clientHeight + 20 - 60), busy); busy.style.height = '60px';
    setTimeout(() => busy.replaceWith(high(400)), 300);
  } },
  // A form that is whole on a computer. For a finger its controls are higher, and it needs more than the 32 pixels of the model. Its file button is a label, as in the real ones.
  { kind: 'tall-form', box: [120, 90, 420, 300], title: 'A tall form', fill(win) {
    win.body.append(form(field('name', 'Name'), field('place', 'Place'), field('about', 'About'), h('p', { hidden: true }, 'A sentence that comes later. '.repeat(12)),
      h('div', { class: 'bar start' }, h('label', { class: 'file-action' }, 'Choose a Picture…', h('input', { type: 'file' }))),
      h('div', { class: 'bar' }, button('close', 'Save', { main: true }))));
  } },
  { kind: 'asking', box: [120, 90, 500, 300], title: 'Asking', fill(win) {
    win.body.append(h('div', { class: 'text' }, 'Harbour'));
    // The question stops with the window. The word « dates » makes it fail for good.
    return { wants: ['blocked', 'dates'], refresh: (word) => new Promise((_, no) => {
      heard.push(`asking heard ${word}`);
      if (word === 'dates') no(new Error('a real fault')); else win.signal.addEventListener('abort', () => no(win.signal.reason));
    }) };
  } },
  { kind: 'broken', box: [120, 90, 500, 300], title: 'Broken', fill() { return Promise.reject(new Error('invented')); } },
  ...['help', 'directory', 'files', 'chat', 'calendar', 'search', 'session', 'offline', 'news', 'settings', 'export',
    'leave'].map((kind, i) => ({ kind, box: [60 + 12 * i, 60 + 10 * i, 480, 320], title: `The ${kind}`, fill(win) { win.body.append(h('div', { class: 'text' }, `Page of ${kind}`)); } })),
];
const commands = [
  { name: 'reply', can: (at) => ['mail', 'read',
    'post'].includes(at.kind) && !!document.querySelector('#menubar') && (at.kind === 'post' ? probe.member : at.kind === 'read' ? at.given.id === '1' : at.chosen.length === 1),
    run: (at) => { heard.push(`reply:${at.kind}`); open('compose', {}, { from: at.from }); } },
  { name: 'open', can: (at) => at.chosen[0]?.startsWith('letter:') === true, run: (at) => { open('read', { id: at.chosen[0].slice(7) }, { from: at.from }); } },
  { name: 'flag', can: (at) => at.chosen.length > 0, run: () => { heard.push('flag'); } },
  { name: 'send', can: (at) => at.kind === 'compose', run: () => { heard.push('send'); } },
];
await start([{ screens, commands }]);
