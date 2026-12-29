// follows: simple, door
// The rooms: « Public Chat », every other room, a new one, who is online, and the invitations. The board decides every right again.
import type { Invitation } from '../../src/shapes/chat';
import type { Listed } from '../../src/shapes/desk';
import { call, newId, reachable, troubleOf, whyOf, wordsFor } from '../kit/api';
import { ask, tellTrouble, unsaved } from '../kit/ask';
import { bar, button, check, choice, field, form, note, rowList, values, wrong, type Option } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { open, windows } from '../kit/port';
import { me, member, quiet } from '../kit/store';
import type { Command, Drawn, Part, Place, Screen, Win } from '../kit/types';
import { person } from '../kit/words';
import { inviteId } from './log';
import { askInvitations, askRooms, forgetRoom, forgetShown, invitations, knownRoom, mainId, mainRoom, MY_ROOMS, openRoom, openRooms, otherRooms, roomOf, startRooms } from './rooms';
import { startSending } from './sending';
import { talkIn } from './talk';
import { CHAT, INVITED, NEW, PEOPLE } from './words';

startSending();
startRooms();

// ── « Public Chat », with the way to the other rooms ──
const chat: Screen = {
  kind: 'chat', title: CHAT.main, box: [156, 155, 662, 402],
  async fill(win) {
    const list = rowList({ label: CHAT.rooms, signal: win.signal, columns: [{ key: 'name', label: CHAT.columns.name, plain: true },
      { key: 'about', label: CHAT.columns.about, plain: true }, { key: 'here', label: CHAT.columns.here, plain: true }], open: (id) => openRoom(id.slice(5)) });
    const box = h('div', { class: 'rooms' }, list.node), waits = button('invited', '', { class: 'bare', press: (e) => void open('invited', {}, { from: e.currentTarget as Element }) }),
      waiting = note(waits);
    const draw = (): void => {
      const rows = otherRooms(), n = invitations.get().length;
      box.hidden = rows.length === 0;
      list.draw(rows.map(({ room, hidden }) => ({ id: `room:${room.id}`, icon: 'chat', cells: [room.name, room.about || (hidden ? CHAT.privateRoom : CHAT.publicRoom), String(room.here)] })));
      waiting.hidden = n === 0;
      waits.textContent = CHAT.waits(n);
    };
    draw();
    void askRooms().catch(quiet);
    const talk = await talkIn(win, mainId(), { above: [waiting, box], acts: () => [button('new-room', CHAT.newRoom), button('invite', CHAT.invite)] });
    // The private rooms may have come while the talk was on its way.
    draw();
    return {
      ...talk, wants: ['online', 'board', MY_ROOMS, 'invited'],
      async refresh(word) { if (word === 'online') { await talk.refresh(word); if (reachable()) void askRooms().catch(quiet); } draw(); },
      chosen: () => (list.node.contains(document.activeElement) ? list.chosen() : talk.chosen()),
    };
  },
};
const room: Screen = {
  kind: 'room', title: CHAT.room, box: [190, 120, 560, 380],
  fill: (win) => talkIn(win, win.given['id'] ?? '', { about: true, acts: ({ hidden, mine }) => [button('invite', CHAT.invite), hidden && !mine ? button('leave-room', CHAT.leave) : null,
    mine ? button('delete', CHAT.remove) : null] }),
};

const newRoom: Screen = {
  kind: 'new-room', title: NEW.title, box: [250, 190, 400, 250], fixed: true,
  fill(win) {
    let busy = false, once = newId();
    async function create(): Promise<void> {
      const typed = values(win.body), name = String(typed['name'] ?? '').trim(), about = String(typed['about'] ?? '').trim();
      wrong(win.body, 'name', name ? '' : NEW.empty);
      if (!name || busy) return;
      busy = go.disabled = true;
      win.status('');
      try {
        const made = await call('POST /api/rooms', {}, { name, hidden: typed['hidden'] === true, ...(about ? { about } : {}) }, { once, signal: win.signal });
        void askRooms().catch(quiet);
        await guard.close();
        openRoom(made.id);
      } catch (e) {
        // What comes next is another request. A lost answer keeps its id, so the room is made once.
        if (troubleOf(e)?.kind === 'refused') once = newId();
        if (['taken', 'letters', 'short', 'kept', 'empty'].includes(whyOf(e))) wrong(win.body, 'name', wordsFor(e, { empty: NEW.empty }));
        else tellTrouble(win, e, { slow: NEW.slow, WAIT: NEW.slow });
      } finally { busy = go.disabled = false; }
    }
    const go = button('create', NEW.create, { main: true, press: () => void create() });
    win.body.append(form(field('name', NEW.name, '', { max: 60, required: true }), field('about', NEW.about, '', { max: 200, hint: NEW.aboutHint }), check('hidden', NEW.hidden),
      bar(button('close', NEW.cancel), go)));
    const guard = unsaved(win);
    return { leaving: guard.leaving, focus: () => win.body.querySelector<HTMLInputElement>('[name=name]')?.focus() };
  },
};

// ── Who is online, and who to invite ──
const FRESH = 'new';
const invite: Screen = {
  kind: 'invite', title: PEOPLE.title, box: [270, 191, 404, 300], passing: true,
  async fill(win) {
    const { signal } = win, asked = win.given['room'] ?? FRESH, wanted = win.given['person'], sent = new Map<string, string>(), same = inviteId(newId);
    let people: readonly Listed[] = [], inside = new Set<string>(), busy = false;
    const rooms = (): Option[] => {
      const all = new Map<string, string>([...openRooms().map((id) => [id, knownRoom(id)?.name ?? CHAT.room] as const), ...otherRooms().map(({ room: r }) => [r.id, r.name] as const)]);
      if (asked !== FRESH && !all.has(asked)) all.set(asked, knownRoom(asked)?.name ?? CHAT.room);
      const main = mainRoom();
      if (main) all.set(main.id, main.name);
      return [...[...all].map(([id, name]) => [id, name] as const), [FRESH, PEOPLE.fresh]];
    };
    const list = rowList({ label: PEOPLE.list, signal, many: true, picks: true, empty: PEOPLE.empty, columns: [{ key: 'name', label: PEOPLE.columns.name, plain: true },
      { key: 'state', label: PEOPLE.columns.state, plain: true }], open: () => void go() });
    const to = choice('room', PEOPLE.to, rooms(), asked), toRoom = to.querySelector('select')!;
    const inviteNow = button('send-invitation', PEOPLE.invite, { main: true, press: () => void go() });
    const stateOf = ({ id }: Listed): string => (id && inside.has(id) ? PEOPLE.inRoom : (id && sent.get(id)) || PEOPLE.available);
    const draw = (): void => list.draw(people.map((p) => ({ id: `person:${p.id}`, cells: [p.name, stateOf(p)] })));
    async function look(): Promise<void> {
      const id = toRoom.value;
      const [{ rows }, there] = await Promise.all([call('GET /api/people/online', {}, undefined, { signal }), id === FRESH ? null : call('GET /api/rooms/:id', { id }, {}, { signal })]);
      if (toRoom.value !== id) return;
      people = rows.filter((p) => p.id !== null && p.id !== me()?.id && p.chat);
      inside = new Set((there?.here ?? []).map((p) => p.id ?? ''));
      draw();
    }
    const again = async (): Promise<void> => { try { await look(); if (!busy) win.status(''); } catch (e) { tellTrouble(win, e, { NOT_FOUND: CHAT.none }); } };
    async function go(): Promise<void> {
      const chosen = list.chosen().map((item) => item.slice(7)), nums = chosen.filter((n) => !inside.has(n));
      if (busy) return;
      if (!nums.length) { win.status(chosen.length ? PEOPLE.already : PEOPLE.choose); return; }
      busy = inviteNow.disabled = true;
      let done = 0, failed: unknown = null, made = '';
      try {
        if (toRoom.value === FRESH) {
          const names = people.filter((p) => p.id !== null && nums.includes(p.id)).map((p) => p.name.split(' ')[0]), view = await call('POST /api/rooms', {},
            { name: [me()?.name.split(' ')[0], ...names].join(', ').slice(0, 60), hidden: true, invite: nums }, { signal, once: same.of(nums) });
          made = view.id;
          done = nums.length;
        } else for (const num of nums) {
          try { await call('POST /api/rooms/:id/invite', { id: toRoom.value }, { person: num }, { signal }); sent.set(num, PEOPLE.invited); done++; } catch (e) {
            if (!['closed', 'who'].includes(whyOf(e))) throw e;
            sent.set(num, PEOPLE.refused);
            failed = e;
          }
        }
      } catch (e) {
        failed = e;
        if (troubleOf(e)?.kind === 'refused') same.refused();
        if (!['closed', 'who'].includes(whyOf(e))) { draw(); tellTrouble(win, e, { NOT_FOUND: CHAT.none }); return; }
      } finally { busy = inviteNow.disabled = false; }
      if (signal.aborted) return;
      if (made) { say(PEOPLE.sent(done)); void askRooms().catch(quiet); await win.close(); openRoom(made); return; }
      draw();
      win.status([done ? PEOPLE.sent(done) : '', failed ? (toRoom.value === FRESH ? PEOPLE.refusedNew : PEOPLE.some) : ''].filter(Boolean).join(' '));
    }
    on(toRoom, 'change', () => { sent.clear(); void again(); }, signal);
    const box = h('div', { class: 'rooms grow' }, list.node), body = form(to, box, bar(button('look-again', PEOPLE.again, { press: () => void again() }), button('close', PEOPLE.close),
      inviteNow));
    body.classList.add('tall');
    win.body.append(body);
    await again();
    if (wanted) list.choose([`person:${wanted}`]);
    return { wants: ['online'], refresh: () => (reachable() ? again() : undefined), chosen: () => list.chosen(), focus: () => list.focus() };
  },
};

// ── An invitation that came ──
let onScreen: Invitation | null = null;
function drawInvitation(win: Win): void {
  const all = invitations.get(), one = all[0] ?? null, others = all.length > 1 ? ` ${INVITED.more(all.length - 1)}` : '';
  // The same one stays as it is, so its buttons keep the focus.
  if (one && onScreen?.id === one.id && win.body.childElementCount) { win.body.querySelector('[data-more]')?.replaceChildren(others); return; }
  onScreen = one;
  if (!one) { win.body.replaceChildren(form(note(INVITED.none), bar(button('close', PEOPLE.close, { main: true })))); return; }
  win.body.replaceChildren(form(h('p', {}, person(one.from), INVITED.text), h('p', {}, h('b', {}, one.name)), note(INVITED.quiet, h('span', { 'data-more': '' }, others)),
    bar(button('close', INVITED.later),
    button('decline', INVITED.decline), button('accept', INVITED.accept, { main: true }))));
}
const invited: Screen = {
  kind: 'invited', title: INVITED.title, box: [300, 200, 380, 256], fixed: true, passing: true,
  async fill(win): Promise<Drawn> {
    onScreen = null;
    if (!invitations.get().length) await askInvitations().catch(quiet);
    drawInvitation(win);
    return { wants: [MY_ROOMS], refresh: () => drawInvitation(win), focus: () => win.body.querySelector<HTMLElement>('button.default')?.focus() };
  },
};
let answering = false;
async function answer(win: Win, yes: boolean): Promise<void> {
  const one = onScreen;
  if (!one || answering) return;
  answering = true;
  const buttons = [...win.body.querySelectorAll<HTMLButtonElement>('[data-go=accept],[data-go=decline]')];
  for (const b of buttons) b.disabled = true;
  try {
    let to: string | null = null, ended = false;
    try { ({ room: to } = await call('POST /api/invitations/:id', { id: one.id }, { yes })); ended = yes && !to; } catch (e) {
      // It was answered on another screen, or the room is over.
      if (!['NOT_FOUND', 'CHANGED'].includes(troubleOf(e)?.code ?? '')) throw e;
      ended = true;
    }
    forgetShown(one.id);
    invitations.set(invitations.get().filter((i) => i.id !== one.id));
    if (ended) say(INVITED.ended);
    if (ended && !invitations.get().length) { onScreen = null; win.body.replaceChildren(form(note(INVITED.ended), bar(button('close', PEOPLE.close, { main: true })))); return; }
    if (invitations.get().length) drawInvitation(win); else await win.close();
    if (to) { void askRooms().catch(quiet); openRoom(to); }
  } catch (e) { tellTrouble(win, e); } finally { answering = false; for (const b of buttons) b.disabled = false; }
}

// ── The commands ──
const chosenOf = (at: Place, kind: string): string | undefined => at.chosen.find((c) => c.startsWith(`${kind}:`))?.slice(kind.length + 1);
/** The room that the person chose, or the one of their window. */
const roomAt = (at: Place): string | undefined => chosenOf(at, 'room') ?? roomOf(at.kind, at.given);
const closeRoom = async (id: string): Promise<void> => { for (const w of windows()) if (w.kind === 'room' && w.given['id'] === id) await w.close(); };
async function endRoom(at: Place, id: string, removes: boolean): Promise<void> {
  const name = knownRoom(id)?.name ?? otherRooms().find((r) => r.room.id === id)?.room.name ?? CHAT.room;
  const said = removes ? await ask({ title: CHAT.removeTitle, text: CHAT.removeText(name), choices: [['yes', CHAT.removeYes], ['no', CHAT.keep]], danger: 'yes' })
    : await ask({ title: CHAT.leaveTitle, text: CHAT.leaveText(name), choices: [['yes', CHAT.leaveYes], ['no', CHAT.stay]], danger: 'yes' });
  if (said !== 'yes') return;
  try {
    await (removes ? call('DELETE /api/rooms/:id', { id }) : call('POST /api/rooms/:id/leave', { id }));
    forgetRoom(id);
    await closeRoom(id);
    void askRooms().catch(quiet);
  } catch (e) { if (at.win) tellTrouble(at.win, e, { NOT_FOUND: CHAT.none }); else throw e; }
}
const isPrivate = (id: string | undefined): boolean => Boolean(id) && (knownRoom(id)?.hidden ?? otherRooms().some((r) => r.room.id === id && r.hidden));

const commands: readonly Command[] = [
  { name: 'open', can: (at) => chosenOf(at, 'room') !== undefined, run: (at) => openRoom(chosenOf(at, 'room')!, at.from) },
  { name: 'new-room', can: () => member() && reachable(), run: (at) => void open('new-room', {}, { from: at.from }) },
  { name: 'invite', can: (at) => member() && reachable() && (roomAt(at) !== undefined || chosenOf(at, 'person') !== undefined), run: (at) => {
    const who = chosenOf(at, 'person'), to = roomAt(at);
    void open('invite', { ...(to ? { room: to } : {}), ...(who && who !== me()?.id ? { person: who } : {}) }, { from: at.from });
  } },
  { name: 'accept', can: (at) => at.kind === 'invited' && onScreen !== null, run: (at) => answer(at.win!, true) },
  { name: 'decline', can: (at) => at.kind === 'invited' && onScreen !== null, run: (at) => answer(at.win!, false) },
  { name: 'leave-room', can: (at) => reachable() && isPrivate(roomAt(at)), run: (at) => endRoom(at, roomAt(at)!, false) },
  { name: 'delete', can: (at) => reachable() && ['room', 'chat'].includes(at.kind) && knownRoom(roomAt(at))?.mine === true, run: (at) => endRoom(at, roomAt(at)!, true) },
  { name: 'report', can: (at) => chosenOf(at, 'line') !== undefined && !at.win?.body.querySelector('.line.selected.mine'), run: (at) => {
    const [to = '', line = ''] = chosenOf(at, 'line')!.split(':'), name = at.win?.body.querySelector('.line.selected .byline')?.textContent ?? '';
    void open('report', { kind: 'line', room: to, line, name }, { from: at.from });
  } },
];

export const part: Part = { screens: [chat, room, newRoom, invite, invited], commands };
