// follows: place, binding
import { env } from 'cloudflare:workers';

// The first import of the Worker. In the practice place, each call to the outside goes to the stand-in. The live settings have no STAND_IN, and there this file does nothing.
const { STAND_IN } = env as { STAND_IN?: Fetcher };
if (STAND_IN) globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => STAND_IN.fetch(input, init);
