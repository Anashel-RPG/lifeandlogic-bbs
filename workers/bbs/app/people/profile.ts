// follows: need, simple
// My Profile: the name, the place, a few words and a picture. Nothing changes before Save, and a refusal leaves what is typed.
import type { Profile } from '../../src/shapes/desk';
import { arrived as cameIn } from '../files/arrive';
import { begin, goingOf, stop } from '../files/uploads';
import { call, newId, reachable, troubleOf, whyOf, wordsFor } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { area, bar, button, field, form, panelhead, values, wrong } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { askDesk, askHello, hello, quiet, tell } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { noAnswer } from './again';
import { opening } from './opening';
import { portrait } from './person';
import { PROFILE as W } from './words';

const PICTURES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'], OF_NAME = new Set(['taken', 'letters', 'short', 'kept', 'empty']);

/** The name of this member stands in several windows. When it changes, each one says the new name at once, with nothing asked again. */
let called = '';
hello.watch((now) => {
  const name = now?.me?.name ?? '';
  if (called && name && name !== called) for (const node of document.querySelectorAll('[data-member],.summary>span')) if (node.textContent === called) node.textContent = name;
  called = name;
}, new AbortController().signal);

/** The form of `num`, over what the board has. */
function drawForm(win: Win, num: string, was: Profile): Drawn {
  const { signal } = win, board = hello.get()?.board.name ?? '';
  // `undefined`: the picture stays. `null`: it goes. Else the number of the file that takes its place.
  let picture: string | null | undefined, shown = '', saving = false, over = false, once = newId(), tried = '';
  const face = h('div', { class: 'facts' }), input = h('input', { type: 'file', name: 'file', accept: PICTURES.join(',') });
  const take = button('remove-picture', W.take, { press: () => { drop(); picture = null; draw(null); win.status(W.removed); input.focus(); } });
  const main = button('save-profile', W.save, { main: true, press: () => void save() }), cancel = button('close', W.cancel, { press: () => { over = true; drop(); void win.close(); } });
  const picker = h('div', { class: 'bar start' }, face, h('label', { class: 'file-action' }, W.choose, input), take);
  const whole = form(panelhead('profile', W.title, W.member(board)), field('name', W.name, was.name, { max: 32, required: true, auto: 'nickname' }), field('location', W.location, was.location,
    { max: 56 }),
    area('about', W.about, was.about, { max: 300 }), picker, bar(cancel, main));

  function draw(path: string | null): void { face.replaceChildren(portrait(path, W.mine)); take.hidden = path === null; }
  /** The picture that was chosen here and not saved: nothing holds it any more. */
  function drop(): void { if (typeof picture === 'string') stop(picture); if (shown) URL.revokeObjectURL(shown); picture = undefined; shown = ''; }
  const typed = (): { name: string; location: string; about: string } => { const all = values(whole); return { name: String(all['name']), location: String(all['location']),
    about: String(all['about']) }; };
  const changed = (): boolean => { const now = typed(); return picture !== undefined || now.name !== was.name || now.location !== was.location || now.about !== was.about; };

  on(input, 'change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!PICTURES.includes(file.type)) { win.status(W.type); say(W.type); return; }
    drop();
    picture = begin(file);
    shown = URL.createObjectURL(file);
    draw(shown);
    win.status('');
  }, signal);

  /** Waits until the picture has arrived. A refusal is said, and the picture of before comes back. */
  async function arrived(): Promise<boolean> {
    if (typeof picture !== 'string') return true;
    const id = picture;
    if (goingOf(id)?.state !== 'ready') win.status(W.sending);
    const now = await cameIn(id, signal);
    if (signal.aborted || picture !== id) return false;
    if (now?.state === 'ready') return true;
    drop();
    draw(was.picture?.path ?? null);
    win.status(now?.why || W.lost);
    return false;
  }

  async function save(): Promise<void> {
    if (saving) return;
    wrong(whole, 'name', '');
    if (!typed().name.trim()) { wrong(whole, 'name', W.empty); return; }
    if (!changed()) { over = true; void win.close(); return; }
    saving = main.disabled = true;
    try {
      if (!(await arrived())) return;
      const change = { ...typed(), ...(picture === undefined ? {} : { picture }) }, print = JSON.stringify(change);
      // The same words sent again are the same act. Other words are another one.
      if (print !== tried) { once = newId(); tried = print; }
      win.status(W.saving);
      await call('PUT /api/people/me', {}, change, { once });
    } catch (e) {
      if (signal.aborted) return;
      if (troubleOf(e)?.kind === 'refused') tried = '';
      win.status('');
      if (OF_NAME.has(whyOf(e))) wrong(whole, 'name', wordsFor(e)); else tellTrouble(win, e);
      return;
    } finally { saving = main.disabled = false; }
    over = true;
    say(W.saved);
    await Promise.all([askHello(), askDesk()].map((one) => one.catch(quiet)));
    for (const word of ['desk', 'online', `person:${num}`]) tell(word);
    await win.close();
  }

  draw(was.picture?.path ?? null);
  win.body.append(whole);
  signal.addEventListener('abort', () => { if (shown) URL.revokeObjectURL(shown); }, { once: true });
  return {
    focus: () => whole.querySelector<HTMLElement>('[name=name]')?.focus(),
    async leaving() {
      if (over || !changed()) return true;
      if ((await ask({ title: W.unsaved, text: W.unsavedText, choices: [['discard', W.discard], ['stay', W.keep]], danger: 'discard' })) !== 'discard') return false;
      drop();
      return true;
    },
  };
}

export const profile: Screen = {
  kind: 'profile', title: W.title, box: [232, 112, 510, 425],
  async fill(win) {
    const { signal } = win, who = hello.get()?.me, inside = (): boolean => win.body.contains(document.activeElement);
    if (!who) return;
    const first = opening<Profile>({
      signal, ask: () => call('GET /api/people/:id', { id: who.id }, undefined, { signal }),
      draw(was) { const held = inside(); win.body.replaceChildren(); Object.assign(drawn, drawForm(win, who.id, was)); if (held) drawn.focus?.(); },
      sorry: (e) => noAnswer(win, e, () => void first.load()),
    });
    // The shell keeps this one object, so a form that opens late gives it its question and its focus.
    const drawn: Drawn = { wants: ['online'], refresh: (word) => first.heard(word, reachable()) };
    await first.load();
    return drawn;
  },
};
