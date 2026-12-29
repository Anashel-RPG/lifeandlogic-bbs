// follows: need, simple, quiet
// The choice of a name, once, at the first sign-in. Being listed and showing one's presence are off until the person says yes.
import { CARD, JOIN, joinError, RULES } from '../../src/words/join';
import { call, newId, troubleOf, whyOf } from '../kit/api';
import { bar, button, check, field, values, wrong } from '../kit/controls';
import { h } from '../kit/dom';
import { open, run } from '../kit/port';
import { me, settings } from '../kit/store';
import type { Screen } from '../kit/types';
import { boardName, enter, head, inAMinute, inBoth, lang, line, paper, says, type Line } from './card';
import { fieldOf, missing, NAME } from './rules';
import { mayLeave } from './stay';
import { CARD_MORE, JOIN_MORE } from './words';

/** The zone of this computer goes with the name. The settings change it later. */
const zoneHere = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
/** A box with a smaller sentence under its words. */
const box = (name: string, words: string, more: string | null, disabled = false): HTMLElement => check(name, h('span', {}, words, more ? h('small', {}, more) : null), false, disabled);

export const join: Screen = {
  kind: 'join', box: [190, 40, 580, 600], title: () => says(CARD.title, { board: boardName() }), who: 'anybody', fixed: true, passing: true,
  fill(win) {
    if (me()?.standing !== 'new') { queueMicrotask(() => void win.close().then(() => (me() ? undefined : open('login')))); return; }
    let mine: Line, going = false, once = newId(), tried = '';
    const calm = (): string => says(JOIN.nameHint, NAME);
    const why = (word: string): string => (word === 'name' ? says(JOIN_MORE.long, NAME) : joinError(word, lang.get(), { ...NAME, time: inAMinute() }));

    async function send(): Promise<void> {
      if (going) return;
      const typed = values(win.body), name = String(typed['name'] ?? '').trim(), yes = (box_: string): boolean => typed[box_] === true;
      const lacks = missing({ name, sixteen: yes('sixteen'), rules: yes('rules') });
      for (const one of ['name', 'sixteen', 'rules']) if (!lacks.some(([at]) => at === one)) wrong(win.body, one, '');
      // The first one is written last, so it has the focus.
      for (const [at, word] of [...lacks].reverse()) wrong(win.body, at, why(word));
      if (lacks.length) return;
      const input = { name, listed: yes('listed'), online: yes('online'), sixteen: true, rules: true, lang: lang.get(), zone: zoneHere() }, print = JSON.stringify(input);
      if (print !== tried) { once = newId(); tried = print; }
      going = true;
      mine.say(says(JOIN_MORE.entering), 'waiting', says(CARD_MORE.waiting));
      try {
        await call('POST /api/join', {}, input, { signal: win.signal, once, through: true });
        // The name is taken: a theme that does not arrive never holds the person here.
        const { look, icons } = settings();
        await call('PUT /api/desk/settings', {}, { look, icons }, { signal: win.signal }).catch(() => undefined);
        enter(`${location.pathname}${location.hash}`);
      } catch (e) {
        if (win.signal.aborted) return;
        const trouble = troubleOf(e), word = whyOf(e), at = fieldOf(word);
        if (trouble?.kind === 'refused') tried = '';
        mine.say(at ? '' : trouble?.kind === 'offline' ? why('offline') : trouble?.code === 'WAIT' ? why('slow') : trouble?.code === 'NOT_SENT' ? says(CARD_MORE.blocked) : why(word || 'else'),
          trouble?.kind === 'offline' ? 'offline' : '', says(CARD_MORE.offline));
        if (at) wrong(win.body, at, why(word));
        if (!trouble) throw e;
      } finally { going = false; }
    }

    inBoth(win, () => says(CARD.title, { board: boardName() }), () => {
      mine = line('');
      return [head('user', says(JOIN.title), boardName()),
        field('name', says(JOIN.name), '', { max: NAME.most, required: true, hint: `${says(JOIN.lead)} ${calm()}`, auto: 'nickname' }),
        h('fieldset', { class: 'choices group' }, h('legend', {}, says(JOIN.rulesTitle)), h('ul', { style: { margin: '0' } }, RULES.map((rule) => h('li', {}, says(rule)))),
          h('p', {}, paper('terms', JOIN.readTerms), ' · ', paper('privacy', JOIN.readPrivacy)),
          box('sixteen', says(JOIN.sixteen), says(JOIN.sixteenHint)), box('rules', says(JOIN.rules), null)),
        h('fieldset', { class: 'choices group' }, h('legend', {}, says(JOIN.choices)), box('listed', says(JOIN.listed), says(JOIN.listedHint)), box('online', says(JOIN.online), says(JOIN.onlineHint)),
          h('p', {}, says(JOIN.later))),
        mine.node,
        bar(button('leave-join', says(JOIN.leave), { press: () => void run('sign-out') }), button('enter', says(JOIN.enter), { main: true, press: () => void send() }))];
    });
    return {
      // The box of the title, Back and Escape leave nobody in front of an empty board.
      leaving: () => mayLeave() || (mine.say(says(JOIN_MORE.stay)), false),
      focus: () => win.body.querySelector<HTMLElement>('[name=name]')?.focus({ preventScroll: true }),
    };
  },
};
