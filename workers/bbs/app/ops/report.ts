// follows: edge, need, simple
// The report that a member sends, its receipt, and the list of answers. The same press twice is one report.
import type { Page, Target } from '../../src/shapes/base';
import { REASONS, type Reason, type ReportSlip } from '../../src/shapes/ops';
import { call, newId, troubleOf } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { area, bands, bar, button, form, note, panelhead, radios, values } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { conferences } from '../kit/store';
import type { Screen, Win } from '../kit/types';
import { full, labelled, nameOf, when } from '../kit/words';
import { cut, firstNew, joined, refreshed, targetOf } from './rules';
import { badge, empty, filled, land, pairs, rest } from './view';
import { REASON, REPORT as W, REPORTS as L, thing } from './words';

const REASON_LIST = REASONS.map((r) => [r, REASON[r]] as const);
interface Named { readonly title: string; readonly under: string }
/** What the board says that this thing is, as this member may read it. A link can open this window, so nothing that it says is shown. Null: it is not there for this member. */
async function named(target: Target, signal: AbortSignal): Promise<Named | null> {
  const how = { signal }, { kind } = target, where = (id: string): string => conferences().find((c) => c.id === id)?.name ?? '';
  try {
    if (kind === 'profile') return { title: (await call('GET /api/people/:id', { id: target.person }, undefined, how)).name, under: thing(kind) };
    if (kind === 'line') {
      const room = await call('GET /api/rooms/:id', { id: target.room }, { before: target.n + 1 }, how), one = room.lines.find((l) => l.n === target.n && l.kind === 'said');
      return one ? { title: cut(one.text), under: W.by(kind, nameOf(one.who), room.name) } : null;
    }
    const place = kind === 'file' ? target.in : kind === 'letter' ? { letter: target.id } : target, inPost = 'n' in place;
    if (inPost && !place.n) {
      const { name, home } = await call('GET /api/homes/:id', { id: place.conference }, undefined, how);
      return target.kind === 'file' && home.picture?.id === target.file ? { title: W.welcome, under: W.by(kind, home.by.name, name) } : null;
    }
    const whole = inPost ? await call('GET /api/conferences/:id/posts/:n', { id: place.conference, n: place.n }, undefined, how)
      : await call('GET /api/mail/:id', { id: place.letter }, undefined, how);
    const title = kind === 'file' ? whole.attached.find((f) => f.id === target.file)?.name : whole.subject || W.untitled;
    return title === undefined ? null : { title, under: W.by(kind, nameOf(whole.from), inPost ? where(place.conference) : '') };
  } catch (e) {
    if (troubleOf(e)?.code === 'NOT_FOUND') return null;
    throw e;
  }
}

function receipt(win: Win, slip: ReportSlip): void {
  win.status('');
  win.body.replaceChildren(form(panelhead('approve', W.received, W.later), pairs([W.number, h('b', {}, slip.number)], [W.reason, REASON[slip.reason]], [W.sent, full(slip.at)]),
    bar(button('reports', W.all), button('close', W.done, { main: true }))));
  // On no button: a second press of Enter would take the receipt away before it is read.
  win.frame.focus({ preventScroll: true });
  say(`${W.received}. ${labelled(W.number, slip.number)}.`);
}

export const report: Screen = {
  kind: 'report', box: [236, 40, 480, 590], title: W.title,
  async fill(win) {
    const target = targetOf(win.given), id = newId();
    let sent = false, sending = false, ready = false;
    const warning = note(W.child);
    warning.hidden = true;
    warning.setAttribute('role', 'alert');
    const send = button('send-report', W.send, { main: true, press: () => { void go(); } });
    const inside = form(radios('reason', W.reason, REASON_LIST), warning, area('note', W.what, '', { max: 2_000 }), bar(button('close', W.cancel), send));
    async function go(): Promise<void> {
      const { reason, note: words } = values(inside), chosen = REASONS.find((r): r is Reason => r === reason);
      if (sending || sent) return;
      if (!chosen) { win.status(W.choose); inside.querySelector<HTMLInputElement>('[name=reason]')?.focus(); return; }
      sending = send.disabled = true;
      // This one closes the item for everybody and calls the police: one wrong press never sends it.
      if (chosen === 'child' && await ask({ title: W.sure, text: W.sureText, choices: [['yes', W.yes], ['back', W.back]], danger: 'yes' }) !== 'yes') { sending = send.disabled = false; return; }
      win.status(W.sending);
      try {
        const slip = await call('POST /api/reports', {}, { id, target: target!, reason: chosen, note: String(words).trim() }, { signal: win.signal, once: id });
        sent = true;
        receipt(win, slip);
      } catch (e) { tellTrouble(win, e); } finally { sending = send.disabled = false; }
    }
    on(inside, 'change', () => { win.status(''); warning.hidden = values(inside)['reason'] !== 'child'; if (!warning.hidden) warning.scrollIntoView({ block: 'nearest' }); }, win.signal);
    const focus = (): void => (inside.isConnected ? inside : win.body).querySelector<HTMLElement>('[name=reason]:checked,[name=reason],button')?.focus();
    // The board says what this is before there is a button to press.
    await filled(win, win.body, async () => (target ? named(target, win.signal) : null), (found) => {
      if (found) { inside.prepend(panelhead('priority', found.title, `${found.under}. ${W.promise}`)); win.body.replaceChildren(inside); }
      else win.body.replaceChildren(h('div', { class: 'empty' }, h('p', {}, W.nothing), button('close', W.done)));
      if (ready) focus();
    });
    ready = true;
    return {
      focus,
      async leaving() {
        if (sent || !String(values(inside)['note'] ?? '').trim()) return true;
        return (await ask({ title: W.unsent, text: W.unsentText, choices: [['discard', W.discard], ['keep', W.keep]], danger: 'discard' })) === 'discard';
      },
    };
  },
};

const oneSlip = (s: ReportSlip): HTMLElement => h('fieldset', { class: 'group', data: { report: s.id } }, h('legend', {}, L.number(s.number)), pairs(
  [L.about, [REASON[s.reason], ' ', s.state === 'open' ? badge('waiting', L.waiting) : badge('online', L.answered)]],
  [L.sent, h('time', { datetime: new Date(s.at).toISOString() }, full(s.at))],
  s.state === 'closed' ? [L.answer, [s.answer ?? L.none, s.answered === null ? null : h('small', {}, ` (${when(s.answered)})`)]] : null));

export const reports: Screen = {
  kind: 'reports', box: [214, 80, 540, 430], title: L.title,
  async fill(win) {
    let rows: readonly ReportSlip[] = [], next: string | null = null;
    const read = (from?: string): Promise<Page<ReportSlip>> => call('GET /api/reports', {}, from ? { next: from } : {}, { signal: win.signal });
    async function more(): Promise<void> {
      if (next === null) return;
      try {
        const got = await read(next), first = firstNew(rows, got.rows, (s) => s.id);
        rows = joined(rows, got.rows, (s) => s.id); next = got.next;
        draw();
        if (first) land(win.body.querySelector<HTMLElement>(`[data-report="${CSS.escape(first)}"]`));
      } catch (e) { tellTrouble(win, e); }
    }
    function draw(): void {
      const top = win.body.scrollTop;
      bands(win, { summary: [L.order(rows.length, next !== null)] });
      win.body.replaceChildren(...(rows.length ? [h('div', { class: 'form', role: 'group', 'aria-label': L.label }, rows.map(oneSlip)),
        ...(next === null ? [] : [rest(L.older, () => { void more(); })])]
        : [empty('reports', 'priority')]));
      win.body.scrollTop = top;
    }
    await filled(win, win.body, () => read(), (got) => { ({ rows, next } = got); draw(); });
    return {
      wants: ['mail', 'report'],
      async refresh() {
        try {
          const got = await read();
          // Only the first page is asked again. The older reports that the person loaded stay under it.
          if (rows.length > got.rows.length && got.next !== null) rows = refreshed(rows, got.rows, (s) => s.id); else ({ rows, next } = got);
          draw();
          win.status('');
        } catch (e) { tellTrouble(win, e); }
      },
    };
  },
};
