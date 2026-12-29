// follows: proof, simple
// What this folder cannot measure: how 100,000 members use a board, and what Cloudflare asks for it. Change a figure here, then run: node tools/load/run.mjs bill

/** One ordinary day of a board with 100,000 members. Nobody has seen that day yet: these are the figures to replace with your own. */
export const USE = {
  members: 100_000,
  /** One member in five comes on a given day, and half of them come twice. A page then stays open two hours. */
  visitors: 20_000, visits: 30_000, hours: 2,
  /** In each visit: conferences opened, posts read, and how many visits go to a room and stay in it. */
  opened: 3, read: 10, rooms: 1 / 3,
  /** In a day, for everybody together. A name typed is three questions, one for each letter. */
  posts: 5_000, letters: 20_000, lines: 100_000, searches: 6_000, names: 25_000, files: 2_500,
  /** Bytes of one file. */
  file: 1_000_000,
  /** The posts and the readers of the 1,000 conferences: the second one has half of the first, the third one a third, and so on. */
  conferences: 1_000,
  /** The part of the lines of talk that goes to the busiest room. */
  room: 0.5,
  /** Rooms with somebody in them, on average, day and night. Such a room looks three times a minute whether a line fell without a word. */
  occupied: 40,
  /** The part of the day in each hour, from midnight on. */
  day: [1, 1, 1, 1, 1, 1, 2, 3, 4, 5, 5, 5, 6, 6, 5, 5, 5, 6, 8, 10, 8, 6, 3, 2],
  /** The busiest second has three times the calls of an average second of its hour. */
  peak: 3,
  /** Machines of the edge that serve our pages at the same moment. Each one keeps its own copies. */
  machines: 100,
  /** Changes of the tree that are more than a post or people who come and go: a conference that is made, moved or named. In a day. */
  structure: 20,
};

/** What nobody told us, and what we took. The first one is for an object, a wait for its neighbours included. The two others are for one request. */
export const TAKEN = {
  /** Seconds that an object stays awake for one call. */
  awake: 0.02,
  /** Milliseconds of processor in the Worker. */
  cpu: 2,
  /** Bytes of one line of the log, once the platform has added its own fields to ours. */
  line: 1_000,
  /** Bytes of the small object that leads from the address of a member to their number. The platform says that an empty store takes about 12 KB. */
  address: 12_000,
};

/** US dollars for one month on the paid plan, read on 25 December 2026. `free`: what the plan holds. `each`: how many units one price buys. */
export const PRICES = {
  date: '2026-12-25',
  pages: [
    'https://developers.cloudflare.com/workers/platform/pricing/',
    'https://developers.cloudflare.com/durable-objects/platform/pricing/',
    'https://developers.cloudflare.com/r2/pricing/',
    'https://developers.cloudflare.com/workers/observability/pricing/',
  ],
  plan: 5,
  parts: {
    requests: { name: 'Worker, requests', free: 10e6, each: 1e6, price: 0.30, unit: 'million' },
    cpu: { name: 'Worker, processor', free: 30e6, each: 1e6, price: 0.02, unit: 'million ms' },
    calls: { name: 'Objects, calls and alarms', free: 1e6, each: 1e6, price: 0.15, unit: 'million' },
    awake: { name: 'Objects, time awake', free: 400e3, each: 1e6, price: 12.50, unit: 'million GB-s' },
    read: { name: 'Objects, rows read', free: 25e9, each: 1e6, price: 0.001, unit: 'million' },
    written: { name: 'Objects, rows written', free: 50e6, each: 1e6, price: 1.00, unit: 'million' },
    stored: { name: 'Objects, data kept', free: 5, each: 1, price: 0.20, unit: 'GB' },
    /** The price of the buckets from 1 January 2027 on. */
    files: { name: 'Buckets, data kept', free: 10, each: 1, price: 0.0185, unit: 'GB' },
    puts: { name: 'Buckets, writes', free: 1e6, each: 1e6, price: 4.50, unit: 'million' },
    gets: { name: 'Buckets, reads', free: 10e6, each: 1e6, price: 0.36, unit: 'million' },
    logs: { name: 'Log, lines received', free: 50, each: 1, price: 0.25, unit: 'GB' },
  },
};
