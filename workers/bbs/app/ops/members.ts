// follows: simple, need
// The members in front of the operator, and the three acts on one account. Each act says what it does and asks a reason.
import type { MemberRow } from '../../src/shapes/ops';
import { call, newId, troubleOf } from '../kit/api';
import { ask, tellTrouble, unsaved, type Unsaved } from '../kit/ask';
import { bands, bar, button, choice, field, form, panelhead, rowList, values, wrong, type List, type Row } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { open } from '../kit/port';
import { tell } from '../kit/store';
import type { Screen } from '../kit/types';
import { number, when } from '../kit/words';
import { heading } from './console';
import { daysOf, faultOf, firstNew, joined, refreshed, sameAct, whose } from './rules';
import { badge, empty, filled, forgives, land, myNumber, pairs, rest, rowAt } from './view';
import { ACT, DAYS, MEMBERS as W, SHORT } from './words';

/** What the board said last about each account that this page showed: the menus offer only the act that makes sense. The board decides again. */
const seen = new Map<string, MemberRow>();
export const standingOf = (id: string): string => seen.get(id)?.standing ?? '';
const keep = (rows: readonly MemberRow[]): void => { for (const row of rows) seen.set(row.id, row); };

const standing = (word: string): string | HTMLElement => {
  const says = W.standings[word] ?? word;
  return word === 'member' ? says : badge(word === 'suspended' || word === 'barred' ? 'suspended' : 'pending', says);
};
const rowOf = (m: MemberRow): Row => ({ id: `person:${m.id}`, icon: 'user', cells: [m.name, when(m.seen), number(m.reports), standing(m.standing)], state: m.standing });

export const members: Screen = {
  kind: 'members', box: [122, 70, 740, 470], title: W.title, who: 'staff',
  async fill(win) {
    const { signal } = win, place = h('div', { class: 'rooms grow' }), find = field('q', W.search, '', { type: 'search', max: 60 });
    let rows: readonly MemberRow[] = [], next: string | null = null, older = false, turn = 0, timer = 0;
    const act = (go: Kind, words: string): HTMLButtonElement => button(go, words, { disabled: true });
    const buttons = [act('erase', W.erase), act('ban', W.ban), act('unsuspend', W.unsuspend), act('suspend', W.suspend)] as const;
    const list: List = rowList({
      label: W.label, signal, class: 'c4', picks: false, open: (id) => void open('person', { id: id.slice(7) }), chose: () => offers(),
      columns: heading(['name', W.name], ['seen', W.seen], ['reports', W.reports], ['standing', W.standing]),
    });
    /** Only the acts that this account can take now. */
    function offers(): void {
      const id = list.chosen()[0]?.slice(7) ?? '', is = standingOf(id), other = id !== '' && id !== myNumber();
      const can = [other && is === 'suspended', other && is !== 'barred' && is !== 'leaving', other && (is === 'suspended' || is === 'barred'), other && (is === 'member' || is === 'new')];
      buttons.forEach((b, i) => { b.disabled = !can[i]; });
    }
    const words = (): string => (find.querySelector('input')?.value ?? '').trim();
    const read = (from?: string) => {
      const q = words();
      return call('GET /api/ops/members', {}, { ...(q ? { q } : {}), ...(from ? { next: from } : {}) }, { signal });
    };
    function draw(): void {
      keep(rows);
      bands(win, { summary: [W.shown(rows.length, next !== null)], bottom: W.order });
      if (!rows.length) { list.draw([]); place.replaceChildren(empty('members', 'users', false)); offers(); return; }
      list.draw(rows.map(rowOf));
      if (list.node.parentElement !== place) place.replaceChildren(list.node);
      place.querySelector(':scope > .rest')?.remove();
      if (next !== null) place.append(rest(W.more, () => { void more(); }));
      offers();
    }
    async function more(): Promise<void> {
      const mine = turn;
      if (next === null) return;
      try {
        const got = await read(next);
        if (mine !== turn) return;
        const first = firstNew(rows, got.rows, (m) => m.id);
        rows = joined(rows, got.rows, (m) => m.id); next = got.next; older = true;
        draw();
        if (first) land(rowAt(place, `person:${first}`));
      } catch (e) { tellTrouble(win, e); }
    }
    /** An answer that comes after newer words is left aside. Other words are another list. The same words keep the older pages, with what the last act said of each account. */
    async function again(other = false): Promise<void> {
      const mine = ++turn;
      try {
        const got = await read();
        if (mine !== turn) return;
        if (older && !other && got.next !== null) rows = refreshed(rows.map((m) => seen.get(m.id) ?? m), got.rows, (m) => m.id);
        else { ({ rows, next } = got); older = false; }
        win.status('');
        draw();
      } catch (e) { if (mine === turn) tellTrouble(win, e); }
    }
    on(find, 'input', () => { clearTimeout(timer); timer = window.setTimeout(() => { void again(true); }, 220); }, signal);
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    win.body.replaceChildren(h('div', { class: 'form tall' }, find, place, bar(button('unbar', W.unbar), ...buttons)));
    await filled(win, place, () => read(), (got) => { ({ rows, next } = got); draw(); });
    return { wants: ['report'], refresh: () => again(), chosen: list.chosen, focus: () => find.querySelector('input')?.focus() };
  },
};

export type Kind = 'suspend' | 'unsuspend' | 'ban' | 'erase';
const BOARD_WORD = { suspend: 'suspend', unsuspend: 'restore', ban: 'ban', erase: 'erase' } as const;
const actScreen = (kind: Kind): Screen => ({
  kind, box: [260, 130, 440, { suspend: 400, unsuspend: 340, ban: 340, erase: 370 }[kind]], title: ACT[kind].title, who: 'staff', fixed: true, modal: true, passing: true,
  async fill(win) {
    const id = win.given['id'] ?? '', actOf = sameAct(newId), focus = (): void => win.body.querySelector<HTMLInputElement>('[name=why]')?.focus();
    let ready = false, typed: Unsaved | null = null;
    // The board says who this number is before there is a button to press. A link can open this window, and what else it says is not read.
    const name = async () => {
      const profile = id ? await call('GET /api/people/:id', { id }, undefined, { signal: win.signal }).catch((e: unknown) => {
        if (troubleOf(e)?.code === 'NOT_FOUND') return null;
        throw e;
      }) : null;
      return whose(id, profile, seen.get(id));
    };
    await filled(win, win.body, name, (found) => {
      win.body.replaceChildren(found ? formOf(found.id, found.name) : h('div', { class: 'empty' }, h('p', {}, ACT.nobody), button('close', ACT.close)));
      typed = unsaved(win);
      // After a second try, the person is already in the window.
      if (ready) focus();
    });
    ready = true;
    function formOf(num: string, who: string): HTMLElement {
      let doing = false;
      const act = button(`do-${kind}`, ACT[kind].act, { main: true, press: () => { void go(); } });
      const inside = form(panelhead(kind === 'unsuspend' ? 'approve' : 'locked', who, ACT[kind].text(who)), pairs([ACT.number, num]), kind === 'suspend' ? choice('days', ACT.days, DAYS, '7') : null,
        field('why', ACT.why, '', { max: 500, required: true }), bar(button('close', ACT.cancel), act));
      async function go(): Promise<void> {
        const v = values(inside), why = String(v['why']).trim(), days = kind === 'suspend' ? daysOf(String(v['days'])) : undefined, fault = faultOf(why, ACT.needWhy, SHORT.words);
        wrong(inside, 'why', fault);
        if (fault || doing) return;
        if (kind === 'erase') {
          const { title, text, act: yes, keep: no } = ACT.sure;
          if ((await ask({ title, text: text(who, num), choices: [['erase', yes], ['keep', no]], danger: 'erase' })) !== 'erase' || win.signal.aborted) return;
        }
        doing = act.disabled = true;
        win.status(ACT.doing);
        const send = { act: BOARD_WORD[kind], why, ...(days === undefined ? {} : { days }), ...(kind === 'erase' ? { sure: true as const } : {}) };
        try {
          keep([await call('POST /api/ops/members/:id', { id: num }, send, { signal: win.signal, once: actOf(send) })]);
          tell('report');
          await typed?.close();
          say(ACT.done[kind](who));
        } catch (e) { tellTrouble(win, e, ACT.refused); } finally { doing = act.disabled = false; }
      }
      forgives(inside, win.signal);
      return inside;
    }
    return { focus, leaving: () => typed?.leaving() ?? true };
  },
});
export const acts: readonly Screen[] = (['suspend', 'unsuspend', 'ban', 'erase'] as const).map(actScreen);
