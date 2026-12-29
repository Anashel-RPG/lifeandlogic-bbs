// follows: simple, quiet
// Settings: what the model has on its first page, then the look, and the other choices behind « More settings ». Nothing changes before Save.
import { ICON_SETS, LANG_NAMES, LANGS, LOOKS, type Lang } from '../../src/shapes/base';
import { tellTrouble, unsaved } from '../kit/ask';
import { button, check, choice, form, note, panelhead, values, type Option } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { changeSettings, hello, me, settings as now } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { loadAgain } from '../shell/news';
import { turns } from '../tongues';
import { changeOf, TEXT_SIZES } from './rules';
import { LOOK_NAMES, SAY, SET_NAMES } from './words';

/** The zones that this browser knows, and the one of the account when it is not among them. */
function zones(own: string): readonly Option[] {
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone, all = new Set(Intl.supportedValuesOf('timeZone'));
  if (own) all.add(own);
  return [['', here ? `${SAY.ownZone} (${here.replaceAll('_', ' ')})` : SAY.ownZone], ...[...all].sort().map((zone): Option => [zone, zone.replaceAll('_', ' ')])];
}
const start = (...kids: readonly HTMLElement[]): HTMLElement => h('div', { class: 'bar start' }, kids);

function fill(win: Win): Drawn {
  const was = now(), who = me(), board = hello.get()?.board.name ?? '';
  const icons = choice('icons', SAY.icons, ICON_SETS.map((set) => [set, SET_NAMES[set]] as const), was.icons);
  const look = choice('look', SAY.look, LOOKS.map((one) => [one, LOOK_NAMES[one]] as const), was.look);
  const language = choice('lang', SAY.lang, LANGS.map((one) => [one, LANG_NAMES[one]] as const), was.lang, SAY.langHint);
  const turn = (label: string, second: boolean): HTMLButtonElement =>
    button('more-settings', label, { press: () => { show(second); (second ? more[0] : icons)?.querySelector<HTMLElement>('select')?.focus(); } });
  const restore = button('restore-positions', SAY.restore);
  const first: readonly HTMLElement[] = who ? [
    panelhead('settings', SAY.boardSettings, `${board} · ${who.name}`), icons,
    check('remember', SAY.remember, was.remember), check('single', SAY.single, was.single), check('autoplay', SAY.autoplay, was.autoplay), check('ownLook', SAY.ownLook, was.ownLook),
    start(button('icons', SAY.deskIcons), restore, turn(SAY.more, true)), look,
  ] : [panelhead('settings', SAY.boardSettings, `${board} · ${SAY.thisDevice}`), icons, look, language, note(SAY.visitor), start(button('login', SAY.signIn), restore)];
  const online = check('online', SAY.online, was.online), chat = check('chat', SAY.chat, was.chat && was.online, !was.online);
  const more: readonly HTMLElement[] = who ? [
    language,
    choice('textSize', SAY.textSize, TEXT_SIZES.map((size) => [String(size), `${size}%`] as const), String(was.textSize)),
    choice('zone', SAY.zone, zones(was.zone), was.zone),
    check('sound', SAY.sound, was.sound), check('listed', SAY.listed, was.listed), online, chat,
    start(button('export', SAY.copyOf), button('leave', SAY.leave), turn(SAY.back, false)),
  ] : [];
  const main = button('save-settings', SAY.save, { main: true, press: () => void save() });
  const whole = form(first, more, h('div', { class: 'bar' }, button('close', SAY.cancel, { press: () => void typed.close() }), main));
  function show(second: boolean): void {
    for (const node of first) node.hidden = second;
    for (const node of more) node.hidden = !second;
    win.body.scrollTop = 0;
  }
  // Nobody can be invited while they do not show that they are here.
  on(online, 'change', () => {
    const box = chat.querySelector('input')!, yes = online.querySelector('input')!.checked;
    box.disabled = !yes;
    if (!yes) box.checked = false;
  }, win.signal);

  async function save(): Promise<void> {
    const change = changeOf(now(), values(whole));
    if (!Object.keys(change).length) { void typed.close(); return; }
    main.disabled = true;
    win.status(SAY.saving);
    try { await changeSettings(change); } catch (e) { tellTrouble(win, e, SAY.notSaved); return; } finally { main.disabled = false; }
    say(SAY.saved);
    await typed.close();
    // The windows speak one language at a time, so the page starts again, with the windows and the words that were in it.
    if (change.lang && turns(change.lang as Lang)) await loadAgain();
  }
  show(false);
  win.body.append(whole);
  const typed = unsaved(win, { text: SAY.unsaved });
  return { leaving: typed.leaving, focus: () => icons.querySelector('select')?.focus({ preventScroll: true }) };
}
export const settings: Screen = { kind: 'settings', box: [190, 112, 548, 419], title: SAY.settings, who: 'anybody', fill };
