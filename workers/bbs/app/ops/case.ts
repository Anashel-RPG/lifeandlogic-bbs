// follows: need, edge, simple
// One report in front of the operator: what was reported and nothing more, then the decision with its reason.
import type { Case, Decision, Verdict } from '../../src/shapes/ops';
import { call, newId, whyOf } from '../kit/api';
import { tellTrouble, unsaved, type Unsaved } from '../kit/ask';
import { bar, button, choice, field, form, note, panelhead, radios, values, wrong } from '../kit/controls';
import { h, on, say, type Kid } from '../kit/dom';
import { conferences } from '../kit/store';
import type { Screen } from '../kit/types';
import { count, full, person } from '../kit/words';
import { iconOf, settle } from './console';
import { daysOf, faultOf, itemAfter, lost, readsWhy, sameAct, verdictsFor, wordsOf } from './rules';
import { sealed } from './sealed';
import { badge, filled, forgives, lines, pairs } from './view';
import { CASE as W, DAYS, REASON, REFUSED, SHORT, thing, VERDICT } from './words';

const placeOf = ({ target }: Case): string => {
  const id = target.kind === 'post' ? target.conference : target.kind === 'file' && 'conference' in target.in ? target.in.conference : '';
  const name = conferences().find((c) => c.id === id)?.name;
  return name ? W.within(thing(target.kind), name) : thing(target.kind);
};
const stateOf = ({ state, folded }: Case): Kid => [
  state === 'open' ? badge('waiting', W.open) : state === 'closed' ? badge('online', W.closed) : badge('suspended', W.sealed), folded ? [' ', badge('pending', W.folded)] : null];
const facts = (c: Case): HTMLElement => pairs(
  [W.about, person(c.about)], [W.by, person(c.by)], [W.at, full(c.at)], c.count > 1 ? [W.times, W.reported(c.count)] : null,
  c.note ? [W.note, lines(c.note)] : null, [W.state, stateOf(c)],
  c.decided && c.state === 'closed' ? [W.decision, [h('b', {}, VERDICT[c.decided.verdict].done), ` (${c.decided.who}, ${full(c.decided.at)})`, h('br'), c.decided.why]] : null);

function itemOf(c: Case): Kid {
  const { item, target, state } = c, why = lost(c);
  if (why) return note(why === 'withheld' && state === 'open' ? `${W.withheld} ${W.closeIt}` : W[why]);
  if (!item) return null;
  const files = item.files.map((f) => h('div', { class: 'attachment' }, h('span', { class: 'grow' }, f.name),
    h('a', { class: 'file-action', href: f.path, download: f.name, 'aria-label': W.downloadIt(f.name) }, W.download)));
  const near = (words: string, all: typeof item.around): Kid => (all.length ? [h('b', {}, words), pairs(...all.map((a) => [a.who, lines(a.text)] as const))] : null);
  return h('fieldset', { class: 'group' }, h('legend', {}, W.item), target.kind === 'line' ? null : h('b', {}, item.title || W.untitled), item.text ? lines(item.text) : null, files,
    near(W.before, item.around.filter((a) => !a.after)), near(W.after, item.around.filter((a) => a.after)));
}

export const caseScreen: Screen = {
  kind: 'case', box: [176, 40, 640, 550], title: W.title, who: 'staff',
  async fill(win) {
    const id = win.given['id'] ?? '', { signal } = win, actOf = sameAct(newId);
    let busy = false, kept = '', typed: Unsaved | null = null, now: Case;
    async function decide(send: Decision): Promise<void> {
      if (busy) return;
      busy = true;
      win.status(W.deciding);
      try {
        const got = await call('POST /api/ops/cases/:id', { id }, send, { signal, once: actOf({ send, was: now.decided?.at ?? 0 }) });
        now = { ...got, item: itemAfter(got, now.item) };
        kept = '';
        if (got.state === 'closed') settle(id);
        // An item that came back is read again: the answer to a decision never holds its words.
        if (send.verdict === 'free') await load(); else await draw(now);
        const words = send.noticed !== undefined ? W.written : send.verdict === 'seal' ? W.sealedNow : send.verdict === 'free' ? W.freed : W.decided;
        win.status(words);
        say(words);
        // On no button: a second press of Enter would close the window before the result is read.
        win.frame.focus({ preventScroll: true });
      } catch (e) {
        // Sealed meanwhile: its words leave the screen at once, and the case is read again. After another report too, and the reason that was typed stays.
        const why = whyOf(e);
        if (why === 'newer') kept = send.why;
        if (why === 'sealed' || why === 'newer') { await load(); win.frame.focus({ preventScroll: true }); }
        tellTrouble(win, e, { ...REFUSED, newer: W.newer, gone: W.over, sealed: W.meanwhile });
      } finally { busy = false; }
    }

    function decision(c: Case): Kid {
      const all = verdictsFor(c), saidOf = (v: Verdict) => VERDICT[wordsOf(c, v)];
      const act = button('decide', W.choose, { main: true, press: () => go() });
      const days = choice('days', W.days, DAYS, '7'), options = radios('verdict', W.decision, all.map((v) => [v, saidOf(v).label, saidOf(v).more] as const));
      // The frame says the same word already.
      options.querySelector('legend')?.classList.add('sr');
      const inside = h('fieldset', { class: 'group' }, h('legend', {}, W.decision), options, days, field('why', W.why, '', { max: 500, required: true, hint: W.reads[readsWhy(c, undefined)] }));
      const reads = inside.querySelector('[name=why]')!.parentElement!.querySelector('small')!;
      const chosen = (): Verdict | undefined => all.find((v) => v === values(inside)['verdict']);
      const follow = (): void => { const v = chosen(); days.hidden = v !== 'suspend'; act.textContent = v ? saidOf(v).act : W.choose; reads.textContent = W.reads[readsWhy(c, v)]; };
      function go(): void {
        const verdict = chosen(), v = values(inside), why = String(v['why']).trim();
        if (!verdict) { win.status(W.needChoice); inside.querySelector<HTMLInputElement>('[name=verdict]')?.focus(); return; }
        const fault = faultOf(why, W.needWhy, SHORT.words);
        wrong(inside, 'why', fault);
        const length = verdict === 'suspend' ? daysOf(String(v['days'])) : undefined;
        if (!fault) void decide({ verdict, why, ...(length === undefined ? {} : { days: length }) });
      }
      on(inside, 'change', () => { follow(); win.status(''); }, signal);
      forgives(inside, signal);
      follow();
      return [inside, bar(button('close', W.close), act)];
    }
    async function draw(c: Case, again = false): Promise<void> {
      win.title(W.head(c.number));
      const head = panelhead(c.state === 'sealed' ? 'locked' : iconOf(c.target.kind), REASON[c.reason], placeOf(c));
      const anew = (): void => { void draw(c, true).then(() => win.body.querySelector<HTMLElement>('[name=verdict]')?.focus()); };
      const more = c.state === 'sealed' ? await sealed(win, c, decide, read) : c.state === 'open' || again ? decision(c)
        : bar(button('decide-again', W.again, { press: anew }), button('close', W.close, { main: true }));
      if (signal.aborted) return;
      win.body.replaceChildren(form(head, facts(c), itemOf(c), more));
      typed = unsaved(win);
      // After the guard, so that a reason that came back is still one that nobody saved.
      const entry = kept && c.state !== 'sealed' ? win.body.querySelector<HTMLInputElement>('[name=why]') : null;
      if (entry) entry.value = kept;
      if (!again) win.body.scrollTop = 0;
    }
    async function read(): Promise<void> { now = await call('GET /api/ops/cases/:id', { id }, undefined, { signal }); await draw(now); }
    const load = (): Promise<void> => filled(win, win.body, () => call('GET /api/ops/cases/:id', { id }, undefined, { signal }), (c) => { now = c; void draw(c); });
    await load();
    return { leaving: () => typed?.leaving() ?? true, focus: () => win.body.focus({ preventScroll: true }) };
  },
};
