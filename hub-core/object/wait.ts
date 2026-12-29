// follows: owner, queue

/** How long a try that failed waits before the next one: 30 seconds, 2 minutes, 10 minutes, then an hour each time. */
export const waitAfter = (tries: number): number => ([30, 120, 600][tries - 1] ?? 3600) * 1000;
