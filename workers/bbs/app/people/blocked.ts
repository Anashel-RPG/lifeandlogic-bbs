// follows: need, simple
// The people that this member blocked, and the way to take a block back.
import type { Blocked } from '../../src/shapes/desk';
import { call } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bar, button, form, rowList } from '../kit/controls';
import { h } from '../kit/dom';
import type { Screen } from '../kit/types';
import { when } from '../kit/words';
import { nameSeen } from './person';
import { BLOCKED as W } from './words';

export const blocked: Screen = {
  kind: 'blocked', title: W.title, box: [262, 150, 420, 320],
  async fill(win) {
    const { signal } = win, take = button('unblock', W.unblock, { disabled: true });
    let rows: readonly Blocked[] = [], next: string | null = null;
    const list = rowList({
      label: W.list, signal, many: true, empty: W.none, columns: [{ key: 'name', label: W.name, plain: true }, { key: 'at', label: W.since, plain: true }],
      chose: (ids) => { take.disabled = ids.length === 0; }, more: () => void read(true),
    });
    async function read(more = false): Promise<void> {
      const from = more ? next : null; if (more && !from) return;
      try {
        const page = await call('GET /api/people/blocked', {}, from ? { next: from } : {}, { signal }), had = more ? rows : [];
        rows = [...had, ...page.rows.filter((p) => !had.some((one) => one.id === p.id))];
        next = page.next;
        for (const { id, name } of rows) if (id) nameSeen(id, name);
        list.draw(rows.map(({ id, name, at }) => ({ id: `person:${id}`, icon: 'user', cells: [name, when(at)] })));
      } catch (e) { tellTrouble(win, e); }
    }
    win.body.append(form(h('div', { class: 'rooms grow' }, list.node), bar(button('close', W.close), take)));
    await read();
    return { wants: ['desk', 'online'], refresh: () => read(), chosen: list.chosen, focus: list.focus };
  },
};
