// follows: simple, need
// The first window of an operator: what waits for a decision, how the board is doing, and its two switches.
import type { Page } from '../../src/shapes/base';
import type { BoardSettings, Case, OpsView, Waiting } from '../../src/shapes/ops';
import { call, newId } from '../kit/api';
import { tellTrouble, unsaved, type Unsaved } from '../kit/ask';
import { bands, bar, button, check, field, note, rowList, tabs, values, wrong, type Column, type List, type Row } from '../kit/controls';
import { h, on, replace, say } from '../kit/dom';
import { open, word } from '../kit/port';
import type { Screen } from '../kit/types';
import { nameOf, number, when } from '../kit/words';
import { faultOf, firstNew, joined, refreshed, sameAct, waitsFor } from './rules';
import { empty, filled, forgives, land, rest, rowAt } from './view';
import { CONSOLE as W, REASON, SHORT } from './words';

type Tab = 'open' | 'closed' | 'pending';
const ICON: Readonly<Record<string, string>> = { post: 'message', letter: 'mail', line: 'chat-message', profile: 'profile', file: 'document' };
/** The cases that this page decided: they leave « Reports to decide », on a page that is not asked again too. */
const settled = new Set<string>();
export const settle = (id: string): void => { settled.add(id); };
export const iconOf = (kind: string): string => ICON[kind] ?? 'document';

const caseRow = (c: Case): Row => ({
  id: `case:${c.id}`, icon: c.state === 'sealed' ? 'locked' : iconOf(c.target.kind),
  cells: [c.state === 'sealed' ? W.sealed : REASON[c.reason], c.target.kind === 'profile' ? W.profile(nameOf(c.about)) : W.by(c.target.kind, nameOf(c.about)),
    c.count > 1 ? `${c.number} ×${number(c.count)}` : c.number, when(c.at)],
  ...(c.count > 1 ? { say: W.times(c.count) } : {}),
});
const waitRow = (c: Waiting): Row => ({ id: `conf:${c.conference}`, icon: 'board', cells: [c.name, waitsFor(c, W.messages, W.unled)] });

export const heading = (...all: readonly (readonly [key: string, label: string])[]): readonly Column[] => all.map(([key, label]) => ({ key, label, plain: true }));

export const consoleScreen: Screen = {
  kind: 'console', box: [128, 48, 720, 540], title: W.title, who: 'staff',
  async fill(win) {
    let view: OpsView, tab: Tab = 'open', rows: readonly Case[] = [], next: string | null = null, older = false, turn = 0, list: List | null = null, drawn = false;
    const place = h('div', { class: 'rooms grow' }), alerts = h('div'), orphans = note(W.name), body = h('div', { class: 'form tall' }), actOf = sameAct(newId);
    const act = (name: string): HTMLButtonElement => button(name, word(name).label), telemetry = act('telemetry');
    const acts = h('div', { class: 'span', role: 'group', 'aria-label': W.acts }, act('members'), act('log'), telemetry, act('notice'));
    const { signal } = win;

    // ── What waits ──
    async function cases(from?: string): Promise<Page<Case>> {
      const state = tab === 'closed' ? 'closed' as const : 'open' as const, got = await call('GET /api/ops/cases', {}, { state, ...(from ? { next: from } : {}) }, { signal });
      // One that came back with another report waits again.
      if (state === 'open') for (const c of got.rows) settled.delete(c.id);
      return got;
    }
    function drawCases(): void {
      if (!rows.length) { list = null; place.replaceChildren(empty('cases', 'approve', false, tab === 'closed' ? W.noneDecided : '')); return; }
      const last = next === null ? null : rest(W.older, () => { void more(); });
      if (!list) {
        list = rowList({ label: tab === 'closed' ? W.closed : W.open, signal, class: 'c4', open: (id) => void open('case', { id: id.slice(5) }),
          columns: heading(['reason', W.reason], ['what', W.what], ['number', W.number], ['at', W.at]) });
      }
      list.draw(rows.map(caseRow));
      if (list.node.parentElement !== place) place.replaceChildren(list.node);
      place.querySelector(':scope > .rest')?.remove();
      if (last) place.append(last);
    }
    async function more(): Promise<void> {
      const mine = turn;
      if (next === null) return;
      try {
        const got = await cases(next);
        if (mine !== turn) return;
        const first = firstNew(rows, got.rows, (c) => c.id);
        rows = joined(rows, got.rows, (c) => c.id); next = got.next; older = true;
        drawCases();
        if (first) land(rowAt(place, `case:${first}`));
      } catch (e) { tellTrouble(win, e); }
    }
    function drawWaits(got: Page<Waiting>): void {
      orphans.hidden = true;
      if (!got.rows.length) { list = null; place.replaceChildren(empty('pending', 'approve', false)); return; }
      if (!list) list = rowList({ label: W.pending, signal, open: (id) => void open('conf', { id: id.slice(5) }), columns: heading(['name', W.conference], ['waits', W.waits]) });
      list.draw(got.rows.map(waitRow));
      orphans.hidden = !got.rows.some((one) => one.unled);
      if (list.node.parentElement !== place) place.replaceChildren(list.node);
    }
    function show(): Promise<void> {
      const mine = ++turn;
      list = null; rows = []; next = null; older = false;
      orphans.hidden = true;
      bands(win, { bottom: tab === 'pending' ? W.most : W.order });
      if (tab === 'pending') return filled(win, place, () => call('GET /api/ops/pending', {}, undefined, { signal }), (got) => { if (mine === turn) drawWaits(got); });
      return filled(win, place, () => cases(), (got) => { if (mine !== turn) return; ({ rows, next } = got); drawCases(); });
    }
    const label = (id: Tab): string => (id === 'open' ? `${W.open} (${number(view.open)})` : id === 'pending' ? `${W.pending} (${number(view.pending)})` : W.closed);
    let heads: ReturnType<typeof tabs>;

    // ── The two switches ──
    const switches = h('fieldset', { class: 'group' });
    let saving = false, typed: Unsaved | null = null, asks: readonly HTMLElement[] = [];
    const now = (): BoardSettings => { const v = values(switches); return { signUps: v['signUps'] === true, holdNew: v['holdNew'] === true }; };
    function drawSwitches(): void {
      asks = [];
      switches.replaceChildren(h('legend', {}, W.settings), check('signUps', W.signUps, view.settings.signUps), check('holdNew', W.holdNew, view.settings.holdNew));
      if (drawn) typed = unsaved(win);
    }
    const back = (): void => { drawSwitches(); switches.querySelector('input')?.focus(); };
    /** The reason and the button come with the change, so that nothing is saved by surprise. */
    function drawChange(): void {
      const want = now(), was = view.settings, why = String(values(switches)['why'] ?? ''), first = !asks.length;
      const says = [want.signUps === was.signUps ? '' : want.signUps ? W.opened : W.shut, want.holdNew === was.holdNew ? '' : want.holdNew ? W.held : W.free].filter(Boolean).join(' ');
      for (const node of asks) node.remove();
      asks = says ? [note(says), field('why', W.why, why, { max: 500, required: true }),
        bar(button('undo-settings', W.undo, { press: back }), button('save-settings', W.save, { main: true, press: () => { void save(); } }))] : [];
      switches.append(...asks);
      if (says && first) say(says);
      asks.at(-1)?.scrollIntoView({ block: 'nearest' });
    }
    async function save(): Promise<void> {
      const want = now(), why = String(values(switches)['why'] ?? '').trim();
      const fault = faultOf(why, W.needWhy, SHORT.words);
      wrong(switches, 'why', fault);
      if (fault || saving) return;
      saving = true;
      win.status(W.saving);
      try {
        const got = await call('PUT /api/ops/settings', {}, { ...want, why }, { signal, once: actOf({ want, why, was: view.settings }) });
        view = { ...view, settings: { signUps: got.signUps, holdNew: got.holdNew } };
        back();
        win.status(W.saved);
      } catch (e) { tellTrouble(win, e); } finally { saving = false; }
    }
    // The reason is a field too, and it changes nothing here.
    on(switches, 'change', (e) => { if ((e.target as HTMLInputElement).type === 'checkbox') drawChange(); }, signal);
    forgives(switches, signal);

    // ── The whole ──
    function drawFigures(): void {
      bands(win, { summary: [`${W.members(view.members)} · ${W.online(view.online)}`, W.letters(number(view.letters.today), number(view.letters.most))] });
      // Without a listener, nothing names the telemetry.
      telemetry.hidden = !view.counted;
      replace(alerts, view.alerts.map((a) => h('div', { class: 'banner', data: { item: `alert:${a.at}` } }, h('p', {}, `${a.what} (${when(a.at)})`))));
      for (const id of ['open', 'pending'] as const) { const head = heads.node.querySelector(`[data-tab=${id}]`); if (head) head.textContent = label(id); }
    }
    const ask = () => call('GET /api/ops', {}, undefined, { signal });
    await filled(win, win.body, ask, (got) => {
      view = got;
      heads = tabs(W.tabs, (['open', 'pending', 'closed'] as const).map((id) => [id, label(id)] as const), tab, (id) => { tab = id as Tab; void show(); }, signal);
      drawFigures();
      drawSwitches();
      body.replaceChildren(heads.node, orphans, place, switches);
      // Above what scrolls, so that the acts and the alerts always show.
      win.body.before(acts, alerts);
      win.body.replaceChildren(body);
      drawn = true;
      typed = unsaved(win);
      void show();
    });
    return {
      wants: ['report', 'board', 'notice'],
      chosen: () => list?.chosen() ?? [],
      leaving: () => typed?.leaving() ?? true,
      async refresh() {
        if (!drawn) return;
        try {
          const mine = turn, got = await ask();
          view = !asks.length ? got : { ...got, settings: view.settings };
          drawFigures();
          if (!asks.length) { const has = now(); if (has.signUps !== view.settings.signUps || has.holdNew !== view.settings.holdNew) drawSwitches(); }
          if (tab === 'pending') { const waits = await call('GET /api/ops/pending', {}, undefined, { signal }); if (mine === turn) drawWaits(waits); return; }
          const fresh = await cases();
          if (mine !== turn) return;
          // Only the first page is asked again. The older rows that the person loaded stay under it.
          if (older && fresh.next !== null) rows = refreshed(rows, fresh.rows, (c) => c.id, (c) => tab === 'open' && settled.has(c.id));
          else { ({ rows, next } = fresh); older = false; }
          drawCases();
        } catch (e) { tellTrouble(win, e); }
      },
    };
  },
};
