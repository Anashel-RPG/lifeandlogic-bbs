// follows: simple, quiet
// Find, its results, and the way from one result to the next.
import { wordsOf } from '../../src/search/fold';
import type { Ask, Hit } from '../../src/shapes/search';
import { call } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bands, bar, button, choice, field, form, note, rowList, values, wrong, type Option } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { open, windows } from '../kit/port';
import { sent } from '../kit/sayings';
import { blocked, cell, conferences, hello, isBlocked, isUnread, marks, me } from '../kit/store';
import type { Command, Drawn, Part, Place, Win } from '../kit/types';
import { when } from '../kit/words';
import { forFinger } from '../shell/state';
import { marked, markIn } from './marks';
import { fullPlace, itemOf, opensOf, sameWindow, shortPlace, stepFrom, type Trail } from './trail';
import { SAY } from './words';

const TOOLS = 'compose reply next flag search history directory chat files help';
/** The results of the last search. The results window writes it, and Next in a message reads it. */
const trail = cell<Trail | null>(null);
/** The message that was opened from the results. The next one takes its place. */
let shown: Win | null = null;

/** Opens one result, marks its words, and closes the one that was open before it. */
async function go(at: number, from: Element | null = null): Promise<void> {
  const now = trail.get(), hit = now?.hits[at], to = hit ? opensOf(hit) : null;
  if (!now || !to) return;
  trail.set({ ...now, at });
  const before = shown, win = await open(to.kind, to.given, { from }) ?? null;
  if (!win) return;
  shown = win;
  if (before && before.key !== win.key && !before.signal.aborted) await before.close();
  markIn(win, now.q);
}
const nextOf = (at: Place): number | null => {
  const now = trail.get(), hit = now?.hits[now.at], live = shown !== null && !shown.signal.aborted && shown.key === at.win?.key;
  return now && hit && live && sameWindow(opensOf(hit), at) ? stepFrom(now, 1, true) : null;
};

/** The place of the row that is chosen in the results window, or -1. */
const chosenIn = (at: Place): number => (at.kind === 'results' ? trail.get()?.hits.findIndex((one) => itemOf(one) === at.chosen[0]) ?? -1 : -1);

function fillFind(win: Win): Drawn {
  const { q = '', where = 'all', in: here = '' } = win.given, inside = conferences().find((c) => c.id === here);
  const places: Option[] = [['all', SAY.all], ['mail', SAY.mail], ['conferences', SAY.conferences], ['files', SAY.files]];
  if (inside) places.unshift(['here', SAY.here(inside.name)]);
  const word = field('q', SAY.word, q, { max: 200, required: true });
  const box = form(word, me() ? choice('where', SAY.where, places, inside && !win.given['where'] ? 'here' : where) : null, h('p', {}, me() ? SAY.about : SAY.aboutVisitor),
    bar(button('close', SAY.cancel), button('find', SAY.search, { main: true, press: () => { void find(); } })));
  // The sentence under the word leaves with the first letter.
  on(word, 'input', () => { const bad = word.querySelector('[aria-invalid]'); if (bad) wrong(box, 'q', ''); }, win.signal);
  async function find(): Promise<void> {
    const typed = values(box), asked = String(typed['q'] ?? '').trim(), place = String(typed['where'] ?? 'all');
    if (!wordsOf(asked).length) { wrong(box, 'q', SAY.noWord); return; }
    // The same words asked again are a new question.
    for (const old of windows().filter((w) => w.kind === 'results')) await old.close();
    await open('results', { q: asked, where: place, ...(place === 'here' ? { in: here } : {}) });
    await win.close();
  }
  win.body.append(box);
  return { focus: () => { const entry = word.querySelector('input'); entry?.focus(); entry?.select(); } };
}

async function fillResults(win: Win): Promise<Drawn> {
  const { q = '', where = 'all', in: here } = win.given;
  let hits: readonly Hit[] = [], had: readonly Hit[] = [];
  const place = h('span', { id: `${win.key}-place` }), piece = note(), step = (by: 1 | -1): void => {
    const now = trail.get(), to = now ? stepFrom(now, by) : null;
    if (!now || to === null) return;
    trail.set({ ...now, at: to });
    // A message opened from here follows: the reader goes on reading.
    if (shown && !shown.signal.aborted) void go(to);
  };
  const back = button('previous-result', SAY.previous, { press: () => step(-1) }), next = button('next-result', SAY.next, { press: () => step(1) });
  const foot = h('div', { class: 'filefoot', style: { flex: 'none', background: 'var(--sheet)' } }, h('div',
    { style: { flex: '1 1 260px', minWidth: '0' } }, place, piece), h('div', { class: 'bar' }, back, next));
  const list = rowList({
    label: SAY.results, signal: win.signal, empty: SAY.nothing,
    columns: [{ key: 'who', label: SAY.name, plain: true }, { key: 'place', label: SAY.location, plain: true }, { key: 'subject', label: SAY.subject, plain: true },
      { key: 'at', label: SAY.date, plain: true }],
    open: (id) => { void go(hits.findIndex((one) => itemOf(one) === id), document.activeElement); },
    chose: ([id]) => { const now = trail.get(), at = hits.findIndex((one) => itemOf(one) === id); if (now && at >= 0 && at !== now.at) trail.set({ ...now, at }); },
  });
  function draw(): void {
    list.draw(hits.map((one) => {
      const { target: t } = one, unread = t.kind === 'post' && isUnread(t.conference, t.n);
      return { id: itemOf(one), icon: t.kind === 'file' ? 'document' : 'message', unread, say: fullPlace(one.place),
        cells: [sent(one.who), shortPlace(one.place), h('span', { class: 'cut' }, marked(one.subject, q)), when(one.at)] };
    }));
    foot.hidden = hits.length === 0;
  }
  function follow(): void {
    const now = trail.get(), hit = now?.hits[now.at];
    if (!now || !hit || now.hits !== hits) return;
    if (list.chosen()[0] !== itemOf(hit)) { list.choose([itemOf(hit)]); win.body.querySelector('.row.selected')?.scrollIntoView({ block: 'nearest' }); }
    place.textContent = SAY.at(now.at + 1, hits.length, fullPlace(hit.place));
    piece.replaceChildren(h('span', {}, marked(hit.piece, q)));
    piece.hidden = !hit.piece;
    // At one end, the focus goes to the button that still leads somewhere.
    const held = document.activeElement === back || document.activeElement === next;
    back.disabled = stepFrom(now, -1) === null; next.disabled = stepFrom(now, 1) === null;
    if (held && (back.disabled || next.disabled)) (next.disabled ? back : next).focus({ preventScroll: true });
  }
  /** The people that this member blocked are left out here, as everywhere in the page. */
  function keep(): void {
    const was = trail.get(), chosen = was?.hits === hits ? hits[was.at] : undefined;
    hits = had.filter((one) => !isBlocked(one.from ?? null));
    draw();
    trail.set({ q, hits, at: Math.max(0, chosen ? hits.indexOf(chosen) : 0) });
    follow();
  }
  async function ask(): Promise<void> {
    win.status(SAY.waiting);
    try {
      const found = await call('GET /api/search', {}, { q, where: where as Ask['where'], ...(here ? { conference: here } : {}) }, { signal: win.signal });
      if (win.signal.aborted) return;
      had = found.hits;
      // The rows scroll above the foot, so the row that is chosen never hides under it.
      if (!list.node.isConnected) win.body.append(h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } },
        h('div', { style: { flex: '1 1 0', minHeight: '0', overflow: 'auto' } }, list.node), foot));
      keep();
      win.status(found.late ? SAY.late : found.more ? SAY.first(hits.length) : '');
      say(SAY.count(hits.length));
    } catch (e) { tellTrouble(win, e); }
  }
  bands(win, { tools: TOOLS, summary: [`${SAY.results}  ${q}`, me()?.name ?? ''], bottom: hello.get()?.board.name ?? '', brief: q });
  await ask();
  trail.watch(follow, win.signal);
  marks.watch(draw, win.signal);
  blocked.watch(keep, win.signal);
  let failed = !list.node.isConnected;
  return {
    wants: ['online'],
    refresh: async () => { if (failed) { await ask(); failed = !list.node.isConnected; } },
    chosen: () => list.chosen(),
    focus: () => list.focus(),
  };
}

const commands: readonly Command[] = [
  // In a conference, or in one of its messages, the search begins there.
  { name: 'search', can: () => true, run: async ({ kind, given, from }) => { await open('search', ['conf', 'home', 'post'].includes(kind) && given['id'] ? { in: given['id'] } : {}, { from }); } },
  { name: 'open', can: (at) => chosenIn(at) >= 0, run: (at) => go(chosenIn(at), at.from) },
  { name: 'next', can: (at) => nextOf(at) !== null, run: async (at) => { const to = nextOf(at); if (to !== null) await go(to, at.from); } },
];
export const part: Part = {
  screens: [
    { kind: 'search', box: [218, 201, 526, 257], title: SAY.find, who: 'anybody', passing: true, fill: fillFind },
    // The rows, the tools and the buttons are higher for a finger: the window then shows five results, as with a mouse.
    { kind: 'results', box: () => [108, 144, 744, forFinger() ? 560 : 375], title: SAY.results, who: 'anybody', fill: fillResults },
  ],
  commands,
};
