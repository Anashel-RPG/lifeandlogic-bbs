// follows: simple, quiet, once
// A folder of a BBS that shows what the portal has: the files at one side, the chosen one at the other, and one vote of each agent on each file. Votes stay in the portal, and this window writes none.
import type { Marked, PortalFile, PortalView, Shelf } from '../../src/shapes/agent';
import { nameOfConference, viewOf } from '../conf/known';
import { call, newId, troubleOf, wordsFor } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bands, button, check, iconGrid, type List } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { open } from '../kit/port';
import { me } from '../kit/store';
import type { Drawn, Win } from '../kit/types';
import { arrival } from './came';
import { cellOf, type Shown } from './cells';
import { reelOn, type Now, type Reel } from './film';
import { askLand, dots, mapOf, type WorldMap } from './map';
import { seal } from './marks';
import { credit, link, pageOf } from './page';
import { clock, nextOf, noOf, saidOf, shownOf, upsOf, yesOf, type Order } from './rules';
import { AGENT, FILES, FILM, homeOfPortal, SHELF, VOTE, WAYS, WHY, type Way } from './words';

const TOOLS = 'search directory help', FRESH = 30_000;
/** The picture of the room is 3,440 points wide, and its screen ends at 1,643. */
const ROOM = { wide: 3_440, high: 1_440, screen: 1_643 } as const;
/** Where this person was in each folder, for as long as the page is open. */
const ways = new Map<string, Way>();
let ids = 0;

export async function shelfIn(win: Win, id: string, folder: string, shelf: Shelf): Promise<Drawn> {
  const words = SHELF[shelf], { signal } = win, phone = matchMedia('(max-width:699.98px)'), key = `${id}/${folder}`, asks = words.ask !== null;
  const nameNow = (): string => viewOf(id)?.home?.folders.find((one) => one.id === folder)?.name ?? '', icon = viewOf(id)?.home?.folders.find((one) => one.id === folder)?.icon ?? 'folder';
  let view!: PortalView, way: Way = ways.get(key) ?? words.ways[0]!, order: Order = 'votes', letters = '', now: PortalFile | null = null, shown: readonly PortalFile[] = [];
  let list!: List, turn = new AbortController(), reel: Reel | null = null, map: WorldMap | null = null, back: Way | null = null, read = 0, sending = false;
  /** The files whose vote had no answer: it may be counted. */
  const doubt = new Set<string>();
  const said = (file: PortalFile): Marked | null => saidOf(view.mine, file), looks = (): Shown => ({ at: view.at, icon, asks }), screening = (): boolean => win.frame.classList.contains('screening');

  win.needs([84, 52, 1080, 660]);

  // ── What stands around the files ──
  const views = words.ways.map((one) => button(`as-${one}`, WAYS[one], { press: () => { back = null; look(one); } }));
  const most = button('most-votes', FILES.most, { press: () => { order = 'votes'; draw(); } }), named = button('by-name', FILES.named, { press: () => { order = 'name'; draw(); } });
  const left = check('left', FILES.left), box = left.querySelector('input')!, field = h('input', { id: `shelf-${++ids}`, class: 'query', type: 'text', maxlength: 80, autocomplete: 'off',
    autocapitalize: 'none', spellcheck: 'false',
    enterkeyhint: 'search' });
  // A phone has no line over its files: the agent stands beside the views.
  const here = button('agent-here', '', { class: 'bare link-agent agent-here', press: () => connect(view.agent ? null : now) });
  const holder = h('div', { class: 'pane rack-list' }), nothing = h('p', { class: 'nothing', role: 'status' });
  const rack = h('div', { class: 'rack' }, h('div', { class: 'bar order' }, h('div', { class: 'joined views', role: 'group', 'aria-label': FILES.view }, views),
    h('div', { class: 'joined sorts', role: 'group', 'aria-label': FILES.order }, most, named), left, h('div', { class: 'filter' }, h('label', { for: field.id }, FILES.filter), h('div', { class: 'query-box' }, field)),
    here), holder);
  const leaf = h('section', { class: 'dossier', 'aria-label': FILES.region }), stage = h('div', { class: 'projection', hidden: true }), node = h('div', { class: words.whole ? 'ballot whole'
    : 'ballot' }, stage, rack, leaf);
  const slip = h('div', { class: 'slip', role: 'group' }), deck = h('div', { class: 'deck' }), stamp = h('div', { class: 'film-stamp', 'aria-hidden': 'true' }), tallied = h('span', {
    class: 'tallied' });
  const program = h('div', { class: 'program' }), sayings = h('p', { class: 'sayings', 'aria-live': 'off' }), notice = h('div', { class: 'banner', hidden: true });

  function summary(): void {
    const rest = view.files.filter((file) => !said(file)).length, bare = (go: string, label: string, press: () => void): HTMLElement => button(go, label, { class: 'bare link-agent', press });
    const agent = !view.files.length ? null : !view.agent ? bare('connect-agent', FILES.connect, () => connect(now))
      : [bare('your-agent', FILES.agent, () => connect(null)), view.mine ? h('b', {}, rest ? FILES.toVote(rest) : FILES.all) : null];
    here.textContent = view.agent ? FILES.agent : FILES.connect;
    bands(win, { summary: [[h('span', {}, `${nameNow()} (${nameOfConference(id)})`), h('div', {}, FILES.count(view.files.length)), agent], me()?.name ?? ''], brief: FILES.count(view.files.length) });
  }
  /** What the person has to know before they vote: new terms, or a portal that does not say their votes. */
  function warn(): void {
    const terms = !view.terms, silent = view.agent !== null && view.mine === null;
    notice.hidden = !terms && !silent;
    notice.replaceChildren(...(terms ? [h('p', {}, VOTE.terms), h('a', { href: homeOfPortal(), target: '_blank', rel: 'noopener noreferrer' }, VOTE.termsLink)]
      : silent ? [h('p', {}, VOTE.unread), button('check-again', VOTE.check, { press: () => void again() })] : []));
  }

  // ── The files ──
  function draw(): void {
    shown = shownOf(view.files, { letters, left: box.checked, order, mine: view.mine, now: now?.id ?? '' });
    nothing.textContent = shown.length || !view.files.length ? '' : FILES.noMatch;
    list.draw(shown.map((file) => ({ id: `file:${file.id}`, icon, cells: [cellOf(file, way, said(file), looks())] })));
    if (now && shown.includes(now)) list.choose([`file:${now.id}`]);
    views.forEach((one, i) => one.setAttribute('aria-pressed', String(words.ways[i] === way)));
    most.setAttribute('aria-pressed', String(order === 'votes'));
    named.setAttribute('aria-pressed', String(order === 'name'));
    map?.draw(shown, view.files, letters);
    summary();
  }
  const fileOf = (item = ''): PortalFile | null => view.files.find((file) => `file:${file.id}` === item) ?? null;
  function make(): void {
    turn.abort(); turn = new AbortController();
    const at = AbortSignal.any([signal, turn.signal]);
    list = iconGrid({ label: FILES.filesOf(nameNow()), signal: at, picks: true, class: { room: 'tray', list: 'stories', map: 'map-pins', pictures: 'shots' }[way],
      chose: ([item]) => { const file = fileOf(item); if (file && file !== now) { show(file); if (way === 'map') map?.draw(shown, view.files, letters); } },
      open: (item) => { const file = fileOf(item); if (!file) return; show(file); if (way === 'room') watch(); else leafFirst(); } });
    // The upvote stands in the row too.
    on(list.node, 'click', (e) => {
      const file = view.files.find((one) => one.id === (e.target as Element).closest<HTMLElement>('[data-vote]')?.dataset['vote']);
      if (!file) return;
      e.stopImmediatePropagation();
      show(file);
      void vote(file, said(file) ? null : 'up', true);
    }, at, { capture: true });
    node.dataset['view'] = way;
    stage.hidden = way !== 'room';
    reel = null; map = null;
    if (way === 'room') project(at);
    if (way === 'map') { map = mapOf(list.node, (country) => { field.value = letters = letters === country ? '' : country; draw(); }, at); void askLand(view.at, signal).then(() => {
      if (!at.aborted) draw(); }); }
    holder.replaceChildren(map?.node ?? list.node, nothing);
    if (now) show(now);
    draw();
  }
  function look(to: Way): void {
    node.classList.remove('one-file');
    way = to;
    ways.set(key, to);
    // The room has neither the filter nor the box: nothing hidden stays out of its tray.
    if (to === 'room') { letters = field.value = ''; box.checked = false; }
    make();
  }

  // ── The projection room ──
  function project(at: AbortSignal): void {
    const canvas = h('canvas', { class: 'light', 'aria-hidden': 'true' }), anchor = [0, 0];
    stage.replaceChildren(canvas, sayings);
    void askLand(view.at, signal);
    reel = reelOn(canvas, anchor, { at: view.at, room: view.room, land: dots }, tell, at);
    reel.captions(phone.matches);
    // The words start where the screen ends. In a tall window the room slides to the left, so that the words keep their third.
    const fit = (): void => {
      if (!canvas.isConnected) { node.style.removeProperty('--edge'); return; }
      const wide = canvas.clientWidth, k = Math.max(wide / ROOM.wide, canvas.clientHeight / ROOM.high), over = phone.matches ? 0 : Math.max(0, Math.min(150 * k, ROOM.screen * k - wide * 0.66)),
        spare = ROOM.wide * k - wide;
      anchor[0] = spare > 1 ? over / spare : 0;
      node.style.setProperty('--edge', `${ROOM.screen * k - over}px`);
    };
    const sized = new ResizeObserver(fit);
    sized.observe(canvas);
    on(phone, 'change', () => reel?.captions(phone.matches), at);
    at.addEventListener('abort', () => { sized.disconnect(); win.frame.classList.remove('screening'); });
  }
  function tell(at: Now): void {
    const film = now?.film;
    if (!now || !film || !screening()) return;
    const ended = at.phase === 'end';
    if (ended !== leaf.classList.contains('asked')) { leaf.classList.toggle('asked', ended); ask(now); if (ended) (slip.querySelector<HTMLElement>('button') ?? leaf).focus({ preventScroll: true }); }
    if (phone.matches && sayings.textContent !== at.caption) sayings.textContent = at.caption;
    const here = at.phase === 'part' || at.phase === 'gap' ? at.part : ended ? film.parts.length : -1;
    program.querySelectorAll<HTMLElement>('.part').forEach((one, i) => { one.setAttribute('aria-current', String(i === here && at.phase === 'part')); one.style.setProperty('--done',
      String(i < here ? 1 : i === here ? at.done : 0)); });
    const go = program.querySelector<HTMLElement>('[data-go=pause]'), showing = program.querySelector<HTMLElement>('.showing'), what = `${at.shot?.src ?? ''} ${at.cite?.url ?? ''}`;
    if (go) go.textContent = at.playing ? FILM.pause : ended ? FILM.again : FILM.play;
    if (!showing || showing.dataset['key'] === what) return;
    showing.dataset['key'] = what;
    showing.replaceChildren(...(at.cite ? [h('p', {}, h('b', {}, FILM.source(at.cite.kind)), link(at.cite.url, [at.cite.paper, at.cite.date].filter(Boolean).join(', ')))] : []),
      ...(at.shot && (at.shot.title || at.shot.by) ? [h('p', {}, h('b', {}, FILM.picture), credit(at.shot))] : []));
  }
  /** The film takes the whole page, and Escape gives the window back. */
  function watch(): void {
    if (!now?.film) return;
    if (way !== 'room') { const from = way; look('room'); back = from; }
    leaf.classList.remove('asked');
    win.frame.classList.add('screening');
    ask(now);
    void reel?.play();
    program.querySelector<HTMLElement>('[data-go=pause]')?.focus({ preventScroll: true });
  }
  function shut(): void {
    win.frame.classList.remove('screening');
    leaf.classList.remove('asked');
    reel?.rest();
    sayings.textContent = '';
    if (now) ask(now);
    if (back) { const to = back; back = null; look(to); leafFirst(); }
    leaf.querySelector<HTMLElement>('.watch')?.focus({ preventScroll: true });
  }
  function programme(file: PortalFile): void {
    const pause = button('pause', FILM.pause, { main: true, press: () => { if (reel?.playing) reel.pause(); else void reel?.play(); } }), close = button('close-film', FILM.close, { press: shut });
    program.replaceChildren(h('ol', {}, (file.film?.parts ?? []).map((part, i) => h('li', {}, button('part', [h('b', {}, part.label), h('span', {}, clock(part.dur))], { class: 'bare part',
      press: () => void reel?.from(i) })))),
      h('div', { class: 'bar' }, pause, close), h('div', { class: 'showing' }));
  }

  // ── The chosen file and its vote ──
  /** On a phone the file takes the window. */
  function leafFirst(): void { if (phone.matches && way !== 'room') { node.classList.add('one-file'); leaf.querySelector<HTMLElement>('.to-rack')?.focus({ preventScroll: true }); } }
  function show(file: PortalFile): void {
    now = file;
    programme(file);
    leaf.classList.remove('asked');
    leaf.replaceChildren(...pageOf(file, way, words, looks(), { tallied, slip, deck, stamp, program, watch, back: () => { node.classList.remove('one-file'); list.focus(); } }, signal));
    ask(file);
    reel?.show(file, said(file));
  }
  /** `fresh`: the vote was cast this moment. `anew`: the question comes back, and the vote stays until the other answer takes its place. */
  function ask(file: PortalFile, { fresh = false, anew = false }: { readonly fresh?: boolean; readonly anew?: boolean } = {}): void {
    const mine = said(file), vague = doubt.has(file.id), way0 = anew ? null : mine, bare = !screening(), yes = yesOf(file), all = yes + noOf(file);
    const act = (label: string, press: () => void, { main = false, mark = null as Marked | null, brief = label } = {}): HTMLButtonElement =>
      button('vote', mark ? [seal(mark), bare ? brief : label] : label, { main, press, disabled: sending, ...(bare && brief !== label && { label }) });
    const sentence = vague ? VOTE.maybe : way0 === 'yes' ? VOTE.saidYes : way0 === 'no' ? VOTE.saidNo : way0 ? VOTE.saidUp : words.ask?.question ?? words.like;
    const tally = words.ask ? (all ? VOTE.said(yes, all) : VOTE.none) : VOTE.ups(upsOf(file)), rest = nextOf(view.files, shown, view.mine, file.id) !== null, next = act(VOTE.next, go, { main: true });
    const acts = vague ? [act(VOTE.check, () => void again(), { main: true })]
      : way0 ? [words.ask ? act(VOTE.change, () => { ask(file, { anew: true }); slip.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); }) : act(VOTE.remove,
        () => void vote(file, null)), ...(rest ? [next] : [])]
        : words.ask ? [act(words.ask.yes, () => void vote(file, 'yes'), { mark: 'yes', brief: words.ask.shortYes }), act(words.ask.no, () => void vote(file, 'no'), { mark: 'no',
          brief: words.ask.shortNo })]
          : [act(VOTE.up, () => void vote(file, 'up'), { mark: 'up' })];
    slip.classList.toggle('bare', bare);
    if (way === 'room') (bare ? deck : leaf).append(slip);
    slip.setAttribute('aria-label', sentence);
    tallied.textContent = vague ? VOTE.maybe : tally;
    slip.replaceChildren(...(bare ? [] : [way0 ? seal(way0) : glyph('question'), h('div', {}, h('b', {}, sentence), h('small', {}, tally))]), h('div', { class: 'slip-acts' }, acts));
    stamp.replaceChildren(...(way0 ? [seal(way0)] : []));
    stamp.classList.toggle('fresh', fresh && way0 !== null);
    reel?.stamp(way0);
    if (fresh) (way0 && rest ? next : slip.querySelector('button'))?.focus({ preventScroll: true });
  }
  /** The window where an agent is connected. The vote that was pressed is cast once the agent is there. */
  function connect(file: PortalFile | null, mark?: Marked): void { void open('agent', { id, folder, ...(file && { file: file.id }), ...(mark && { mark }) }); }
  async function vote(file: PortalFile, mark: Marked | null, inRow = false): Promise<void> {
    if (!view.agent) { connect(file, mark ?? 'up'); return; }
    if (sending) return;
    sending = true;
    ask(file);
    let done = false;
    try {
      const { votes, mine } = await call('POST /api/portal/:id/:folder/mark', { id, folder }, { file: file.id, mark: mark ?? 'down', nonce: newId() }, { signal });
      const { [file.id]: _, ...others } = view.mine ?? {}, voted = { ...file, votes };
      doubt.delete(file.id);
      view = { ...view, files: view.files.map((one) => (one.id === file.id ? voted : one)), mine: view.mine && { ...others, ...(mine && { [file.id]: mine }) } };
      if (now?.id === file.id) now = voted;
      done = true;
      win.status(VOTE.done(file.name, mine));
      say(VOTE.done(file.name, mine));
      // The portal had not said the votes of this agent: now it answers, so the page asks for all of them.
      if (!view.mine) void again();
    } catch (e) {
      if (signal.aborted) return;
      const trouble = troubleOf(e), why = wordsFor(e, WHY);
      if (trouble?.code === 'TRY_AGAIN' || trouble?.kind === 'slow') { doubt.add(file.id); win.status(VOTE.silent); say(VOTE.silent); }
      else if (why === WHY['agent']) { view = { ...view, agent: null, mine: null }; win.status(VOTE.ended); warn(); }
      else { tellTrouble(win, e, WHY); if (why === WHY['terms']) { view = { ...view, terms: false }; warn(); } }
    } finally { sending = false; }
    if (signal.aborted || !now) return;
    if (now.id === file.id) ask(now, { fresh: done && !inRow });
    draw();
    if (inRow) list.focus();
  }
  function go(): void {
    const file = nextOf(view.files, shown, view.mine, now?.id ?? '');
    if (!file) { win.status(VOTE.every); return; }
    const films = screening();
    win.frame.classList.remove('screening');
    show(file); draw();
    if (films) watch(); else { leafFirst(); if (!phone.matches) list.focus(); }
  }

  // ── What the board says ──
  async function load(): Promise<void> { view = await call('GET /api/portal/:id/:folder', { id, folder }, undefined, { signal }); read = performance.now(); }
  /** Asks again, and what the person looks at stays there. */
  async function again(): Promise<void> {
    const had = view?.files.length ?? 0;
    try { await load(); } catch (e) { tellTrouble(win, e, WHY); return; }
    if (view.mine) for (const file of doubt) { const counted = Object.hasOwn(view.mine, file); doubt.delete(file); win.status(counted ? VOTE.counted : VOTE.notCounted); say(counted ? VOTE.counted
      : VOTE.notCounted); }
    greet();
    if (!had || !view.files.length) { place(); return; }
    const next = now && (view.files.find((file) => file.id === now!.id) ?? null);
    warn();
    if (next) { now = next; ask(next); if (!screening()) reel?.show(next, said(next)); } else if (view.files[0]) show(view.files[0]);
    draw();
  }
  /** The first words after the way back from the portal. */
  function greet(): void {
    const cast = arrival(id, folder);
    if (!cast || !view.agent) return;
    const file = win.given['file'] ?? '', name = view.files.find((one) => one.id === file)?.name ?? '';
    if (cast === 'unsure' && file && view.mine && !Object.hasOwn(view.mine, file)) doubt.add(file);
    win.status([AGENT.earlier(view.mine ? Object.keys(view.mine).length - Number(cast === 'done') : 0), cast === 'done' && view.mine?.[file] ? VOTE.done(name, view.mine[file]!) : cast === 'unsure'
      ? VOTE.maybe : cast === 'terms' ? VOTE.terms
      : cast === 'refused' ? VOTE.notCounted : ''].filter(Boolean).join(' '));
  }
  /** The folder whole: with files, or with none. */
  function place(): void {
    const none = !view.files.length;
    win.body.classList.add('conference');
    win.body.replaceChildren(notice, none ? h('div', { class: 'ballot' }, h('div', { class: 'no-file' }, glyph(icon), h('h2', {}, words.none))) : node);
    bands(win, { tools: TOOLS, bottom: none ? '' : asks ? FILES.one : FILES.oneUp });
    warn();
    if (none) { summary(); return; }
    now = view.files.find((file) => file.id === win.given['file']) ?? null;
    make();
    if (now) leafFirst(); else {
      const first = shown.find((file) => !said(file)) ?? shown[0];
      if (first && (way === 'room' || !phone.matches)) { show(first); draw(); }
    }
  }
  on(box, 'change', draw, signal);
  on(field, 'input', () => { letters = field.value; draw(); }, signal);
  on(rack, 'click', (e) => { const at = e.target as Element; if (at.closest('[data-item]') && !at.closest('[data-vote]')) leafFirst(); }, signal);
  on(win.frame, 'keydown', (e) => {
    if (!screening()) return;
    const at = e.target as Element;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); }
    else if (e.key === ' ' && !at.closest('button,a,summary')) { e.preventDefault(); if (reel?.playing) reel.pause(); else void reel?.play(); }
  }, signal);
  signal.addEventListener('abort', () => { win.frame.classList.remove('screening'); turn.abort(); });

  async function begin(): Promise<void> {
    win.body.replaceChildren(h('div', { class: 'busy', role: 'status' }, h('i', {}, h('b')), h('span', {}, FILES.opening)));
    try { await load(); } catch (e) {
      if (signal.aborted) return;
      if (!troubleOf(e)) throw e;
      bands(win, { tools: TOOLS });
      win.body.replaceChildren(h('div', { class: 'form' }, h('p', { role: 'alert' }, wordsFor(e, WHY)), h('div', { class: 'bar' }, button('again', FILES.again, { main: true,
        press: () => void begin() }))));
      return;
    }
    place();
    greet();
    if (now && doubt.has(now.id)) ask(now);
  }
  await begin();
  return {
    wants: [`conf:${id}`, 'agent'],
    // A message in this BBS changes nothing here, so the folder asks again after a while only. What happens to the agent is asked at once.
    async refresh(heard) {
      if (!view || (heard !== 'agent' && performance.now() - read <= FRESH)) return;
      const had = view.agent !== null;
      await again();
      if (had && !view.agent) win.status(AGENT.ended);
    },
    focus: () => { if (view?.files.length) list.focus(); },
  };
}
