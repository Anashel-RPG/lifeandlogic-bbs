// follows: need, simple
// The end of one upload, for a window that needs the file before it saves.
import { going, goingOf, type Going } from './uploads';

/** What became of it: ready, refused or lost. Undefined: it was stopped, or the window closed first. */
export async function arrived(id: string, signal: AbortSignal): Promise<Going | undefined> {
  await new Promise<void>((ok) => {
    const end = new AbortController(), look = (): void => { const state = goingOf(id)?.state; if (!state || !['going', 'paused'].includes(state)) { end.abort(); ok(); } };
    signal.addEventListener('abort', () => { end.abort(); ok(); }, { once: true });
    going.watch(look, end.signal);
    look();
  });
  return signal.aborted ? undefined : goingOf(id);
}
