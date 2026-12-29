// follows: simple
// One short chime, made here by two tones. It plays only when the person switched the sound on.
import { settings } from '../kit/store';

const TONES = [[659, 0], [880, 0.11]] as const, REST = 2_000;
let context: AudioContext | null = null, last = 0;
export function chime(): void {
  if (!settings().sound || Date.now() - last < REST) return;
  last = Date.now();
  try {
    context ??= new AudioContext();
    const now = context, play = (): void => {
      for (const [pitch, after] of TONES) {
        const tone = now.createOscillator(), level = now.createGain(), at = now.currentTime + after;
        tone.frequency.value = pitch;
        level.gain.setValueAtTime(0.0001, at);
        level.gain.exponentialRampToValueAtTime(0.09, at + 0.015);
        level.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
        tone.connect(level).connect(now.destination);
        tone.start(at);
        tone.stop(at + 0.32);
      }
    };
    // Before the first press on the page, a browser keeps every sound back.
    if (now.state === 'running') play(); else void now.resume().then(play, () => undefined);
  } catch { /* a device with no sound */ }
}
