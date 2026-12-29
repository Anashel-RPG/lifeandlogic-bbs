// follows: simple, quiet
// The film of a story and the machine that shows it: the mark, the title, the flight over the map, then the parts with their pictures and their voice. Nothing moves and nothing sounds before Watch.
import type { Cite, Film, Marked, Part, PortalFile, Shot } from '../../src/shapes/agent';
import type { Machine } from './light.js';
import { SEALS } from './marks';
import { between, caption, clipping, CLIP, dark, flight, H, label, mark, picture, stamped, title, W, type Slide } from './paint';
import { sentencesOf, type Dot } from './rules';
import { Sounds, Voice } from './sounds';

const MARK = 4_600, TITLE = 4_200, WHERE = 9_600, GAP = 1_500, SPOKEN = 5_200;
type Phase = 'still' | 'mark' | 'title' | 'where' | 'part' | 'gap' | 'end';
export interface Now { readonly phase: Phase; readonly playing: boolean; readonly part: number; /** From 0 to 1, in this part. */ readonly done: number; readonly shot: Shot | null;
  readonly cite: Cite | null;
  readonly caption: string }
/** `at`: the address of what the portal shows. `room`: the folder of the projector in it. */
export interface World { readonly at: string; readonly room: string; readonly land: () => readonly Dot[] }
export interface Reel {
  /** A story comes in the gate, with the vote of this agent. */
  show(file: PortalFile, way: Marked | null): void;
  stamp(way: Marked | null): void;
  play(): Promise<void>;
  pause(): void;
  /** From one part, whatever plays. */
  from(part: number): Promise<void>;
  /** Back to the first picture, as before Watch. */
  rest(): void;
  /** The page writes the words itself, under the picture. */
  captions(own: boolean): void;
  readonly playing: boolean;
}

export function reelOn(canvas: HTMLCanvasElement, anchor: number[], world: World, tells: (now: Now) => void, signal: AbortSignal): Reel {
  const film = document.createElement('canvas'), g = film.getContext('2d')!, moves = !matchMedia('(prefers-reduced-motion:reduce)').matches, logo = new Image(), dir = `${world.at}${world.room}`;
  film.width = W; film.height = H; logo.src = `${world.at}a/mark.webp`;
  const light = { lamp: 0.62, run: 0, weave: 0, flicker: 0.1, dust: 0.5 }, aim = { ...light }, sounds = new Sounds(world.room && dir, signal), pictures = new Map<string, HTMLImageElement>();
  let machine: Machine | null = null, file: PortalFile | null = null, reel: Film | null = null, stamp: HTMLImageElement | null = null, phase: Phase = 'still', playing = false, part = 0,
    own = false, told = '';
  let since = 0, spent = 0, timer = 0, cur: Slide | null = null, before: Slide | null = null, dip = -1e9, awake = 0, asked = 0, last = 0;
  const voice = new Voice(() => { if (phase === 'where') begin(); else if (phase === 'part') after(); });
  const imageOf = (src: string): HTMLImageElement => {
    let img = pictures.get(src);
    if (!img) { img = new Image(); img.addEventListener('load', wake); img.src = `${world.at}${src}`; pictures.set(src, img); }
    return img;
  };
  const partNow = (): Part | undefined => reel?.parts[part];
  const lineAt = (one: Part, at: number): string => sentencesOf(one).filter((x) => x.at <= at + 0.05).at(-1)?.text ?? '';
  /** The document that the voice names at this moment, and since when. */
  function citeAt(one: Part, at: number): { readonly cite: Cite; readonly since: number } | null {
    const all = sentencesOf(one);
    for (const cite of reel?.cites ?? []) { const from = cite.part === part ? all[cite.at]?.at : undefined; if (from !== undefined && at >= from && at < from + CLIP) return { cite,
      since: at - from }; }
    return null;
  }

  // ── The order ──
  const held = (): number => spent + (playing ? performance.now() - since : 0);
  function enter(to: Phase, ms = 0, then?: () => void): void {
    phase = to; spent = 0; since = performance.now();
    clearTimeout(timer);
    if (ms && playing && then) timer = window.setTimeout(then, ms);
    wake(); tell();
  }
  const toTitle = (): void => enter('title', TITLE, toWhere);
  function toWhere(): void {
    cur = before = null;
    if (!reel || !file?.at) { run(0); return; }
    voice.set(reel.intro.audio ? `${world.at}${reel.intro.audio}` : '', reel.intro.audio ? reel.intro.dur : WHERE / 1_000);
    enter('where');
    // The voice waits until the map has reached the place.
    if (playing) timer = window.setTimeout(() => { if (playing && phase === 'where') voice.play(); }, reel.intro.audio ? SPOKEN : 0);
  }
  function begin(): void { timer = window.setTimeout(() => { if (phase === 'where' && playing) run(0); }, reel?.intro.audio ? 1_600 : 0); }
  function run(to: number): void {
    const one = reel?.parts[to];
    if (!one) return;
    part = to;
    voice.set(one.audio ? `${world.at}${one.audio}` : '', one.dur || 1);
    before = cur; cur = null;
    enter('part');
    if (one.imgs[0]) shoot(one.imgs[0], 0);
    if (playing) voice.play();
  }
  const following = (): void => run(part + 1);
  function after(): void {
    if (part < (reel?.parts.length ?? 0) - 1) { enter('gap', GAP, following); return; }
    playing = false; motor(false); enter('end');
  }
  function shoot(shot: Shot, k: number): void {
    if (cur?.shot === shot) return;
    before = cur ?? before;
    cur = { shot, img: imageOf(shot.src), t0: 0, k };
    if (playing) sounds.play('hit');
    dip = performance.now();
    wake();
  }
  function motor(on: boolean): void {
    if (on === Boolean(aim.run)) return;
    Object.assign(aim, on ? { lamp: 1, run: 1, weave: moves ? 0.5 : 0, flicker: moves ? 0.45 : 0, dust: 0.75 } : { lamp: 0.62, run: 0, weave: 0, flicker: 0.1, dust: 0.5 });
    sounds.motor(on);
  }
  function stop(): void { playing = false; clearTimeout(timer); voice.pause(); motor(false); }
  /** What the page writes beside the film, each time that it changes. */
  function tell(): void {
    const one = partNow(), at = voice.time, speaks = phase === 'part' && one !== undefined;
    const now: Now = { phase, playing, part, done: speaks ? between(at / (one.dur || 1)) : phase === 'end' || phase === 'gap' ? 1 : 0, shot: phase === 'part' || phase === 'end' ? cur?.shot ?? null
      : null,
      cite: speaks ? citeAt(one, at)?.cite ?? null : null, caption: speaks ? lineAt(one, at) : phase === 'where' && held() > SPOKEN ? reel?.intro.text ?? '' : '' };
    const key = JSON.stringify([now.phase, now.playing, now.part, Math.round(now.done * 200), now.shot?.src, now.cite?.url, now.caption]);
    if (key !== told) { told = key; tells(now); }
  }

  // ── The picture ──
  function draw(now: number): void {
    dark(g);
    if (!file) return;
    const at = held();
    if (phase === 'mark') { if (logo.naturalWidth) mark(g, logo, at, MARK, moves); return; }
    if (phase === 'title') { title(g, file, at, TITLE); return; }
    if (phase === 'where' && file.at) { flight(g, world.land(), file.at, file, at, moves); return; }
    if (cur && !cur.t0 && cur.img.naturalWidth) cur.t0 = now;
    const fade = cur?.t0 ? between((now - cur.t0) / 520) : 0, goes = moves && playing;
    if (before?.img.naturalWidth && fade < 1) picture(g, before, 1 - fade, now, goes);
    if (cur?.t0) picture(g, cur, fade, now, goes);
    if (fade >= 1) before = null;
    const one = partNow();
    if (phase === 'part' && one) {
      const heard = voice.time, named = citeAt(one, heard), words = lineAt(one, heard);
      label(g, one.label, heard);
      if (named) clipping(g, named.cite, named.since);
      if (words && !own) caption(g, words);
    }
    if ((phase === 'still' || phase === 'end') && stamp?.naturalWidth) stamped(g, stamp);
  }
  /** The room is drawn only while something moves: a still picture costs nothing. */
  function wake(): void { awake = performance.now(); if (!asked && !signal.aborted) asked = requestAnimationFrame(frame); }
  function frame(now: number): void {
    asked = 0;
    if (signal.aborted) return;
    if (playing || now - awake < 1_600) asked = requestAnimationFrame(frame);
    if (now - last < 30) return;
    last = now;
    const one = partNow();
    if (phase === 'part' && playing && one?.imgs.length) { const k = Math.min(one.imgs.length - 1, Math.floor(between(voice.time / (one.dur || 1), 0, 0.9999) * one.imgs.length));
      shoot(one.imgs[k]!, k); }
    tell();
    draw(now);
    if (!machine) return;
    for (const key of Object.keys(light) as (keyof typeof light)[]) light[key] += (aim[key] - light[key]) * (key === 'lamp' ? 0.3 : 0.12);
    const gone = now - dip, blink = !moves ? 1 : gone < 110 ? 0.22 : between(0.22 + (0.78 * (gone - 110)) / 150);
    machine.filmChanged();
    machine.set({ ...light, lamp: light.lamp * blink, room: 1, focus: moves ? between(0.55 + (0.45 * gone) / 560) : 1 });
    machine.render(now);
  }
  /** Without its room, or on a computer that cannot light it, the film shows flat. */
  function flat(): void { if (signal.aborted) return; canvas.replaceWith(film); film.className = `${canvas.className} unlit`; wake(); }
  async function lit(): Promise<void> {
    if (!world.room) { flat(); return; }
    try {
      const [{ load }, { create }] = await Promise.all([import('./plates.js'), import('./light.js')]), background = await load(`${dir}plates/rp-world/`, signal);
      if (signal.aborted) { background.release(); return; }
      machine = create({ canvas, background, maxDpr: 1.5, anchor });
      machine.setFilm(film, { live: false });
      canvas.classList.add('lit');
      wake();
    } catch { flat(); }
  }
  void lit();
  const sized = new ResizeObserver(wake);
  sized.observe(canvas.parentElement ?? canvas);
  signal.addEventListener('abort', () => { clearTimeout(timer); cancelAnimationFrame(asked); sized.disconnect(); voice.end(); machine?.destroy({ lose: true }); });

  const goesOn: Partial<Record<Phase, readonly [ms: number, then: () => void]>> = { mark: [MARK, toTitle], title: [TITLE, toWhere], gap: [GAP, following] };
  const self: Reel = {
    show(next, way) {
      if (file !== next) {
        const same = file?.id === next.id;
        file = next; reel = next.film;
        if (!same) {
          stop();
          part = 0; before = cur; cur = null; phase = 'still'; spent = 0;
          const first = reel?.parts[0]?.imgs[0] ?? next.pictures[0];
          if (first) shoot(first, 0);
        }
      }
      self.stamp(way);
      tell();
    },
    stamp(way) {
      stamp = null;
      if (way) { const img = stamp = new Image(); img.addEventListener('load', wake); img.src = SEALS[way]; }
      wake();
    },
    async play() {
      if (playing || !reel) return;
      playing = true;
      await sounds.ready();
      if (!playing || signal.aborted) return;
      motor(true);
      since = performance.now();
      if (phase === 'still' || phase === 'end') { part = 0; cur = before = null; sounds.note(); if (logo.naturalWidth) enter('mark', MARK, toTitle); else toTitle(); }
      else if (phase === 'where' || phase === 'part') voice.play();
      else { const [ms, then] = goesOn[phase]!; timer = window.setTimeout(then, Math.max(0, ms - spent)); }
      wake(); tell();
    },
    pause() { if (!playing) return; spent = held(); stop(); wake(); tell(); },
    async from(to) { clearTimeout(timer); voice.pause(); playing = true; await sounds.ready(); if (signal.aborted || !playing) return; motor(true); run(to); },
    rest() {
      if (phase === 'still') return;
      stop();
      phase = 'still'; part = 0; spent = 0; before = null; cur = null;
      const first = reel?.parts[0]?.imgs[0] ?? file?.pictures[0];
      if (first) shoot(first, 0);
      tell();
    },
    captions(yes) { own = yes; wake(); },
    get playing() { return playing; },
  };
  return self;
}
