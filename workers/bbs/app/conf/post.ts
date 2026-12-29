// follows: simple, door
// One message of a conference, read as a letter is. What waits, what was refused and what was removed say so in words.
import type { Post } from '../../src/shapes/conf';
import { troubleOf, wordsFor } from '../kit/api';
import { bands, button } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { titleOf } from '../kit/sayings';
import { blocked, hello, markRead } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { when } from '../kit/words';
import { commands, openConference } from './acts';
import { askPost, askView, calm, decided, learnPost, nameOfConference, rowOf, setTools, viewOf, whoAt } from './known';
import { letterOf } from './letter';
import { opens } from './order';
import { LIST, POST } from './words';

const TOOLS = 'reply compose next flag history directory';

async function fill(win: Win): Promise<Drawn> {
  const id = win.given['id'] ?? '', n = Number(win.given['n']), { signal } = win, known = rowOf(id, n);
  let drawn = '', unfolded = false, post: Post | null = null;
  const tools = (): void => setTools(win, commands, { win, kind: 'post', given: win.given, chosen: [], from: null });

  const bodyFor = (one: Post): Kid => letterOf(id, one, { unfolded, unfold: () => { unfolded = true; draw(); win.frame.focus({ preventScroll: true }); } });
  function draw(): void {
    if (!post) return;
    // The same words again change nothing: what a person selected or scrolled stays.
    const now = JSON.stringify([post, viewOf(id)?.can, unfolded, nameOfConference(id)]);
    if (now !== drawn) {
      const held = win.body.contains(document.activeElement);
      drawn = now;
      const inside = h('div', {}, bodyFor(post));
      win.body.replaceChildren(...inside.childNodes);
      win.title(post.state === 'removed' && !post.subject ? POST.removed : titleOf(post) || LIST.untitled);
      bands(win, { summary: [when(post.at), hello.get()?.board.name ?? ''], bottom: '', brief: when(post.at) });
      if (held) win.frame.focus({ preventScroll: true });
    }
    tools();
  }
  function fault(e: unknown): void {
    post = null; drawn = '';
    win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e, { NOT_FOUND: POST.missing, CLOSED: POST.missing })),
      troubleOf(e)?.kind === 'refused' ? button('open-conference', POST.openConference, { press: (at) => void openConference(id, at.currentTarget as Element) }) : button('retry', LIST.again,
        { press: () => void load() })));
    tools();
  }
  async function load(view = !viewOf(id)): Promise<void> {
    try {
      const [got] = await Promise.all([askPost(id, n, signal), view ? askView(id, signal) : null]);
      post = got;
      draw();
    } catch (e) { if (!signal.aborted) { if (post && troubleOf(e)?.kind !== 'refused') win.status(wordsFor(e)); else fault(e); } if (!troubleOf(e) && !signal.aborted) throw e; }
  }

  bands(win, { tools: TOOLS, summary: [known ? when(known.at) : '', hello.get()?.board.name ?? ''], bottom: '', brief: known ? when(known.at) : '' });
  blocked.watch(() => { if (post) void load(); }, signal);
  decided.watch((act) => { if (post && act?.conference === id && act.n === n) { post = learnPost(id, { ...post, ...act.how }); draw(); } }, signal);
  await load();
  // It is read once it is on the screen. Marked unread afterwards, it stays so.
  const shown = post as Post | null;
  if (shown && opens(shown, whoAt(id))) markRead(id, n);
  return {
    wants: [`conf:${id}`, `rights:${id}`, 'board'],
    async refresh(heard) { if (heard === 'board') { draw(); return; }
      if (heard === `conf:${id}`) await calm(id, signal);
      if (!signal.aborted) await load(heard === `rights:${id}`);
    },
  };
}
export const postScreen: Screen = { kind: 'post', box: [208, 188, 665, 426], title: (given) => rowOf(given['id'] ?? '', Number(given['n']))?.subject || LIST.message, who: 'anybody', fill };
