// follows: need, edge, simple
// A sealed case: the steps of the law, the notice to the police, and the one copy for them. Nothing here shows the item or its name.
import { asker } from '#hub-core/page/request';
import type { Case, Decision, SealedFacts } from '../../src/shapes/ops';
import type { ReadBlock } from '../../src/words/say';
import { newId, release, whyOf } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { bar, button, field, note, values, wrong } from '../kit/controls';
import { h, say, type Kid } from '../kit/dom';
import type { Win } from '../kit/types';
import { day, full, hour, size } from '../kit/words';
import { faultOf, noticed, sameAct, sealStep } from './rules';
import { forgives, pairs } from './view';
import { SEALED as W } from './words';

const bytes = asker({ get release() { return release(); } });

const linkTo = (to: string, words: string): HTMLElement => h('a', { href: to, target: '_blank', rel: 'noopener noreferrer' }, words);
const blockOf = (b: ReadBlock): HTMLElement => (b.kind === 'text' ? h('p', {}, b.says.join(' '))
  : b.kind === 'list' ? h('ol', {}, b.items.map((i) => h('li', {}, i))) : h('p', {}, linkTo(b.to, b.say)));
/** Only an operator who opens a sealed case loads these words. */
export async function guide(): Promise<Kid> {
  const { GUIDE } = await import('../../src/words/guide'), at = GUIDE.dated ? new Date(`${GUIDE.dated}T12:00`).getTime() : null;
  return [GUIDE.parts.map((p) => h('fieldset', { class: 'group' }, h('legend', {}, p.title), p.blocks.map(blockOf))), at === null ? null : h('p', {}, W.checked(day(at)))];
}

const factsOf = ({ noticed: told, ends, given, files }: SealedFacts): HTMLElement => h('fieldset', { class: 'group' }, h('legend', {}, W.facts), pairs(
  [W.told, told === null ? W.notYet : full(told)], ends === null ? null : [W.ends, full(ends)],
  ...files.map((f, i) => [W.file(i + 1, files.length), [`${f.type.toUpperCase()}, ${size(f.size)}`, h('br'), h('small', {}, W.print(f.print))]] as const),
  given ? [W.given, [full(given.at), h('br'), h('small', {}, W.print(given.print))]] : null));

const pad = (n: number): string => String(n).padStart(2, '0');
function police(win: Win, decide: (send: Decision) => Promise<void>): Kid {
  const now = new Date(), today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const inside = h('fieldset', { class: 'group' }, h('legend', {}, W.police), field('day', W.day, today, { type: 'date', required: true }),
    field('time', W.time, `${pad(now.getHours())}:${pad(now.getMinutes())}`, { type: 'time', required: true }), field('why', W.words, '', { max: 400, required: true, hint: W.wordsHint }));
  forgives(inside, win.signal);
  const go = (): void => {
    const v = values(inside), at = noticed(String(v['day']), String(v['time']), Date.now()), words = String(v['why']).trim();
    const fault = faultOf(words, W.needWords, W.short);
    wrong(inside, 'why', fault);
    wrong(inside, 'day', at === null ? W.needDay : '');
    if (at !== null && !fault) void decide({ verdict: 'seal', why: words, noticed: at });
  };
  return [inside, bar(button('close', W.close), button('notice-police', W.write, { main: true, press: go }))];
}

/** Before the police are told, a report that was a mistake can be undone. The operator decides it without seeing the item. */
function mistake(win: Win, decide: (send: Decision) => Promise<void>): HTMLElement {
  const inside = h('fieldset', { class: 'group' }, h('legend', {}, W.mistake), h('p', {}, W.mistakeText), field('known', W.known, '', { max: 400, hint: W.knownHint }),
    bar(button('give-back', W.free, { press: () => { void go(); } })));
  forgives(inside, win.signal);
  async function go(): Promise<void> {
    const why = String(values(inside)['known']).trim(), fault = faultOf(why, W.needKnown, W.short);
    wrong(inside, 'known', fault);
    if (!fault && await ask({ title: W.freeSure, text: W.freeText, choices: [['free', W.free], ['keep', W.keep]], danger: 'free' }) === 'free') await decide({ verdict: 'free', why });
  }
  return inside;
}

/** The board gives one copy, and the same bytes again until `until` when a download broke. The answer is saved as it is, and never opened here. */
function copy(win: Win, c: Case, again: () => Promise<void>, until: number | null): Kid {
  const actOf = sameAct(newId);
  const inside = h('fieldset', { class: 'group' }, h('legend', {}, W.copy), note(until === null ? W.once : W.broken(hour(until))),
    field('why', W.asked, '', { max: 400, required: true, hint: W.askedHint }));
  forgives(inside, win.signal);
  let busy = false;
  async function go(): Promise<void> {
    const why = String(values(inside)['why']).trim();
    const fault = faultOf(why, W.needAsked, W.short);
    wrong(inside, 'why', fault);
    if (fault || busy) return;
    busy = true;
    win.status(W.copying);
    try {
      const file = await bytes<Blob>(`/api/ops/cases/${encodeURIComponent(c.id)}/copy`, { limit: 10 * 60_000, id: actOf(why), body: { why }, as: 'blob', signal: win.signal });
      const href = URL.createObjectURL(file), link = h('a', { href, download: `${c.number}.tar` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
      await again();
      win.status(W.saved);
      say(W.saved);
    } catch (e) { tellTrouble(win, e, { 'police-first': W.first, given: W.already }); if (whyOf(e) === 'given') void again(); } finally { busy = false; }
  }
  return [inside, bar(button('close', W.close, { main: until !== null }), button('copy-police', until === null ? W.take : W.retake, { main: until === null, press: () => { void go(); } }))];
}

/** First the notice, then the copy when the police ask for it. */
export async function sealed(win: Win, c: Case, decide: (send: Decision) => Promise<void>, again: () => Promise<void>): Promise<Kid> {
  const { sealed: facts } = c, step = sealStep(facts, Date.now());
  const next = step === 'notice' ? police(win, decide) : step === 'done' ? bar(button('close', W.close, { main: true })) : copy(win, c, again, facts?.given?.again ?? null);
  return [facts ? factsOf(facts) : null, await guide(), facts?.held ? mistake(win, decide) : null, next];
}
