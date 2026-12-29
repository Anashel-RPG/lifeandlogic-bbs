// follows: ceiling, simple

/**
 * Runs work for a stated time at most, and gives it a signal to pass to every call it makes. Work that does not listen is left behind.
 * The clock stops as soon as the work ends. A clock left running, as AbortSignal.timeout leaves it, keeps an object awake, and an awake object is paid.
 */
export async function within<T>(seconds: number, work: (signal: AbortSignal) => T | Promise<T>, above?: AbortSignal): Promise<T> {
  above?.throwIfAborted();
  const stop = new AbortController(), up = (): void => stop.abort(above?.reason);
  const clock = setTimeout(() => stop.abort(new DOMException('the time given is over', 'TimeoutError')), seconds * 1000);
  above?.addEventListener('abort', up, { once: true });
  try {
    const late = new Promise<never>((_, no) => stop.signal.addEventListener('abort', () => no(stop.signal.reason), { once: true }));
    return await Promise.race([work(stop.signal), late]);
  } finally {
    clearTimeout(clock);
    above?.removeEventListener('abort', up);
  }
}
