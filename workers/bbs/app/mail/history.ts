// follows: simple
// What happened to a message, and when. A post has the same window.
import { call, troubleOf, wordsFor } from '../kit/api';
import { bands, button, table } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { sendMarks } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { full } from '../kit/words';
import { personName } from './envelope';
import { known } from './list';
import { results } from './folders';
import { ENVELOPE, HISTORY as W, MAIL, UNSEND } from './words';

async function fill(win: Win): Promise<Drawn> {
  const { id = '', n } = win.given, { signal } = win;
  const subjectOf = async (): Promise<string> => known.get(id)?.subject ?? (await (n ? call('GET /api/conferences/:id/posts/:n', { id, n }, undefined, { signal }) :
    call('GET /api/mail/:id', { id }, undefined, { signal }))).subject;
  async function load(): Promise<void> {
    try {
      // What this device read a moment ago is part of the history. The second call sends what was marked while the first one was on its way.
      if (n) { await sendMarks(); await sendMarks(); signal.throwIfAborted(); }
      const [{ rows }, subject] = await Promise.all([n ? call('GET /api/conferences/:id/posts/:n/history', { id, n }, undefined, { signal }) :
        call('GET /api/mail/:id/history', { id }, undefined, { signal }), subjectOf()]);
      bands(win, { summary: [subject || ENVELOPE.untitled] });
      const lines = rows.map(({ act, who, at, note }): readonly Kid[] => [note ? `${W.acts[act]} · ${note}` : W.acts[act], personName(who.id === 'board' ? null : who), full(at)]);
      const back = n ? undefined : results.get(id);
      win.body.replaceChildren(...(back ? [h('div', { class: 'banner', data: { kind: 'calm' } }, h('p', {}, UNSEND.result)),
        table(UNSEND.result, [UNSEND.person, UNSEND.what], back.map((r) => [r.who.name, UNSEND[r.result]]))] : []),
        rows.length ? table(W.title, [W.event, W.user, W.date], lines) : h('div', { class: 'empty' }, h('p', {}, W.none)));
    } catch (e) {
      if (signal.aborted || !troubleOf(e)) throw e;
      if (win.body.querySelector('table')) return;
      win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e, { NOT_FOUND: MAIL.gone })), button('retry', MAIL.again, { press: () => void load() })));
    }
  }
  await load();
  return { wants: n ? [`conf:${id}`] : ['mail'], refresh: load };
}
export const history: Screen = { kind: 'history', box: [248, 225, 558, 261], title: W.title, fill };
