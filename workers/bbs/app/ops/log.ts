// follows: simple, need
// What every operator did, with the reason, and the notice to everybody.
import type { TrailRow } from '../../src/shapes/ops';
import { call, newId } from '../kit/api';
import { tellTrouble, unsaved } from '../kit/ask';
import { bands, bar, button, check, field, form, panelhead, table, values, wrong } from '../kit/controls';
import { h, say } from '../kit/dom';
import { sent } from '../kit/sayings';
import { hello } from '../kit/store';
import type { Screen } from '../kit/types';
import { full } from '../kit/words';
import { firstNew, joined, sameAct } from './rules';
import { empty, filled, forgives, land, pairs, rest } from './view';
import { LOG, NOTICE as N } from './words';

const keyOf = (r: TrailRow): string => `${r.at} ${r.who} ${r.act} ${r.on} ${r.why}`;
const begins = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
const lineOf = (r: TrailRow) => [h('time', { datetime: new Date(r.at).toISOString(),  }, full(r.at)), r.who,
  [h('b', {}, begins(sent(r.act))), r.on ? ` · ${r.on}` : null, h('p', {}, sent(r.why))]];

export const log: Screen = {
  kind: 'log', box: [170, 60, 640, 480], title: LOG.title, who: 'staff',
  async fill(win) {
    let rows: readonly TrailRow[] = [], next: string | null = null;
    const read = (from?: string) => call('GET /api/ops/log', {}, from ? { next: from } : {}, { signal: win.signal });
    function draw(): void {
      const top = win.body.scrollTop;
      bands(win, { summary: [LOG.order] });
      win.body.replaceChildren(...(rows.length ? [table(LOG.label, [LOG.at, LOG.who, LOG.what], rows.map(lineOf)),
        ...(next === null ? [] : [rest(LOG.more, () => { void more(); })])] : [empty('log', 'log')]));
      win.body.scrollTop = top;
    }
    async function more(): Promise<void> {
      if (next === null) return;
      try {
        const got = await read(next), first = firstNew(rows, got.rows, keyOf);
        rows = joined(rows, got.rows, keyOf); next = got.next;
        draw();
        if (first) land(win.body.querySelectorAll<HTMLElement>('tr:has(td)')[rows.findIndex((r) => keyOf(r) === first)]);
      } catch (e) { tellTrouble(win, e); }
    }
    await filled(win, win.body, () => read(), (got) => { ({ rows, next } = got); draw(); });
    return {
      wants: ['report', 'notice', 'board'],
      async refresh() {
        try {
          const got = await read(), had = new Set(rows.map(keyOf));
          if (!rows.length) next = got.next;
          rows = [...got.rows.filter((r) => !had.has(keyOf(r))), ...rows];
          draw();
        } catch (e) { tellTrouble(win, e); }
      },
    };
  },
};

export const notice: Screen = {
  kind: 'notice', box: [240, 130, 480, 340], title: N.title, who: 'staff', fixed: true,
  fill(win) {
    const actOf = sameAct(newId);
    let sending = false;
    const send = button('send-notice', N.send, { main: true, press: () => { void go(); } });
    // The board takes its notice down when an empty one comes. The act shows while there is one.
    const up = hello.get()?.board.notice ?? null, off = up ? button('notice-down', N.down, { press: () => { void leave(''); } }) : null;
    const inside = form(panelhead('broadcast', N.title, N.now), up ? pairs([N.up, up.text]) : null,
      field('text', N.text, '', { max: 300, required: true }), check('mail', N.mail), bar(button('close', N.cancel), off, send));
    async function go(): Promise<void> {
      const text = String(values(inside)['text']).trim();
      wrong(inside, 'text', text ? '' : N.need);
      if (text) await leave(text);
    }
    async function leave(text: string): Promise<void> {
      if (sending) return;
      const what = { text, mail: text !== '' && values(inside)['mail'] === true };
      sending = send.disabled = true;
      win.status(text ? N.sending : N.taking);
      try {
        await call('POST /api/ops/notices', {}, what, { signal: win.signal, once: actOf(what) });
        await typed.close();
        say(text ? N.done : N.gone);
      } catch (e) { tellTrouble(win, e); } finally { sending = send.disabled = false; }
    }
    forgives(inside, win.signal);
    win.body.replaceChildren(inside);
    const typed = unsaved(win, N.unsent);
    return { leaving: typed.leaving, focus: () => inside.querySelector<HTMLInputElement>('[name=text]')?.focus() };
  },
};
