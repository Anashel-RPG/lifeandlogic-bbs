// follows: simple, quiet
// What is heard in the projection room: the voice of a part, and the machine. Nothing sounds before Watch.

/** One clock for a voice, or for a part whose recording does not play here. */
export class Voice {
  readonly #sound = new Audio();
  readonly #ended: () => void;
  #silent = true;
  #at = 0;
  #from = 0;
  #timer = 0;
  #length = 1;
  constructor(ended: () => void) {
    this.#ended = ended;
    this.#sound.preload = 'auto';
    this.#sound.addEventListener('ended', () => { if (!this.#silent) ended(); });
  }
  get time(): number { return this.#silent ? Math.min(this.#length, this.#at + (this.#from ? (performance.now() - this.#from) / 1_000 : 0)) : this.#sound.currentTime; }
  set(address: string, length: number): void {
    this.pause();
    this.#length = length; this.#at = 0; this.#silent = !address;
    if (address) this.#sound.src = address;
  }
  play(): void {
    if (!this.#silent) {
      // Another recording, or a pause, ends the start of this one. Any other refusal leaves the words and their pictures, with no voice.
      this.#sound.play().catch((e: unknown) => { if ((e instanceof Error && e.name === 'AbortError') || this.#silent) return; this.#at = this.#sound.currentTime; this.#silent = true; this.play(); });
      return;
    }
    if (this.#from) return;
    this.#from = performance.now();
    this.#timer = window.setTimeout(() => { this.#at = this.#length; this.#from = 0; this.#ended(); }, (this.#length - this.#at) * 1_000);
  }
  pause(): void {
    if (!this.#silent) { this.#sound.pause(); return; }
    clearTimeout(this.#timer);
    this.#at = this.time; this.#from = 0;
  }
  /** The recording leaves the memory. */
  end(): void { this.pause(); this.#sound.removeAttribute('src'); this.#sound.load(); }
}

/** How loud each sound of the machine is. */
const LEVEL = { 'projector-run': 0.14, 'lamp-strike': 0.25, 'motor-up': 0.3, 'motor-down': 0.38, hit: 0.18, switch: 0.25 } as const;
type Name = keyof typeof LEVEL;
interface Playing { readonly source: AudioBufferSourceNode; readonly gain: GainNode }
export class Sounds {
  readonly #dir: string;
  readonly #signal: AbortSignal;
  readonly #heard = new Map<Name, AudioBuffer>();
  #at: AudioContext | null = null;
  #bed: Playing | null = null;
  /** `dir`: the folder of the room, empty without one: then only the voice and the note sound. */
  constructor(dir: string, signal: AbortSignal) { this.#dir = dir; this.#signal = signal; signal.addEventListener('abort', () => { void this.#at?.close(); this.#at = null; }); }
  /** After a press, as a browser asks. The film goes on without a sound that does not come. */
  async ready(): Promise<void> {
    if (this.#at) { await this.#at.resume(); return; }
    const at = this.#at = new AudioContext();
    if (!this.#dir) return;
    await Promise.all((Object.keys(LEVEL) as Name[]).map(async (name) => {
      const got = await fetch(`${this.#dir}audio/sfx/${name}.mp3`, { signal: this.#signal }).then((r) => (r.ok ? r.arrayBuffer() : null)).then((bytes) => bytes
        && at.decodeAudioData(bytes)).catch(() => null);
      if (got) this.#heard.set(name, got);
    }));
  }
  play(name: Name, loop = false): Playing | null {
    const at = this.#at, buffer = this.#heard.get(name);
    if (!at || !buffer) return null;
    const source = at.createBufferSource(), gain = at.createGain(), now = at.currentTime;
    source.buffer = buffer; source.loop = loop;
    if (loop) { source.loopStart = 0.6; source.loopEnd = buffer.duration - 0.1; }
    gain.gain.setValueAtTime(loop ? 0 : LEVEL[name], now);
    if (loop) gain.gain.linearRampToValueAtTime(LEVEL[name], now + 0.6);
    source.connect(gain); gain.connect(at.destination); source.start(now, loop ? 0.6 : 0);
    return { source, gain };
  }
  motor(on: boolean): void {
    if (on) { this.play('switch'); this.play('motor-up'); this.play('lamp-strike'); this.#bed ??= this.play('projector-run', true); return; }
    this.play('motor-down');
    const at = this.#at, bed = this.#bed;
    this.#bed = null;
    if (!at || !bed) return;
    bed.gain.gain.cancelScheduledValues(at.currentTime);
    bed.gain.gain.setValueAtTime(bed.gain.gain.value, at.currentTime);
    bed.gain.gain.linearRampToValueAtTime(0, at.currentTime + 0.3);
    bed.source.stop(at.currentTime + 0.4);
  }
  /** The low note under the title. */
  note(): void {
    const at = this.#at;
    if (!at) return;
    const now = at.currentTime, all = at.createGain();
    all.gain.setValueAtTime(0, now); all.gain.linearRampToValueAtTime(0.2, now + 1.4); all.gain.linearRampToValueAtTime(0, now + 5);
    all.connect(at.destination);
    for (const [pitch, level] of [[55, 0.5], [55.7, 0.5], [110.4, 0.2]] as const) {
      const one = at.createOscillator(), gain = at.createGain();
      one.type = 'triangle'; one.frequency.value = pitch; gain.gain.value = level;
      one.connect(gain); gain.connect(all); one.start(now); one.stop(now + 5.2);
    }
  }
}
