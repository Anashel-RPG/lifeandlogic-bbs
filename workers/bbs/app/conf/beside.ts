// follows: simple, edge, need
// The preview beside the list: the chosen message, what it answers, and a place to write under it. One answer of the board holds the whole conversation.
import type { Above, Post } from '../../src/shapes/conf';
import { call, newId, troubleOf, wordsFor } from '../kit/api';
import { ask as question, tellBriefly } from '../kit/ask';
import { bar, button, check } from '../kit/controls';
import { h, on, type Kid } from '../kit/dom';
import { sendDraft } from '../kit/offline';
import { titleOf } from '../kit/sayings';
import { isBlocked, markRead } from '../kit/store';
import { bodyOf } from '../kit/text';
import type { Last, Win } from '../kit/types';
import { answerTitle, nameOf, when } from '../kit/words';
import { leftOf, refusalOf } from '../mail/compose';
import { personName } from '../mail/envelope';
import { BLANK, draftOf } from '../mail/pen';
import { askAbove, changed, learnPost, nameOfConference, rowOf, whoAt, whyShut } from './known';
import { letterOf } from './letter';
import { olderLine } from './lines';
import { answers, opens } from './order';
import { TALK } from './words';

const FIRST = 3, MORE = 10, NEAR = 860, KEPT = 300;
/** `pick`: chooses a message in the list, wherever it stands. */
interface Acts { pick(n: number): void; turned(): void }
export interface Beside {
  readonly node: HTMLElement; readonly toggle: HTMLElement;
  /** Null: no message is chosen, or several are. `delay`: the arrows pass over many rows. */
  show(n: number | null, delay?: number): void;
  /** False: the message is not shown here, or nobody can answer it. */
  reply(n: number): boolean;
  /** Asks for a message before it is chosen, so that it shows at once. */
  ahead(n: number): void;
  /** Something changed on the board: what is shown is asked for again. */
  again(): void;
  readonly visible: () => boolean;
  /** Something that is no message, in its place. False: the preview is not on the screen. */
  paper(node: HTMLElement): boolean;
  leaving(): Promise<boolean>;
  last(): Last;
}

export function beside(win: Win, id: string, list: HTMLElement, acts: Acts): Beside {
  const { signal } = win, toggle = check('preview', TALK.preview, true), box = toggle.querySelector('input')!;
  const pane = h('section', { class: 'scroll pane reading', 'aria-label': TALK.preview, tabindex: 0 });
  const edge = h('div', { class: 'splitter', role: 'separator', 'aria-label': TALK.width, tabindex: 0, 'aria-orientation': 'vertical', 'aria-valuemin': 280 });
  const node = h('div', { class: 'split correspondence' }, list, edge, pane);
  let width = 0, wanted = 0, turn = 0, timer = 0, choice: number | null = null, painted = '', era = 0;
  /** Its draft keeps its number, so a second press sends the same one. */
  interface Reply { words: string; draft: string; sending?: boolean }
  const kept = new Map<number, Above>(), asked = new Map<number, Promise<Above>>(), replies = new Map<number, Reply>(), unfolded = new Set<number>();

  function fetch(n: number): Promise<Above> {
    const have = kept.get(n), waits = asked.get(n), now = era;
    if (have) return Promise.resolve(have);
    if (waits) return waits;
    const answer = askAbove(id, n, signal).then((read) => {
      if (kept.size > KEPT) kept.clear();
      if (now === era && !read.part) kept.set(n, read);
      return read;
    }).finally(() => { if (asked.get(n) === answer) asked.delete(n); });
    asked.set(n, answer);
    return answer;
  }
  const quiet = (text: string): HTMLElement => h('div', { class: 'text' }, h('p', {}, text));

  // ── What the message answers ──
  const mayReply = (post: Post): boolean => answers(post, whoAt(id), 'conference');
  const replyTo = (post: Post): Kid => (mayReply(post) ? h('button', { type: 'button', class: 'bare reply-here', 'aria-label': TALK.replyTo(nameOf(post.from)) }, TALK.reply) : null);
  function step(post: Post): HTMLElement {
    const shut = post.state === 'folded' && isBlocked(post.from.id), files = post.attached.length;
    return h('div', { class: 'remark', data: { n: String(post.n) } },
      h('div', { class: 'remark-head' }, personName(post.from), h('button', { type: 'button', class: 'bare goto', 'aria-label': TALK.goTo(when(post.at)) }, when(post.at)), replyTo(post)),
      shut ? letterOf(id, post, { unfolded: false, unfold: () => acts.pick(post.n) }) : post.body ? bodyOf(post.body) : h('p', {}, titleOf(post)),
      files && !shut ? h('small', {}, TALK.files(files)) : null);
  }
  function conversation(read: Above): HTMLElement | null {
    if (!read.above.length) return null;
    const words = olderLine(''), line = h('button', { type: 'button', class: 'bare older-line' }, words), all = [...read.above];
    const part = h('div', { class: 'earlier', role: 'group', 'aria-label': TALK.before }, line);
    let shown = 0, { more } = read;
    async function add(count: number): Promise<void> {
      if (shown + count > all.length && more) { const far = await fetch(all.at(-1)!.n); all.push(...far.above); ({ more } = far); }
      line.before(...all.slice(shown, shown + count).map(step));
      shown = Math.min(shown + count, all.length);
      line.hidden = shown >= all.length && !more;
      line.querySelector('.words')!.textContent = TALK.more(more ? MORE : Math.min(MORE, all.length - shown));
    }
    on(line, 'click', (e) => { e.stopPropagation(); add(MORE).catch((error: unknown) => { if (!signal.aborted) win.status(wordsFor(error)); }); }, signal);
    void add(FIRST);
    return part;
  }

  // ── The message ──
  function paint(read: Above): void {
    const { post } = read, now = JSON.stringify([read, whoAt(id), unfolded.has(post.n)]);
    pane.removeAttribute('aria-busy');
    if (now === painted) return;
    const same = pane.dataset.n === String(post.n), top = same ? pane.scrollTop : 0, writes = same && pane.contains(document.activeElement);
    painted = now;
    pane.dataset.n = String(post.n);
    const place = same ? pane.querySelector<HTMLElement>('.answer-here') : null, under = place?.dataset.to;
    pane.replaceChildren(h('div', { class: 'letter' }, letterOf(id, post, { unfolded: unfolded.has(post.n), unfold: () => { unfolded.add(post.n); painted = ''; paint(read); }, short: { act: replyTo(post) } })),
      conversation(read) ?? '');
    if (under || replies.has(post.n)) reply(Number(under ?? post.n), writes);
    pane.scrollTop = top;
    // It is read once it is on the screen.
    if (opens(post, whoAt(id))) markRead(id, post.n);
  }
  function blank(text: string): void { painted = ''; delete pane.dataset.n; pane.removeAttribute('aria-busy'); pane.replaceChildren(quiet(text)); pane.scrollTop = 0; }
  async function read(n: number, mine: number): Promise<void> {
    const old = (): boolean => signal.aborted || mine !== turn;
    const slow = window.setTimeout(() => { if (!old() && pane.dataset.n !== String(n)) blank(TALK.reading); if (!old()) pane.setAttribute('aria-busy', 'true'); }, 400);
    try { const got = await fetch(n); if (!old()) paint(got); } catch (e) {
      if (old()) return;
      blank(wordsFor(e));
      if (!troubleOf(e)) throw e;
    } finally { clearTimeout(slow); }
  }
  function show(n: number | null, delay = 0): void {
    const mine = ++turn;
    choice = n;
    clearTimeout(timer);
    if (pane.hidden) return;
    if (n === null) { blank(TALK.choose); return; }
    // The board said already that it stays closed. Its reason is written here, and nothing is asked.
    const shut = whyShut({ conference: id, n }), row = rowOf(id, n);
    if (shut && !(row?.state === 'folded' && isBlocked(row.from.id))) { blank(shut); return; }
    const have = kept.get(n);
    if (have) paint(have); else if (delay) timer = window.setTimeout(() => void read(n, mine), delay); else void read(n, mine);
  }

  // ── A reply, written where the message is ──
  function reply(n: number, focus = true): boolean {
    const at = pane.querySelector<HTMLElement>(`.remark[data-n="${n}"]`), one = [...kept.values()].flatMap((read) => [read.post, ...read.above]).find((post) => post.n === n);
    if (pane.hidden || !one || !(at || pane.dataset.n === String(n)) || !mayReply(one)) return false;
    pane.querySelector('.answer-here')?.remove();
    const name = nameOf(one.from), words = h('textarea', { rows: 3, 'aria-label': TALK.yours(name) }), told = h('span', { class: 'grow', role: 'status' });
    const send = button('send-answer', TALK.send, { main: true, press: () => void go() }), cancel = button('cancel-answer', TALK.cancel, { press: () => close(true) });
    const place = h('div', { class: 'answer-here', data: { to: String(n) } }, h('b', {}, TALK.replyTo(name)), words, bar(told, cancel, send));
    const here = (): HTMLElement | null => pane.querySelector(`.answer-here[data-to="${n}"]`);
    const rest = (yes: boolean): void => { send.disabled = cancel.disabled = yes; words.readOnly = yes; };
    words.value = replies.get(n)?.words ?? '';
    rest(replies.get(n)?.sending ?? false);
    if (at) at.after(place); else pane.querySelector('.letter')!.after(place);
    function close(forget: boolean): void { if (forget) replies.delete(n); here()?.remove(); pane.focus({ preventScroll: true }); }
    async function go(): Promise<void> {
      const held = replies.get(n);
      if (!held || held.sending) { words.focus(); return; }
      held.sending = true; rest(true); told.textContent = '';
      const to = [{ kind: 'conference' as const, id, name: nameOfConference(id) }], body = words.value.trimEnd();
      try {
        const got = await sendDraft(draftOf({ id: held.draft, rev: 0, at: Date.now(), content: { ...BLANK, to, subject: answerTitle(one!.subject), body, parent: { kind: 'post', conference: id, n } } }));
        replies.delete(n);
        if (signal.aborted) return;
        close(true);
        tellBriefly(win, leftOf(got));
        changed(id);
      } catch (e) {
        held.sending = false;
        if (signal.aborted) return;
        // The message may have been drawn again meanwhile: the place that stands there now says what happened.
        if (here() !== place) reply(n, false);
        rest(false);
        const says = here()?.querySelector('[role=status]');
        if (says) says.textContent = refusalOf(e, to); else win.status(refusalOf(e, to));
        if (!troubleOf(e)) throw e;
      }
    }
    on(words, 'input', () => { if (words.value.trim()) replies.set(n, { words: words.value, draft: replies.get(n)?.draft ?? newId() }); else replies.delete(n); }, signal);
    on(words, 'keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void go(); } else if (e.key === 'Escape') close(!words.value.trim()); else return;
      e.stopPropagation();
    }, signal);
    if (focus) { words.focus({ preventScroll: true }); place.scrollIntoView({ block: 'nearest' }); }
    return true;
  }
  on(pane, 'click', (e) => {
    const at = e.target as Element, said = at.closest<HTMLElement>('.remark'), n = Number(said?.dataset.n ?? choice);
    if (at.closest('.reply-here')) { e.stopPropagation(); reply(n); } else if (said && !at.closest('a,.byline,[data-go]') && !getSelection()?.toString()) { e.stopPropagation(); acts.pick(n); }
  }, signal);

  // ── The width ──
  function sizeTo(value: number): void {
    const room = node.clientWidth - edge.offsetWidth;
    width = Math.round(Math.max(280, Math.min(room - 420, value)));
    node.style.setProperty('--split', `${room - width}px`);
    edge.setAttribute('aria-valuemax', String(room - 420)); edge.setAttribute('aria-valuenow', String(width));
  }
  function layout(): void {
    if (!node.clientWidth) return;
    toggle.hidden = node.clientWidth < NEAR;
    const hide = toggle.hidden || !box.checked, turned = hide !== pane.hidden;
    node.classList.toggle('single', hide);
    pane.hidden = edge.hidden = hide;
    if (!hide) sizeTo(wanted || node.clientWidth * .4);
    if (turned) { show(choice); acts.turned(); }
  }
  let origin = 0;
  on(edge, 'pointerdown', (e) => { if (!e.button) { edge.setPointerCapture(e.pointerId); origin = e.clientX + width; } }, signal);
  on(edge, 'pointermove', (e) => { if (edge.hasPointerCapture(e.pointerId)) { sizeTo(origin - e.clientX); wanted = width; } }, signal);
  on(edge, 'keydown', (e) => {
    const to = { ArrowLeft: width + 16, ArrowRight: width - 16, Home: 280, End: node.clientWidth }[e.key];
    if (to === undefined) return;
    e.preventDefault(); e.stopPropagation();
    sizeTo(to); wanted = width;
  }, signal);
  on(box, 'change', layout, signal);
  const watch = new ResizeObserver(layout);
  watch.observe(node);
  signal.addEventListener('abort', () => { watch.disconnect(); clearTimeout(timer); }, { once: true });
  pane.hidden = edge.hidden = true;
  node.classList.add('single');
  return {
    node, toggle, show, reply, ahead: (n) => { if (!pane.hidden && !whyShut({ conference: id, n })) void fetch(n).catch(() => undefined); },
    again() { era++; kept.clear(); asked.clear(); if (choice !== null && !pane.hidden) show(choice); },
    visible: () => !pane.hidden,
    paper(node) {
      if (pane.hidden) return false;
      turn++; choice = null; clearTimeout(timer);
      painted = ''; delete pane.dataset.n; pane.removeAttribute('aria-busy');
      pane.replaceChildren(node); pane.scrollTop = 0;
      return true;
    },
    leaving: async () => !replies.size || await question({ title: TALK.unsent, text: TALK.unsentText, choices: [['leave', TALK.leave], ['stay', TALK.stay]], danger: 'leave' }) === 'leave',
    last: () => (replies.size ? 'lost' : ''),
  };
}
