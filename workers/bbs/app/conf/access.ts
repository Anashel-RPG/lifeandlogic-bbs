// follows: simple, door, quiet
// Who may do what in a conference: each person who has a role, then all the members, then the visitors. A controller changes a role, and the others read the list.
import type { Page, Role } from '../../src/shapes/base';
import type { ConferenceView, RightRow } from '../../src/shapes/conf';
import { call, wordsFor } from '../kit/api';
import { ask, tellBriefly, tellTrouble, unsaved, type Unsaved } from '../kit/ask';
import { bar, button, choice, form, table, values } from '../kit/controls';
import { h, on, replace, type Kid } from '../kit/dom';
import { me, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { labelled, nameOf, number } from '../kit/words';
import { namesField } from '../mail/names';
import { askView, learnView, nameOfConference, viewOf } from './known';
import { boardChanged, learnRights } from './leaving';
import { canOf } from './order';
import { ACCESS, HAS, LIST, RIGHTS, ROLE, roleName } from './words';

interface Line { readonly item: string; readonly name: string; readonly role: Role }
const EVERYONE = 'role:everyone', VISITORS = 'role:visitors', SHOWN = 6;
/** A visitor reads or finds nothing: the board gives them no other role. */
const FOR: Readonly<Record<string, readonly Role[]>> = { [VISITORS]: ['none', 'reader'], [EVERYONE]: ['none', 'browser', 'reader', 'contributor', 'approver'] };
/** `away` takes the line of a person off the list. « No access » is a line that stays, and it shuts the door to them. */
type Pick = Role | 'away';
const PEOPLE: readonly Role[] = ['none', 'browser', 'reader', 'contributor', 'approver', 'moderator', 'controller'];

/** The two lines of the model. The signs are drawn, and the words are read aloud. */
function rightsOf(role: Role): HTMLElement[] {
  const can = canOf(role), line = (from: number, to: number): HTMLElement => {
    const part = RIGHTS.slice(from, to);
    return h('p', {}, h('span', { 'aria-hidden': 'true' }, part.map(([label, right]) => `${label} \u00a0 ${can[right] ? '✓' : '—'}`).join(' \u00a0 ')),
      h('span', { class: 'sr' }, part.map(([label, right]) => labelled(label, can[right] ? HAS.yes : HAS.no)).join(', ')));
  };
  return [line(0, 3), line(3, 5)];
}

async function fill(win: Win): Promise<Drawn> {
  const id = win.given['id'] ?? '', { signal } = win;
  let people: readonly RightRow[] = [], view: ConferenceView | undefined, picked = '', adding = false, sending = false, shown = '', next: string | null = null,
    typed: Unsaved | null = null;
  const grid = table(ACCESS.people, [ACCESS.name, ACCESS.access], []), body = grid.tBodies[0]!, head = body.rows[0]!, 
    rest = h('div', { class: 'rest', hidden: true }, button('more', ACCESS.more, { press: () => void more() })), holder = h('div', {}, grid, rest);
  const names = namesField(win, 'to', ACCESS.who, () => undefined), all = form();
  const manages = (): boolean => view?.can.rights === true;

  function lines(): Line[] {
    if (!view) return [];
    const mine = me(), own = !manages() && mine ? [{ item: `person:${mine.id}`, name: mine.name, role: view.role }] : [];
    return [...people.map((r): Line => ({ item: `person:${r.who.id ?? ''}`, name: nameOf(r.who), role: r.role })), ...own, { item: EVERYONE, name: ACCESS.everyone, role: view.everyone },
      { item: VISITORS, name: ACCESS.visitors, role: view.visitors }];
  }
  // ── The people come a page at a time, the newest right first ──
  const askPage = (after: string | null): Promise<Page<RightRow>> => call('GET /api/conferences/:id/rights', { id }, after ? { next: after } : {}, { signal });
  /** `most`: how many the window showed already. It shows as many again. */
  async function take(first: Page<RightRow>, most: number): Promise<void> {
    const all = [...first.rows];
    let after = first.next;
    while (after && all.length < most) { const page = await askPage(after); all.push(...page.rows); after = page.next; }
    people = all; next = after;
    learnRights(id, people, !next);
  }
  async function more(): Promise<void> {
    if (sending || !next) return;
    sending = true;
    const from = people.length;
    try {
      await take({ rows: people, next }, from + 1);
      draw();
      tellBriefly(win, ACCESS.shown(number(people.length)));
      body.rows[from + 1]?.scrollIntoView({ block: 'nearest' });
    } catch (e) { tellTrouble(win, e); } finally { sending = false; }
  }
  const now = (): Line | undefined => { const rows = lines(); return rows.find((l) => l.item === picked) ?? rows.find((l) => l.item === EVERYONE); };

  // ── The table: one stop for Tab, the arrows inside it ──
  function drawTable(): void {
    const rows = lines(), stop = now()?.item;
    head.setAttribute('role', 'row');
    for (const cell of head.cells) cell.setAttribute('role', 'columnheader');
    replace(body, [head, ...rows.map((l) => h('tr', { role: 'row', data: { item: l.item } }, h('td', { role: 'gridcell' }, l.name), h('td', { role: 'gridcell' }, roleName(l.role))))]);
    for (const row of [...body.rows].slice(1)) {
      const { item } = row.dataset;
      row.setAttribute('aria-selected', String(!adding && item === picked));
      row.classList.toggle('selected', !adding && item === picked);
      row.tabIndex = item === stop ? 0 : -1;
    }
    rest.hidden = !next;
    // A long list scrolls by itself in the room that is left, so the role and the buttons stay in view under it.
    const long = rows.length > SHOWN;
    all.style.height = long ? '100%' : '';
    Object.assign(holder.style, long ? { flex: '1 1 0', minHeight: '124px', overflow: 'auto' } : { flex: '', minHeight: '', overflow: '' });
  }
  function pick(item: string | undefined, focus = true): void {
    if (!item) return;
    picked = item; adding = false;
    draw();
    const row = [...body.rows].find((r) => r.dataset.item === item);
    if (focus) row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  }

  // ── The person or the group that is chosen ──
  function drawPanel(): void {
    const line = now(), key = JSON.stringify([adding, line, manages(), view?.hidden]);
    if (!line || key === shown) return;
    shown = key;
    const role = adding ? 'contributor' : line.role, foot = button('close', ACCESS.close);
    const label = (one: Pick): readonly [string, string] => [one, one === 'away' ? ACCESS.away : labelled(roleName(one), ROLE[one][1])];
    // Only an operator opens a conference to people with no account, and a private one is closed to them.
    const visitors = !adding && line.item === VISITORS, closed = visitors && view!.hidden, shut = closed || (visitors && !me()?.operator && line.role === 'none');
    const allowed: readonly Pick[] = adding ? PEOPLE : shut ? ['none'] : FOR[line.item] ?? ['away', ...PEOPLE],
      options = (allowed.includes(role) ? allowed : [...allowed, role]).map(label);
    let two = rightsOf(role);
    const select = manages() ? choice('role', ACCESS.role, options, role) : null;
    if (select) on(select, 'change', () => {
      const to = values(select)['role'] as Pick, next = rightsOf(to === 'away' ? view!.everyone : to);
      two.forEach((p, i) => p.replaceWith(next[i]!));
      two = next;
    }, signal);
    const kids: Kid[] = [
      holder, h('p', {}, h('b', {}, adding ? ACCESS.add.replace('…', '') : line.name)), adding ? names.node : null, two, select,
        manages() ? (shut ? h('p', {}, closed ? ACCESS.closed : ACCESS.operator) : null) : h('p', {}, ACCESS.readOnly),
      bar(manages() ? button('add-person', adding ? ACCESS.back : ACCESS.add, { press: () => { adding = !adding; draw(); if (adding) names.focus(); else focus(); } }) : null,
        manages() ? h('span', { class: 'grow' }) : null, foot,
        manages() ? button('save', ACCESS.save, { main: true, press: () => void save() }) : null)];
    all.replaceChildren(...form(...kids).childNodes);
    // A role that is chosen and not saved, or a name that waits for « Save », also while the panel shows a line of the table.
    typed = null;
    typed = unsaved(win, { more: () => { const { names: who, typed: letters } = names.get(); return typed ? [...who.map((a) => a.id), letters].join() : ''; } });
  }
  function draw(): void { win.title(ACCESS.title(nameOfConference(id))); drawPanel(); drawTable(); }

  async function save(): Promise<void> {
    const line = now(), role = values(all)['role'] as Pick | undefined, mine = me();
    if (sending || !line || !role) return;
    sending = true;
    try {
      if (adding) {
        // A name that became whole when the field was left is there already, with nothing more to read.
        if (!(await names.settle()) && names.get().typed) return;
        const who = names.get().names;
        if (!who.length) { names.wrong(ACCESS.write); return; }
        if (who.some((a) => a.kind !== 'person')) { names.wrong(ACCESS.onlyPeople); return; }
        let got: Page<RightRow> | undefined;
        for (const one of who) got = await call('PUT /api/conferences/:id/rights', { id }, { person: one.id, role });
        await take(got!, people.length);
        names.set([], '');
        saved(who.map((a) => a.name).join(', '), role);
        pick(`person:${who[0]!.id}`);
      } else if (role === line.role) saved(line.name, role);
      else if ((line.item === EVERYONE || line.item === VISITORS) && role !== 'away') {
        learnView(view = await call('PUT /api/conferences/:id', { id }, line.item === EVERYONE ? { everyone: role } : { visitors: role }));
        saved(line.name, role);
        boardChanged();
      } else {
        const own = mine && line.item === `person:${mine.id}` && (role === 'away' || !canOf(role).rights);
        if (own && await ask({ title: ACCESS.self, text: ACCESS.selfText, choices: [['give', ACCESS.giveUp], ['keep', ACCESS.keep]], main: 'keep', danger: 'give' }) !== 'give') return;
        await take(await call('PUT /api/conferences/:id/rights', { id }, { person: line.item.slice(7), role }), people.length);
        saved(line.name, role);
      }
      draw();
      tell(`rights:${id}`);
    } catch (e) { tellTrouble(win, e, { kept: ACCESS.last }); } finally { sending = false; }
  }
  const saved = (name: string, role: Pick): void => tellBriefly(win, role === 'away' ? ACCESS.isAway(name) : ACCESS.saved(name, roleName(role)));

  async function load(): Promise<void> {
    try {
      view = await askView(id, signal);
      if (manages()) await take(await askPage(null), people.length); else { people = []; next = null; }
      if (!manages()) adding = false;
      if (!all.isConnected) win.body.prepend(all);
      win.body.querySelector('.fault')?.remove();
      draw();
    } catch (e) {
      if (signal.aborted) return;
      if (viewOf(id) && all.isConnected) { tellTrouble(win, e); return; }
      all.remove(); shown = '';
      win.body.querySelector('.fault')?.remove();
      win.body.prepend(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e)), button('retry', LIST.again, { press: () => void load() })));
    }
  }
  grid.setAttribute('role', 'grid');
  const rowAt = (e: Event): HTMLElement | null => (e.target as Element).closest<HTMLElement>('tr[data-item]');
  on(grid, 'click', (e) => pick(rowAt(e)?.dataset.item), signal);
  on(grid, 'keydown', (e) => {
    const row = rowAt(e), rows = [...body.rows].slice(1), at = rows.findIndex((r) => r === row), last = rows.length - 1;
    const to = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: last, ' ': at, Enter: at }[e.key];
    if (at < 0 || to === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    pick(rows[to]!.dataset.item);
  }, signal);
  const focus = (): void => { (body.querySelector<HTMLElement>('tr[tabindex="0"]') ?? win.frame).focus({ preventScroll: true }); };
  await load();
  // A conference that this person left or deleted has nothing left to save.
  return { wants: [`rights:${id}`], refresh: load, leaving: () => !viewOf(id) || !typed || typed.leaving(), chosen: () => (picked ? [picked] : []), focus };
}
export const access: Screen = { kind: 'access', box: [219, 117, 534, 436], title: (given) => ACCESS.title(nameOfConference(given['id'] ?? '')), fill };
