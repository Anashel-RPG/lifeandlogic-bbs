// follows: owner, need, simple
// The window where somebody writes. Each letter goes to the pen, which keeps it. Closing asks what to do with a text that is not sent.
import type { Addressee, FileType } from '../../src/shapes/base';
import type { Priority, Sent } from '../../src/shapes/mail';
import { attach, type Attached } from '../files/attach';
import { goingOf } from '../files/uploads';
import { reachable, Trouble, troubleOf, whyOf, wordsFor } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { bands, bar, button, choice, field, form } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { sendDraft } from '../kit/offline';
import { open } from '../kit/port';
import { me, online, quiet } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { until } from '../kit/words';
import { desks, discardNow, findDraft, hold, newDraft, openDraft, sweepSoon, world, type Desk, type Found } from './drafts';
import { namesField, type Names } from './names';
import { FIELDS, isEmpty, Pen, Steps, type Content, type Field, type FileOf, type Held, type Told } from './pen';
import { quoteOf } from './quote';
import { COMPOSE as W, MAIL } from './words';

/** Why a message came back, in the words of a message. */
export const refusalOf = (e: unknown, to: readonly Addressee[]): string =>
  wordsFor(e, { reader: W.reader(to.find((a) => a.kind === 'conference')?.name ?? W.thisOne), empty: W.noText, NOT_FOUND: W.goneTo, CHANGED: W.changed, changed: W.changed });
/** A reason that was kept with the draft: a word of the board, or a sentence already. */
const returnedOf = (why: string, to: readonly Addressee[]): string => (/\s/.test(why) ? why : refusalOf(new Trouble('refused', /^[A-Z_]+$/.test(why) ? why : 'BAD_REQUEST', { data: { why } }), to));
const hand = (): boolean => matchMedia('(max-width:699.98px),(pointer:coarse)').matches;
const ENDS: Readonly<Record<string, FileType>> = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', gif: 'gif', webp: 'webp', pdf: 'pdf', zip: 'zip', mp3: 'mp3', wav: 'wav', mp4: 'mp4' };
/** A file as this device knows it now: arrived, on its way, or only a number that the board will explain. */
function fileNow(id: string, was: FileOf | undefined): FileOf {
  const one = goingOf(id);
  if (one?.ref) return { ...one.ref, ready: true };
  return was ?? { id, name: one?.name ?? W.file, size: one?.size ?? 0, type: ENDS[one?.name.split('.').at(-1)?.toLowerCase() ?? ''] ?? 'txt', path: '', print: '', ready: false };
}

async function fill(win: Win): Promise<Drawn | void> {
  const { id } = win.given;
  // A command or an icon opens it with no number: the new message has its own window.
  if (!id) { setTimeout(() => { void win.close(); void newDraft(); }); return; }
  let found: Found;
  try { found = await findDraft(id, win.signal); } catch (e) {
    if (win.signal.aborted || !troubleOf(e)) throw e;
    // The board alone has this draft, and it does not answer.
    win.body.append(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e)), button('retry', MAIL.again, { press: () => { void win.close().then(() => openDraft(id)); } })));
    return;
  }
  win.signal.throwIfAborted();
  if (typeof found === 'string') { win.body.append(h('div', { class: 'empty' }, glyph('compose'), h('p', {}, found === 'gone' ? W.gone : W.leaving), button('compose', W.title))); return; }
  const drawn = draw(win, found.held, found.untouched);
  if (found.look) void drawn.refresh?.('mail');
  return drawn;
}

function draw(win: Win, first: Held, fresh: boolean): Drawn {
  const { signal } = win, { id } = first;
  let untouched = fresh, over = false, sending = false, asking = false, wantsSend = false, waits = false, told = '', last: Field = 'to';
  let ids: readonly string[] = first.content.files, files!: Attached, filesLife = new AbortController();

  // ── The page ──
  const { content } = first, member = me()?.name ?? '';
  const subject = field('subject', W.subject, content.subject), line = subject.querySelector('input')!,
    text = h('textarea', { name: 'body', 'aria-label': W.message, value: content.body, dir: 'auto' });
  const names: Readonly<Record<Field, Names>> = { to: namesField(win, 'to', W.to, wrote), cc: namesField(win, 'cc', W.cc, wrote), bcc: namesField(win, 'bcc', W.bcc, wrote) };
  const priority = choice('priority', W.priority, W.priorities, content.priority), rank = priority.querySelector('select')!, state = h('b', {}, W.unsent);
  const more = button('more', W.more, { press: () => { details(names.cc.node.hidden); if (!names.cc.node.hidden) names.cc.focus(); } });
  // The second press of a double click is no other press.
  const send = button('send', W.send, { main: true, press: (e) => { if (e.detail > 1) return; if (wantsSend) stay(); else void go(); } }), place = h('div', { class: 'files' });
  const page = form(bar(h('b', {}, `${W.from} \u00a0 ${member}`), h('span', { class: 'grow' }), more, ...(hand() ? [] : [button('attach', W.attach, { press: () => files.pick() }), glyph('message')])),
    subject, names.to.node, names.cc.node, names.bcc.node, priority, text, place, bar(state, button('directory', W.directory, { press: () => directory() }), send));
  page.classList.add('tall');
  bands(win, { tools: 'send directory help' });
  win.body.append(page);

  function details(shown: boolean): void {
    for (const node of [names.cc.node, names.bcc.node, priority]) node.hidden = !shown;
    more.setAttribute('aria-expanded', String(shown));
  }
  /** What the window says. The same sentence is not said twice. */
  function tellIt(sentence: string): void { if (sentence !== told) { told = sentence; win.status(sentence); } }
  function mount(all: readonly FileOf[]): void {
    filesLife.abort();
    filesLife = new AbortController();
    signal.addEventListener('abort', () => filesLife.abort(), { once: true, signal: filesLife.signal });
    files = attach({ files: all, signal: filesLife.signal, quiet: true, changed(now, waiting) {
      // A file that was refused while Send waited: the message stays, and the person decides.
      const out = ids.find((one) => !now.includes(one) && goingOf(one)?.state === 'refused'), name = out && goingOf(out)?.name;
      ids = now; waits = waiting; wrote();
      if (wantsSend && name) { stay(); tellIt(W.fileOut(name)); say(W.fileOut(name)); } else if (wantsSend && !waiting) void go();
    } });
    place.replaceChildren(files.node);
  }
  function lay(c: Content, attached: readonly FileOf[] | null): void {
    for (const f of FIELDS) names[f].set(c[f], c.typed[f]);
    line.value = c.subject;
    rank.value = c.priority;
    if (text.value !== c.body) { const { selectionStart: from, selectionEnd: to } = text; text.value = c.body; text.setSelectionRange(Math.min(from, c.body.length), Math.min(to, c.body.length)); }
    details(c.cc.length + c.bcc.length > 0 || c.typed.cc !== '' || c.typed.bcc !== '' || c.priority !== 'normal' || !names.cc.node.hidden);
    if (attached) { ids = c.files; waits = attached.some((a) => !a.ready); mount(attached); }
    win.title(c.subject.trim() ? W.titled(c.subject.trim()) : W.title);
  }
  const known = (c: Content, attached: readonly FileOf[]): readonly FileOf[] => c.files.map((one) => fileNow(one, attached.find((a) => a.id === one)));
  const read = (): Content => {
    const to = names.to.get(), cc = names.cc.get(), bcc = names.bcc.get();
    return { to: to.names, cc: cc.names, bcc: bcc.names, typed: { to: to.typed, cc: cc.typed, bcc: bcc.typed }, subject: line.value, body: text.value, files: ids,
      parent: pen.held.content.parent, priority: rank.value as Priority };
  };

  // ── The pen ──
  // Why it came back. It stays while the window saves by itself, until the person writes.
  const why = first.returned ? W.returned(returnedOf(first.returned, content.to)) : '';
  const heard = ({ state: now, error, twice }: Told): void => {
    if (over || signal.aborted) return;
    if (twice) { tellIt(W.twice); say(W.twice); return; }
    if (now === 'gone') { void gone(); return; }
    if (now === 'refused') tellIt(refusalOf(error, pen.held.content.to)); else if (now === 'saved' && !wantsSend && told !== W.twice && told !== why) tellIt('');
    foot();
  };
  const foot = (): void => {
    const now = pen.state;
    if (now === 'saved') bands(win, { bottom: W.saved });
    if (now === 'device' || now === 'refused') bands(win, { bottom: pen.kept ? W.device : W.unkept });
  };
  const pen = new Pen(world(heard), first), steps = new Steps(content);
  function wrote(): void {
    // The first drawing fills the fields: nobody has written yet.
    if (!desks.has(id) || over) return;
    const now = read();
    if (!pen.write(now, known(now, pen.held.attached))) return;
    untouched = false;
    if (!composing) steps.note(now, Date.now());
    if (told && !wantsSend) tellIt('');
    foot();
    win.title(now.subject.trim() ? W.titled(now.subject.trim()) : W.title);
  }
  let composing = false;
  on(page, 'compositionstart', () => { composing = true; }, signal);
  on(page, 'compositionend', () => { composing = false; steps.note(read(), Date.now()); }, signal);
  for (const node of [line, text]) on(node, 'input', wrote, signal);
  on(rank, 'change', wrote, signal);
  for (const f of FIELDS) on(names[f].node, 'focusin', () => { last = f; }, signal);

  /** Sent or discarded on another device. Words that the board never had go on in a new draft. */
  async function gone(): Promise<void> {
    const { held } = pen;
    await pen.rest();
    if (!held.dirty || isEmpty(held.content)) { tellIt(W.gone); send.disabled = true; pen.over(); over = true; page.inert = true; return; }
    over = true;
    const next = await newDraft({ ...pen.held.content, files: [] }, null);
    pen.over();
    if (next) next.status(W.again);
    void win.close();
  }

  // ── Undo and redo ──
  function turn(way: 'undo' | 'redo'): void {
    const step = steps[way]();
    if (!step) return;
    lay({ ...read(), ...step }, null);
    wrote();
    say(way === 'undo' ? W.undone : W.redone);
  }
  on(page, 'keydown', (e) => {
    if (e.isComposing || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase(), own = (e.target as Element).closest('.names')?.querySelector('input')?.value;
    if (key === 'enter') { e.preventDefault(); e.stopPropagation(); void go(); return; }
    // The letters of a name that is not finished keep the browser's own undo.
    if (own || (key !== 'z' && key !== 'y')) return;
    e.preventDefault();
    e.stopPropagation();
    turn(key === 'y' || e.shiftKey ? 'redo' : 'undo');
  }, signal);
  on(page, 'beforeinput', (e) => {
    const { inputType } = e as InputEvent;
    if ((inputType !== 'historyUndo' && inputType !== 'historyRedo') || (e.target as Element).closest('.names')) return;
    e.preventDefault();
    turn(inputType === 'historyUndo' ? 'undo' : 'redo');
  }, signal);

  // ── Files dropped or pasted ──
  const filesIn = (data: DataTransfer | null): readonly File[] => [...data?.files ?? []];
  on(win.body, 'dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }, signal);
  on(win.body, 'drop', (e) => { const all = filesIn(e.dataTransfer); if (all.length) { e.preventDefault(); files.add(all); } }, signal);
  on(text, 'paste', (e) => { const all = filesIn(e.clipboardData); if (all.length && !e.clipboardData?.getData('text/plain')) { e.preventDefault(); files.add(all); } }, signal);

  // ── Sending ──
  function stay(): void { wantsSend = false; send.textContent = W.send; state.textContent = W.unsent; tellIt(''); }
  let had: Element | null = null;
  function hush(yes: boolean): void {
    if (yes) had = page.contains(document.activeElement) ? document.activeElement : null;
    sending = yes; page.inert = yes; state.textContent = yes ? W.sending : W.unsent;
    if (yes) return;
    // A page that rests loses the focus. The message stayed here: the focus goes back, unless the person went somewhere else meanwhile.
    if (had instanceof HTMLElement && (document.activeElement === document.body || document.activeElement === win.frame)) had.focus({ preventScroll: true });
    had = null;
  }
  /** True when the message left, or when it waits in the row of this device. */
  async function sent(): Promise<boolean> {
    if (over || sending) return false;
    sending = true;
    try {
      for (const f of FIELDS) if (!(await names[f].settle())) { if (f !== 'to') details(true); return false; }
    } finally { sending = false; }
    if (signal.aborted) return false;
    const now = read();
    if (!FIELDS.some((f) => now[f].length)) { stay(); names.to.wrong(W.noOne); names.to.focus(); return false; }
    if (!now.subject.trim() && !now.body.trim() && !now.files.length) { stay(); tellIt(W.noText); text.focus(); return false; }
    if (waits) { wantsSend = true; send.textContent = W.writeOn; state.textContent = W.waiting; tellIt(W.waitsFiles); return false; }
    stay();
    hush(true);
    try {
      await pen.flush();
      if (pen.state === 'refused' || pen.state === 'gone' || signal.aborted || over) return false;
      await pen.rest();
      const got = await sendDraft(pen.draft, { saved: !pen.held.dirty });
      over = true;
      // While it waits in the row, the copy of this device stays: a browser that lost the row still has the text.
      if (got.state === 'sent') pen.over();
      say(leftOf(got));
      return true;
    } catch (e) {
      pen.goOn(whyOf(e) || undefined);
      hush(false);
      const sentence = refusalOf(e, now.to);
      tellIt(sentence);
      say(sentence);
      if (!troubleOf(e)) throw e;
      return false;
    } finally { if (!over) hush(false); }
  }
  async function go(): Promise<boolean> { const left = await sent(); if (left) await win.close(); return left; }

  // ── Closing ──
  async function kept(): Promise<boolean> {
    const done = await Promise.race([pen.flush().catch(() => false), new Promise<boolean>((ok) => setTimeout(() => ok(false), 3_000))]);
    if (!done && !pen.kept) { tellIt(W.notKept); say(W.notKept); return false; }
    over = true;
    // What is on its way arrives after the window has closed. What did not arrive leaves with the next try.
    void pen.rest().then(() => { if (pen.held.dirty) sweepSoon(); else if (!desks.has(id)) pen.over(); });
    say(done ? W.kept : W.keptHere);
    return true;
  }
  async function dropped(): Promise<boolean> {
    over = true;
    await pen.rest();
    files.stop();
    const { held } = pen, there = held.rev > 0 || held.dirty;
    pen.over();
    if (there) void discardNow(held).catch(quiet);
    return true;
  }
  async function leaving(): Promise<boolean> {
    if (over) return true;
    if (sending || asking) return false;
    if (untouched || isEmpty(read())) return dropped();
    asking = true;
    const said = await ask({ title: W.ask.title, text: W.ask.text, choices: [['discard', W.ask.discard], ['keep', W.ask.keep], ['send', W.ask.send]], main: 'keep',
      danger: 'discard' }).finally(() => { asking = false; });
    if (said === 'send') return sent();
    if (said === 'keep') return kept();
    if (said !== 'discard') return false;
    say(W.discarded);
    return dropped();
  }
  const directory = (): void => { void open('directory', { draft: id, field: last }, { from: names[last].node.querySelector('input') }); };

  const desk: Desk = {
    pen, turn, can: (way) => !over && steps.can[way], busy: () => sending || over, send: go, attach: () => files.pick(), directory,
    give(f, all) { if (f !== 'to') details(true); names[f].give(all); },
    async quote() {
      const { parent } = pen.held.content;
      if (!parent) return;
      try { const said = await quoteOf(parent, signal); text.setRangeText(said, text.selectionStart, text.selectionEnd, 'end'); wrote(); text.focus({ preventScroll: true });
        say(W.quoted); } catch (e) { if (!signal.aborted) tellTrouble(win, e); }
    },
    async keep() { if (await kept()) await win.close(); },
    async discard() {
      if (!isEmpty(read()) && (await ask({ title: W.drop.title, text: W.drop.text, choices: [['discard', W.drop.yes], ['stay', W.drop.no]], danger: 'discard' })) !== 'discard') return;
      await dropped();
      say(W.discarded);
      await win.close();
    },
  };
  details(false);
  lay(content, known(content, first.attached));
  desks.set(id, desk);
  hold(id, signal);
  signal.addEventListener('abort', () => {
    if (desks.get(id) === desk) desks.delete(id);
    // A window that was taken away sends nothing more: somebody else may be signed in by then. Its words stay on this device for the next try.
    if (!over) void pen.rest().then(sweepSoon);
  }, { once: true });
  // The names that somebody typed and the ones that a copy of this device brings back are one text.
  if (why) tellIt(why);
  if (first.dirty) foot();

  return {
    wants: ['mail', 'online'],
    async refresh(word) {
      if (over || sending) return;
      if (word === 'online') { if (online.get().on) pen.wake(); return; }
      const next = await pen.look();
      if (!next || signal.aborted || over) return;
      lay(next.content, known(next.content, next.attached));
      steps.note(next.content, Date.now());
      untouched = false;
      tellIt(W.other);
    },
    leaving,
    // The session is over. What the board has of this letter is in MailBox.
    async last() { if (over || untouched || isEmpty(read())) return ''; await pen.rest(); return pen.held.dirty ? 'lost' : 'saved'; },
    focus() { const c = read(); if (!c.to.length && c.subject) names.to.focus();
      else if (c.to.length && c.subject) { text.focus({ preventScroll: true }); text.setSelectionRange(0, 0); } else line.focus({ preventScroll: true }); },
  };
}
/** What became of a message that left, or that waits in the row of this device. */
export const leftOf = (got: Awaited<ReturnType<typeof sendDraft>>): string => (got.state === 'waiting' ? W.waits(reachable()) : got.sent.state === 'sent' ? W.sent
  : got.sent.leaves ? W.leaves(until(got.sent.leaves)) : W.waitsFiles);
export const compose: Screen = { kind: 'compose', box: [152, 120, 680, 462], title: W.title, fill };
