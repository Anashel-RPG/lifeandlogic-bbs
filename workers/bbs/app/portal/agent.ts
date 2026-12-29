// follows: simple, vault
// The window where a member connects an agent, sees that it is connected and ends that, and the one that a person sees for a moment on the way back from the portal.
import type { AgentBack, Marked } from '../../src/shapes/agent';
import { call, troubleOf, wordsFor } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bar, button } from '../kit/controls';
import { h, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { open } from '../kit/port';
import { me, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { day } from '../kit/words';
import { arrives, takeCode } from './came';
import { AGENT, WHY } from './words';

const waiting = (words: string): HTMLElement => h('div', { class: 'busy', role: 'status' }, h('i', {}, h('b')), h('span', {}, words));

async function fill(win: Win): Promise<Drawn> {
  const { id = '', folder = '', file = '', mark = '' } = win.given, { signal } = win;
  let since: number | null = null;
  function connect(): void {
    const go = button('steam', AGENT.go, { main: true, press: () => void leave() });
    async function leave(): Promise<void> {
      go.disabled = true;
      win.status(AGENT.leaving);
      try {
        const { to } = await call('POST /api/agent/connect', {}, { id, folder, file, ...(mark && { mark: mark as Marked }) }, { signal });
        // A page that stays, as in the practice place, hears its own address change.
        window.addEventListener('hashchange', () => void win.close(), { signal, once: true });
        location.assign(to);
      } catch (e) { go.disabled = false; tellTrouble(win, e, WHY); }
    }
    win.title(AGENT.connect);
    win.body.replaceChildren(h('div', { class: 'form' }, h('div', { class: 'link-words' }, glyph('connection'), h('div', {}, h('p', {}, h('b', {}, AGENT.head)), h('p', {}, AGENT.steam),
      h('p', {}, AGENT.here, h('b', {}, me()?.name ?? '')), h('p', {}, h('small', {}, AGENT.keeps)))), bar(button('close', AGENT.cancel), go)));
    go.focus({ preventScroll: true });
  }
  function connected(at: number): void {
    const end = button('disconnect-agent', AGENT.end, { press: () => void leave() });
    async function leave(): Promise<void> {
      end.disabled = true;
      win.status(AGENT.ending);
      try { await call('POST /api/agent/disconnect', {}, undefined, { signal }); } catch (e) { end.disabled = false; tellTrouble(win, e, WHY); return; }
      say(AGENT.ended);
      tell('agent');
      await win.close();
    }
    win.title(AGENT.title);
    win.body.replaceChildren(h('div', { class: 'form' }, h('div', { class: 'link-words' }, glyph('connection'), h('div', {}, h('p', {}, h('b', {}, AGENT.since(day(at)))), h('p', {}, AGENT.here,
      h('b', {}, me()?.name ?? '')), h('p', {}, AGENT.stays))), bar(end, button('close', AGENT.close, { main: true }))));
    win.body.querySelector<HTMLElement>('.default')?.focus({ preventScroll: true });
  }
  async function load(): Promise<void> {
    win.body.replaceChildren(waiting(AGENT.reading));
    try { ({ since } = await call('GET /api/agent', {}, undefined, { signal })); } catch (e) {
      if (!troubleOf(e)) throw e;
      if (signal.aborted) return;
      win.body.replaceChildren(h('div', { class: 'form' }, h('p', {}, wordsFor(e, WHY)), bar(button('close', AGENT.close), button('again', AGENT.again, { main: true, press: () => void load() }))));
      return;
    }
    if (since === null) connect(); else connected(since);
  }
  await load();
  return {};
}
/** Without a BBS in it, there is no folder to come back to: this window opens from a folder. */
export const agent: Screen = { kind: 'agent', box: [230, 130, 452, 268], title: AGENT.title, fixed: true, modal: true, passing: true, fill };

/** Asks for the key with the code of the address, then opens the folder again at the file that the person left. */
async function finish(win: Win): Promise<Drawn> {
  const code = takeCode(), { signal } = win;
  const tellIt = (words: string, again?: () => void): void => { win.body.replaceChildren(h('div', { class: 'form' }, h('p', { role: 'alert' }, words), bar(...(again ? [button('close',
    AGENT.close), button('again', AGENT.again,
    { main: true, press: again })] : [button('close', AGENT.close, { main: true })])))); win.body.querySelector<HTMLElement>('.default')?.focus({ preventScroll: true }); };
  async function ask(): Promise<void> {
    win.body.replaceChildren(waiting(AGENT.coming));
    let came: AgentBack;
    try { came = await call('POST /api/agent/finish', {}, { code }, { signal }); } catch (e) {
      const trouble = troubleOf(e);
      if (!trouble) throw e;
      if (signal.aborted) return;
      // A silence keeps the code good for a moment. Any other answer ends it.
      if (trouble.code === 'TRY_AGAIN' || !trouble.status) tellIt(trouble.code === 'TRY_AGAIN' ? AGENT.silent : wordsFor(e, WHY), () => void ask()); else tellIt(trouble.code === 'WAIT'
        ? wordsFor(e, WHY) : AGENT.late);
      return;
    }
    const { back, cast, since } = came;
    say(since === null ? AGENT.stopped : AGENT.came);
    if (back) {
      if (since !== null) arrives(back.id, back.folder, cast);
      await win.close();
      void open('home', { id: back.id, folder: back.folder, ...(back.file && { file: back.file }) });
      tell('agent');
    } else if (since === null) tellIt(code === 'no' ? AGENT.stopped : AGENT.late); else await win.close();
  }
  if (code) await ask(); else tellIt(AGENT.late);
  return {};
}
export const comingBack: Screen = { kind: 'agent-back', box: [250, 170, 400, 170], title: AGENT.title, fixed: true, modal: true, passing: true, fill: finish };
